const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

function requireStudent(user) {
  if (user.role !== 'student') throw new HttpError(403, 'FORBIDDEN', 'Student access is required');
  if (!user.campusId) throw new HttpError(403, 'CAMPUS_NOT_ASSIGNED', 'No campus is assigned to this account');
  return user;
}

async function dashboard(user) {
  requireStudent(user);
  const [activeBookings, pendingBookings, approvedBookings, assignments, upcoming, overdue, unread] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS count FROM bookings WHERE requested_by=$1 AND status='APPROVED' AND end_at>=now()`, [user.id]),
    pool.query(`SELECT COUNT(*)::int AS count FROM bookings WHERE requested_by=$1 AND status='PENDING'`, [user.id]),
    pool.query(`SELECT COUNT(*)::int AS count FROM bookings WHERE requested_by=$1 AND status='APPROVED'`, [user.id]),
    pool.query(`SELECT COUNT(*)::int AS count FROM resource_assignments WHERE assigned_user_id=$1 AND status='ACTIVE'`, [user.id]),
    pool.query(`SELECT COUNT(*)::int AS count FROM bookings WHERE requested_by=$1 AND status='APPROVED' AND start_at>=now()`, [user.id]),
    pool.query(`SELECT COUNT(*)::int AS count FROM resource_assignments WHERE assigned_user_id=$1 AND status='ACTIVE' AND expected_return_date IS NOT NULL AND expected_return_date<now()`, [user.id]),
    pool.query(`SELECT COUNT(*)::int AS count FROM notifications WHERE user_id=$1 AND read_at IS NULL`, [user.id]),
  ]);
  return {
    activeBookings: activeBookings.rows[0].count,
    pendingBookings: pendingBookings.rows[0].count,
    approvedBookings: approvedBookings.rows[0].count,
    assignedResources: assignments.rows[0].count,
    upcomingReservations: upcoming.rows[0].count,
    overdueResources: overdue.rows[0].count,
    unreadNotifications: unread.rows[0].count,
  };
}

async function resources(user, query) {
  requireStudent(user);
  const page = Number(query.page || 1);
  const limit = Math.min(Number(query.limit || 20), 100);
  const values = [user.campusId];
  const conditions = [`r.campus_id=$1`, `r.status='AVAILABLE'`];
  if (query.categoryId) { values.push(query.categoryId); conditions.push(`r.category_id=$${values.length}`); }
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(r.name ILIKE $${values.length} OR r.description ILIKE $${values.length} OR r.asset_tag ILIKE $${values.length})`); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await pool.query(
    `SELECT COUNT(*)::int AS total FROM resources r ${where}`,
    values,
  );
  const result = await pool.query(
    `SELECT r.id, r.name, r.asset_tag AS "assetTag", r.description,
            r.manufacturer, r.model, r.condition, r.status, r.quantity,
            rc.id AS "categoryId", rc.name AS "categoryName",
            r.building_id AS "buildingId", b.building_name AS "buildingName",
            r.room_id AS "roomId", room.room_name AS "roomName", room.room_number AS "roomNumber",
            r.department_id AS "departmentId", d.name AS "departmentName"
     FROM resources r
     JOIN resource_categories rc ON rc.id=r.category_id
     JOIN buildings b ON b.id=r.building_id
     LEFT JOIN rooms room ON room.id=r.room_id
     LEFT JOIN departments d ON d.id=r.department_id
     ${where}
     ORDER BY r.name
     LIMIT $${values.length+1} OFFSET $${values.length+2}`,
    [...values, limit, (page-1)*limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total/limit) } };
}

async function facilities(user, query) {
  requireStudent(user);
  const page = Number(query.page || 1);
  const limit = Math.min(Number(query.limit || 20), 100);
  const values = [user.campusId];
  const conditions = [`b.campus_id=$1`, `b.status='ACTIVE'`];
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(b.building_name ILIKE $${values.length} OR b.description ILIKE $${values.length})`); }
  if (query.buildingType) { values.push(query.buildingType); conditions.push(`b.building_type=$${values.length}`); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM buildings b ${where}`, values);
  const result = await pool.query(
    `SELECT b.id, b.building_name AS "buildingName", b.building_code AS "buildingCode",
            b.building_type AS "buildingType", b.description, b.address,
            b.latitude, b.longitude, b.total_floors AS "totalFloors",
            b.image_url AS "imageUrl", b.image_alt AS "imageAlt", b.status
     FROM buildings b ${where}
     ORDER BY b.building_name
     LIMIT $${values.length+1} OFFSET $${values.length+2}`,
    [...values, limit, (page-1)*limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total/limit) } };
}

async function rooms(user, query) {
  requireStudent(user);
  const page = Number(query.page || 1);
  const limit = Math.min(Number(query.limit || 20), 100);
  const values = [user.campusId];
  const conditions = [`b.campus_id=$1`, `r.status='ACTIVE'`];
  if (query.roomType) { values.push(query.roomType); conditions.push(`r.room_type=$${values.length}`); }
  if (query.availabilityStatus) { values.push(query.availabilityStatus); conditions.push(`r.availability_status=$${values.length}`); }
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(r.room_name ILIKE $${values.length} OR r.room_number ILIKE $${values.length} OR b.building_name ILIKE $${values.length})`); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await pool.query(
    `SELECT COUNT(*)::int AS total FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id ${where}`,
    values,
  );
  const result = await pool.query(
    `SELECT r.id, r.room_number AS "roomNumber", r.room_name AS "roomName",
            r.room_type AS "roomType", r.capacity, r.area, r.description,
            r.availability_status AS "availabilityStatus", r.status,
            b.building_name AS "buildingName", b.image_url AS "buildingImageUrl",
            f.floor_number AS "floorNumber"
     FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id
     ${where}
     ORDER BY b.building_name, f.floor_number, r.room_number
     LIMIT $${values.length+1} OFFSET $${values.length+2}`,
    [...values, limit, (page-1)*limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total/limit) } };
}

async function bookings(user, query) {
  requireStudent(user);
  const page = Number(query.page || 1);
  const limit = Math.min(Number(query.limit || 100), 100);
  const values = [user.id];
  const conditions = [`b.requested_by=$1`];
  if (query.status) { values.push(query.status); conditions.push(`b.status=$${values.length}`); }
  if (query.from) { values.push(query.from); conditions.push(`b.start_at>=${'$'+values.length}`); }
  if (query.to) { values.push(query.to); conditions.push(`b.start_at<${'$'+values.length}`); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM bookings b ${where}`, values);
  const result = await pool.query(
    `SELECT b.id, b.title, b.purpose, b.start_at AS "startAt", b.end_at AS "endAt",
            b.status, b.decision_notes AS "decisionNotes", b.created_at AS "createdAt",
            room.room_name AS "roomName", room.room_number AS "roomNumber",
            res.name AS "resourceName", res.asset_tag AS "assetTag"
     FROM bookings b
     LEFT JOIN rooms room ON room.id=b.room_id
     LEFT JOIN resources res ON res.id=b.resource_id
     ${where}
     ORDER BY b.start_at DESC
     LIMIT $${values.length+1} OFFSET $${values.length+2}`,
    [...values, limit, (page-1)*limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total/limit) } };
}

async function createBooking(user, body) {
  requireStudent(user);
  if (!body.roomId && !body.resourceId) throw new HttpError(400, 'BOOKING_TARGET_REQUIRED', 'Select a room or equipment');
  if (body.roomId && body.resourceId) throw new HttpError(400, 'INVALID_BOOKING_TARGET', 'Choose either a room or a resource');
  if (new Date(body.endAt) <= new Date(body.startAt)) throw new HttpError(400, 'INVALID_BOOKING_TIME', 'End time must be after start time');
  if (new Date(body.startAt) <= new Date()) throw new HttpError(400, 'BOOKING_IN_THE_PAST', 'Start time must be in the future');

  if (body.roomId) {
    const room = await pool.query(
      `SELECT r.id FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id
       WHERE r.id=$1 AND b.campus_id=$2 AND r.status='ACTIVE' AND r.availability_status='AVAILABLE'`,
      [body.roomId, user.campusId],
    );
    if (!room.rowCount) throw new HttpError(409, 'ROOM_UNAVAILABLE', 'This room is unavailable or restricted');
  }
  if (body.resourceId) {
    const resource = await pool.query(
      `SELECT id FROM resources WHERE id=$1 AND campus_id=$2 AND status='AVAILABLE'`,
      [body.resourceId, user.campusId],
    );
    if (!resource.rowCount) throw new HttpError(409, 'RESOURCE_UNAVAILABLE', 'This resource is unavailable or restricted');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const overlap = await client.query(
      `SELECT id FROM bookings
       WHERE status IN ('PENDING','APPROVED')
         AND (($1::uuid IS NULL) OR room_id=$1)
         AND (($2::uuid IS NULL) OR resource_id=$2)
         AND start_at < $4 AND end_at > $3
       FOR UPDATE`,
      [body.roomId || null, body.resourceId || null, body.startAt, body.endAt],
    );
    if (overlap.rowCount) throw new HttpError(409, 'BOOKING_CONFLICT', 'The selected room or resource is already booked during this time');
    const result = await client.query(
      `INSERT INTO bookings
       (department_id, requested_by, room_id, resource_id, title, purpose, start_at, end_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [user.departmentId || null, user.id, body.roomId || null, body.resourceId || null,
       body.title, body.purpose || null, body.startAt, body.endAt],
    );
    await writeAudit(client, { actorId: user.id, action: 'student.booking_created', entityType: 'booking', entityId: result.rows[0].id, metadata: { roomId: body.roomId || null, resourceId: body.resourceId || null } });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function cancelBooking(user, id) {
  requireStudent(user);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE bookings SET status='CANCELLED', updated_at=now()
       WHERE id=$1 AND requested_by=$2 AND status IN ('PENDING','APPROVED') AND start_at>now()
       RETURNING id`,
      [id, user.id],
    );
    if (!result.rowCount) throw new HttpError(409, 'BOOKING_NOT_CANCELLABLE', 'Only pending or approved future requests can be cancelled');
    await writeAudit(client, { actorId: user.id, action: 'student.booking_cancelled', entityType: 'booking', entityId: id });
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function assignments(user) {
  requireStudent(user);
  const result = await pool.query(
    `SELECT ra.id, ra.resource_id AS "resourceId", r.name AS "resourceName",
            r.asset_tag AS "assetTag", r.condition,
            ra.assignment_date AS "assignmentDate",
            ra.expected_return_date AS "expectedReturnDate",
            ra.actual_return_date AS "actualReturnDate", ra.status,
            CASE WHEN ra.status='ACTIVE' AND ra.expected_return_date IS NOT NULL
                 AND ra.expected_return_date<now() THEN true ELSE false END AS "isOverdue"
     FROM resource_assignments ra JOIN resources r ON r.id=ra.resource_id
     WHERE ra.assigned_user_id=$1
     ORDER BY ra.assignment_date DESC`,
    [user.id],
  );
  return result.rows;
}

async function notifications(user, query) {
  requireStudent(user);
  const limit = Math.min(Number(query.limit || 50), 100);
  const result = await pool.query(
    `SELECT id, type, title, body, read_at AS "readAt", created_at AS "createdAt"
     FROM notifications WHERE user_id=$1
     ORDER BY created_at DESC LIMIT $2`,
    [user.id, limit],
  );
  return result.rows;
}

async function resourceCategories(user) {
  requireStudent(user);
  const result = await pool.query(
    `SELECT DISTINCT rc.id, rc.name, rc.code
     FROM resource_categories rc JOIN resources r ON r.category_id=rc.id
     WHERE r.campus_id=$1 AND r.status='AVAILABLE'
     ORDER BY rc.name`,
    [user.campusId],
  );
  return result.rows;
}

module.exports = { dashboard, resources, facilities, rooms, bookings, createBooking, cancelBooking, assignments, notifications, resourceCategories };
