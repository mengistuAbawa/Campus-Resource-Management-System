const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

function departmentIdFor(user) {
  if (user.role !== 'department_head') throw new HttpError(403, 'FORBIDDEN', 'Department Head access is required');
  if (!user.departmentId) throw new HttpError(403, 'DEPARTMENT_NOT_ASSIGNED', 'No department is assigned to this account');
  return user.departmentId;
}

async function assertDepartmentResource(resourceId, departmentId) {
  const result = await pool.query(
    'SELECT id FROM resources WHERE id = $1 AND department_id = $2',
    [resourceId, departmentId],
  );
  if (!result.rowCount) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'The resource is not assigned to this department');
}

async function tableExists(name) {
  const result = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1) AS exists`,
    [name],
  );
  return result.rows[0].exists;
}

async function overview(user) {
  const departmentId = departmentIdFor(user);
  const department = await pool.query(
    `SELECT d.id, d.name, d.code, d.description, d.is_active AS "isActive",
            c.name AS "campusName", c.campus_code AS "campusCode",
            u.full_name AS "departmentHeadName", u.email AS "departmentHeadEmail"
     FROM departments d LEFT JOIN campuses c ON c.id=d.campus_id
     LEFT JOIN users u ON u.id=d.department_head_id
     WHERE d.id=$1`,
    [departmentId],
  );
  if (!department.rowCount) throw new HttpError(404, 'DEPARTMENT_NOT_FOUND', 'Department not found');

  const counts = await pool.query(
    `SELECT
      (SELECT COUNT(*)::int FROM users u JOIN roles r ON r.id=u.role_id
       WHERE u.department_id=$1 AND r.code='student') AS "totalStudents",
      (SELECT COUNT(*)::int FROM users u JOIN roles r ON r.id=u.role_id
       WHERE u.department_id=$1 AND r.code='lecturer') AS "totalLecturers",
      (SELECT COUNT(*)::int FROM resources WHERE department_id=$1) AS "totalResources",
      (SELECT COUNT(*)::int FROM resources WHERE department_id=$1 AND status='AVAILABLE') AS "availableResources",
      (SELECT COUNT(*)::int FROM resources WHERE department_id=$1 AND status='ASSIGNED') AS "assignedResources"`,
    [departmentId],
  );

  let pendingRequests = 0;
  if (await tableExists('resource_requests')) {
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM resource_requests WHERE department_id=$1 AND status='PENDING'`, [departmentId]);
    pendingRequests = result.rows[0].count;
  }
  let activeBookings = 0;
  if (await tableExists('bookings')) {
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM bookings WHERE department_id=$1 AND status IN ('PENDING','APPROVED')`, [departmentId]);
    activeBookings = result.rows[0].count;
  }
  let maintenanceRequests = 0;
  if (await tableExists('maintenance_requests')) {
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM maintenance_requests WHERE department_id=$1 AND status IN ('PENDING','IN_PROGRESS')`, [departmentId]);
    maintenanceRequests = result.rows[0].count;
  }

  return {
    department: department.rows[0],
    statistics: { ...counts.rows[0], pendingResourceRequests: pendingRequests, activeBookings, maintenanceRequests },
  };
}

async function members(user, query) {
  const departmentId = departmentIdFor(user);
  const role = ['lecturer', 'student'].includes(query.role) ? query.role : null;
  const values = [departmentId];
  const conditions = ['u.department_id=$1'];
  if (role) { values.push(role); conditions.push(`r.code=$${values.length}`); }
  if (query.status) { values.push(query.status); conditions.push(`u.account_status=$${values.length}`); }
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(u.full_name ILIKE $${values.length} OR u.email ILIKE $${values.length})`); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const result = await pool.query(
    `SELECT u.id, u.full_name AS "fullName", u.account_status AS "accountStatus",
            r.code AS role, u.profile, u.created_at AS "createdAt"
     FROM users u JOIN roles r ON r.id=u.role_id
     ${where} ORDER BY u.full_name LIMIT 100`,
    values,
  );
  return result.rows.map(({ email, profile, ...member }) => ({
    ...member,
    profile: profile || {},
  }));
}

async function memberProfile(user, memberId) {
  const departmentId = departmentIdFor(user);
  const result = await pool.query(
    `SELECT u.id, u.full_name AS "fullName", u.account_status AS "accountStatus",
            r.code AS role, u.profile, u.created_at AS "createdAt"
     FROM users u JOIN roles r ON r.id=u.role_id
     WHERE u.id=$1 AND u.department_id=$2 AND r.code IN ('lecturer','student')`,
    [memberId, departmentId],
  );
  if (!result.rowCount) throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Department member not found');
  return result.rows[0];
}

async function resources(user, query) {
  const departmentId = departmentIdFor(user);
  const values = [departmentId];
  const conditions = ['r.department_id=$1'];
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(r.name ILIKE $${values.length} OR r.asset_tag ILIKE $${values.length})`); }
  if (query.status) { values.push(query.status); conditions.push(`r.status=$${values.length}`); }
  if (query.condition) { values.push(query.condition); conditions.push(`r.condition=$${values.length}`); }
  const result = await pool.query(
    `SELECT r.id, r.name, r.asset_tag AS "assetTag", r.category_id AS "categoryId",
            rc.name AS "categoryName", r.condition, r.status, r.quantity,
            r.room_id AS "roomId", room.room_name AS "roomName",
            r.updated_at AS "updatedAt"
     FROM resources r JOIN resource_categories rc ON rc.id=r.category_id
     LEFT JOIN rooms room ON room.id=r.room_id
     WHERE ${conditions.join(' AND ')} ORDER BY r.name LIMIT 100`,
    values,
  );
  return result.rows;
}

async function resourceHistory(user, resourceId) {
  const departmentId = departmentIdFor(user);
  await assertDepartmentResource(resourceId, departmentId);
  const [assignments, movements] = await Promise.all([
    pool.query(`SELECT ra.id, ra.status, ra.assignment_date AS "assignmentDate",
                       ra.actual_return_date AS "actualReturnDate", ra.expected_return_date AS "expectedReturnDate",
                       u.full_name AS "assignedUserName"
                FROM resource_assignments ra LEFT JOIN users u ON u.id=ra.assigned_user_id
                WHERE ra.resource_id=$1 ORDER BY ra.assignment_date DESC`, [resourceId]),
    pool.query(`SELECT id, transfer_date AS "transferDate", reason, notes
                FROM resource_movements WHERE resource_id=$1 ORDER BY transfer_date DESC`, [resourceId]),
  ]);
  return { assignments: assignments.rows, movements: movements.rows };
}

async function resourceRequests(user, query) {
  const departmentId = departmentIdFor(user);
  const values = [departmentId];
  const conditions = ['rr.department_id=$1'];
  if (query.status) { values.push(query.status); conditions.push(`rr.status=$${values.length}`); }
  const result = await pool.query(
    `SELECT rr.*, r.name AS "resourceName", r.asset_tag AS "assetTag",
            u.full_name AS "requestedByName"
     FROM resource_requests rr LEFT JOIN resources r ON r.id=rr.resource_id
     LEFT JOIN users u ON u.id=rr.requested_by
     WHERE ${conditions.join(' AND ')} ORDER BY rr.created_at DESC LIMIT 100`,
    values,
  );
  return result.rows;
}

async function createResourceRequest(user, body) {
  const departmentId = departmentIdFor(user);
  if (body.resourceId) await assertDepartmentResource(body.resourceId, departmentId);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO resource_requests
       (department_id, requested_by, resource_id, request_type, quantity, purpose, needed_from, needed_until)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [departmentId, user.id, body.resourceId || null, body.requestType || 'ASSIGNMENT',
       body.quantity || 1, body.purpose, body.neededFrom || null, body.neededUntil || null],
    );
    await writeAudit(client, { actorId: user.id, action: 'department.resource_request_created', entityType: 'resource_request', entityId: result.rows[0].id, metadata: { departmentId } });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function cancelResourceRequest(user, id) {
  const departmentId = departmentIdFor(user);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE resource_requests SET status='CANCELLED', updated_at=now()
       WHERE id=$1 AND department_id=$2 AND status='PENDING' RETURNING id`,
      [id, departmentId],
    );
    if (!result.rowCount) throw new HttpError(409, 'REQUEST_NOT_CANCELLABLE', 'Only pending department requests can be cancelled');
    await writeAudit(client, { actorId: user.id, action: 'department.resource_request_cancelled', entityType: 'resource_request', entityId: id, metadata: { departmentId } });
    await client.query('COMMIT');
  } finally {
    client.release();
  }
}

async function rooms(user, query) {
  const departmentId = departmentIdFor(user);
  const values = [departmentId];
  const conditions = ['r.department_id=$1'];
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(r.room_name ILIKE $${values.length} OR r.room_number ILIKE $${values.length})`); }
  if (query.roomType) { values.push(query.roomType); conditions.push(`r.room_type=$${values.length}`); }
  if (query.availabilityStatus) { values.push(query.availabilityStatus); conditions.push(`r.availability_status=$${values.length}`); }
  const result = await pool.query(
    `SELECT r.id, r.room_number AS "roomNumber", r.room_name AS "roomName", r.room_type AS "roomType",
            r.capacity, r.availability_status AS "availabilityStatus", r.status,
            b.building_name AS "buildingName"
     FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id
     WHERE ${conditions.join(' AND ')} ORDER BY r.room_name`,
    values,
  );
  return result.rows;
}

async function bookings(user, query) {
  const departmentId = departmentIdFor(user);
  const values = [departmentId];
  const conditions = ['b.department_id=$1'];
  if (query.status) { values.push(query.status); conditions.push(`b.status=$${values.length}`); }
  const result = await pool.query(
    `SELECT b.*, room.room_name AS "roomName", room.room_number AS "roomNumber",
            res.name AS "resourceName", u.full_name AS "requestedByName"
     FROM bookings b LEFT JOIN rooms room ON room.id=b.room_id
     LEFT JOIN resources res ON res.id=b.resource_id
     LEFT JOIN users u ON u.id=b.requested_by
     WHERE ${conditions.join(' AND ')} ORDER BY b.start_at DESC LIMIT 100`,
    values,
  );
  return result.rows;
}

async function createBooking(user, body) {
  const departmentId = departmentIdFor(user);
  if (body.resourceId) await assertDepartmentResource(body.resourceId, departmentId);
  if (!body.roomId && !body.resourceId) throw new HttpError(400, 'BOOKING_TARGET_REQUIRED', 'Select a room or department resource');
  if (body.roomId) {
    const room = await pool.query('SELECT id FROM rooms WHERE id=$1 AND department_id=$2', [body.roomId, departmentId]);
    if (!room.rowCount) throw new HttpError(404, 'ROOM_NOT_FOUND', 'The room is not assigned to this department');
  }
  if (new Date(body.endAt) <= new Date(body.startAt)) throw new HttpError(400, 'INVALID_BOOKING_TIME', 'End time must be after start time');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO bookings (department_id, requested_by, room_id, resource_id, title, purpose, start_at, end_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [departmentId, user.id, body.roomId || null, body.resourceId || null, body.title, body.purpose || null, body.startAt, body.endAt],
    );
    await writeAudit(client, { actorId: user.id, action: 'department.booking_created', entityType: 'booking', entityId: result.rows[0].id, metadata: { departmentId } });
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
  const departmentId = departmentIdFor(user);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE bookings SET status='CANCELLED', updated_at=now()
       WHERE id=$1 AND department_id=$2 AND status IN ('PENDING','APPROVED') RETURNING id`,
      [id, departmentId],
    );
    if (!result.rowCount) throw new HttpError(409, 'BOOKING_NOT_CANCELLABLE', 'Only pending or approved future bookings can be cancelled');
    await writeAudit(client, { actorId: user.id, action: 'department.booking_cancelled', entityType: 'booking', entityId: id, metadata: { departmentId } });
    await client.query('COMMIT');
  } finally {
    client.release();
  }
}

async function maintenance(user, query) {
  const departmentId = departmentIdFor(user);
  const values = [departmentId];
  const conditions = ['m.department_id=$1'];
  if (query.status) { values.push(query.status); conditions.push(`m.status=$${values.length}`); }
  const result = await pool.query(
    `SELECT m.*, r.name AS "resourceName", r.asset_tag AS "assetTag",
            u.full_name AS "requestedByName"
     FROM maintenance_requests m JOIN resources r ON r.id=m.resource_id
     LEFT JOIN users u ON u.id=m.requested_by
     WHERE ${conditions.join(' AND ')} ORDER BY m.created_at DESC LIMIT 100`,
    values,
  );
  return result.rows;
}

async function createMaintenance(user, body) {
  const departmentId = departmentIdFor(user);
  await assertDepartmentResource(body.resourceId, departmentId);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO maintenance_requests
       (department_id, requested_by, resource_id, title, description, priority)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [departmentId, user.id, body.resourceId, body.title, body.description, body.priority || 'MEDIUM'],
    );
    await writeAudit(client, { actorId: user.id, action: 'department.maintenance_created', entityType: 'maintenance_request', entityId: result.rows[0].id, metadata: { departmentId, resourceId: body.resourceId } });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function reports(user) {
  const departmentId = departmentIdFor(user);
  const [resourceUsage, bookingActivity, requests, members, maintenance] = await Promise.all([
    pool.query(`SELECT status AS name, COUNT(*)::int AS count FROM resources WHERE department_id=$1 GROUP BY status`, [departmentId]),
    pool.query(`SELECT status AS name, COUNT(*)::int AS count FROM bookings WHERE department_id=$1 GROUP BY status`, [departmentId]),
    pool.query(`SELECT status AS name, COUNT(*)::int AS count FROM resource_requests WHERE department_id=$1 GROUP BY status`, [departmentId]),
    pool.query(`SELECT r.code AS name, COUNT(*)::int AS count FROM users u JOIN roles r ON r.id=u.role_id WHERE u.department_id=$1 GROUP BY r.code`, [departmentId]),
    pool.query(`SELECT status AS name, COUNT(*)::int AS count FROM maintenance_requests WHERE department_id=$1 GROUP BY status`, [departmentId]),
  ]);
  return {
    resourceUsage: resourceUsage.rows,
    bookingActivity: bookingActivity.rows,
    resourceRequests: requests.rows,
    memberStatistics: members.rows,
    maintenanceActivity: maintenance.rows,
  };
}

module.exports = {
  overview, members, memberProfile, resources, resourceHistory, resourceRequests,
  createResourceRequest, cancelResourceRequest, rooms, bookings, createBooking,
  cancelBooking, maintenance, createMaintenance, reports,
};
