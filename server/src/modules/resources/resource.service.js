const { randomBytes } = require('node:crypto');
const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

function scopeWhere(user, alias, values, conditions) {
  if (user.role === 'super_admin') return;
  if (!user.campusId) {
    conditions.push('FALSE');
    return;
  }
  values.push(user.campusId);
  conditions.push(`${alias}.campus_id = $${values.length}`);
  if (user.role === 'department_head' && user.departmentId) {
    values.push(user.departmentId);
    conditions.push(`(${alias}.department_id IS NULL OR ${alias}.department_id = $${values.length})`);
  }
}

function generateAssetTag() {
  return `CR-${randomBytes(5).toString('hex').toUpperCase()}`;
}

async function assertLocation(client, body) {
  const result = await client.query(
    `SELECT b.campus_id, b.id AS building_id, f.id AS floor_id, r.id AS room_id
       FROM buildings b
       JOIN floors f ON f.building_id = b.id
       LEFT JOIN rooms r ON r.floor_id = f.id
      WHERE b.id = $1 AND f.id = $2 AND ($3::uuid IS NULL OR r.id = $3)
        AND b.status = 'ACTIVE' AND f.status = 'ACTIVE'
        AND ($3::uuid IS NULL OR r.status = 'ACTIVE')`,
    [body.buildingId, body.floorId, body.roomId || null],
  );
  if (!result.rowCount) throw new HttpError(400, 'INVALID_LOCATION', 'The building, floor, and room are not a valid active location');
  if (result.rows[0].campus_id !== body.campusId) throw new HttpError(400, 'INVALID_LOCATION', 'The building does not belong to the selected campus');
}

function assertScope(user, campusId, departmentId) {
  if (user.role === 'super_admin') return;
  if (!user.campusId || campusId !== user.campusId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'The requested resource was not found');
  if (user.role === 'department_head' && departmentId && user.departmentId && departmentId !== user.departmentId) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'The requested resource was not found');
  }
}

async function listCategories(user, query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 100);
  const values = [];
  const conditions = [];
  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(name ILIKE $${values.length} OR code ILIKE $${values.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM resource_categories ${where}`, values);
  const result = await pool.query(
    `SELECT id, name, code, description, parent_id AS "parentId", is_active AS "isActive",
            created_at AS "createdAt", updated_at AS "updatedAt"
       FROM resource_categories ${where}
       ORDER BY name LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total / limit) } };
}

async function getCategory(id) {
  const result = await pool.query(`SELECT id, name, code, description, parent_id AS "parentId", is_active AS "isActive" FROM resource_categories WHERE id = $1`, [id]);
  if (!result.rowCount) throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Resource category not found');
  return result.rows[0];
}

async function createCategory(body, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO resource_categories (name, code, description, parent_id, is_active)
       VALUES ($1, $2, $3, $4, COALESCE($5, true))
       RETURNING id, name, code, description, parent_id AS "parentId", is_active AS "isActive"`,
      [body.name, body.code, body.description || null, body.parentId || null, body.isActive],
    );
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_CATEGORY_CREATED', entityType: 'resource_category', entityId: result.rows[0].id, metadata: { name: body.name } });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw new HttpError(409, 'DUPLICATE_CATEGORY', 'A category with that code already exists');
    throw error;
  } finally {
    client.release();
  }
}

async function updateCategory(id, body, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE resource_categories SET
         name = COALESCE($1, name), code = COALESCE($2, code),
         description = COALESCE($3, description), parent_id = COALESCE($4, parent_id),
         is_active = COALESCE($5, is_active), updated_at = now()
       WHERE id = $6
       RETURNING id, name, code, description, parent_id AS "parentId", is_active AS "isActive"`,
      [body.name, body.code, body.description, body.parentId, body.isActive, id],
    );
    if (!result.rowCount) throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Resource category not found');
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_CATEGORY_UPDATED', entityType: 'resource_category', entityId: id, metadata: body });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw new HttpError(409, 'DUPLICATE_CATEGORY', 'A category with that code already exists');
    throw error;
  } finally {
    client.release();
  }
}

async function deleteCategory(id, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`DELETE FROM resource_categories WHERE id = $1 RETURNING id, name, code`, [id]);
    if (!result.rowCount) throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Resource category not found');
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_CATEGORY_DELETED', entityType: 'resource_category', entityId: id, metadata: result.rows[0] });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23503') throw new HttpError(409, 'CATEGORY_IN_USE', 'This category is in use and cannot be deleted');
    throw error;
  } finally {
    client.release();
  }
}

const resourceSelect = `r.id, r.name, r.category_id AS "categoryId", rc.name AS "categoryName",
  r.resource_type AS "resourceType", r.tracking_mode AS "trackingMode", r.asset_tag AS "assetTag",
  r.quantity, r.description, r.manufacturer, r.model, r.serial_number AS "serialNumber",
  r.purchase_date AS "purchaseDate", r.purchase_price AS "purchasePrice", r.supplier,
  r.warranty_expiration_date AS "warrantyExpirationDate", r.condition, r.status,
  r.campus_id AS "campusId", c.name AS "campusName", r.building_id AS "buildingId",
  b.building_name AS "buildingName", r.floor_id AS "floorId", f.floor_number AS "floorNumber",
  r.room_id AS "roomId", room.room_name AS "roomName", room.room_number AS "roomNumber",
  r.department_id AS "departmentId", d.name AS "departmentName",
  r.created_at AS "createdAt", r.updated_at AS "updatedAt"`;
const resourceFrom = `resources r
  JOIN resource_categories rc ON rc.id = r.category_id
  JOIN campuses c ON c.id = r.campus_id
  JOIN buildings b ON b.id = r.building_id
  JOIN floors f ON f.id = r.floor_id
  LEFT JOIN rooms room ON room.id = r.room_id
  LEFT JOIN departments d ON d.id = r.department_id`;

async function listResources(user, query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  const values = [];
  const conditions = [];
  scopeWhere(user, 'r', values, conditions);
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(r.name ILIKE $${values.length} OR r.asset_tag ILIKE $${values.length} OR r.serial_number ILIKE $${values.length})`); }
  ['categoryId', 'status', 'condition', 'campusId', 'buildingId', 'roomId', 'departmentId'].forEach((key) => {
    if (!query[key]) return;
    const column = { categoryId: 'category_id', campusId: 'campus_id', buildingId: 'building_id', roomId: 'room_id', departmentId: 'department_id', status: 'status', condition: 'condition' }[key];
    values.push(query[key]);
    conditions.push(`r.${column} = $${values.length}`);
  });
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM ${resourceFrom} ${where}`, values);
  const sort = query.sortBy === 'name' ? 'r.name' : query.sortBy === 'assetTag' ? 'r.asset_tag' : 'r.created_at';
  const direction = query.sortOrder === 'desc' ? 'DESC' : 'ASC';
  const result = await pool.query(
    `SELECT ${resourceSelect} FROM ${resourceFrom} ${where} ORDER BY ${sort} ${direction} LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total / limit) } };
}

async function getResource(id, user) {
  const result = await pool.query(`SELECT ${resourceSelect} FROM ${resourceFrom} WHERE r.id = $1`, [id]);
  if (!result.rowCount) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resource not found');
  assertScope(user, result.rows[0].campusId, result.rows[0].departmentId);
  const [images, assignments, movements] = await Promise.all([
    pool.query(`SELECT id, file_name AS "fileName", file_path AS "filePath", mime_type AS "mimeType", file_size AS "fileSize", is_primary AS "isPrimary" FROM resource_images WHERE resource_id = $1 ORDER BY created_at`, [id]),
    pool.query(`SELECT ra.id, ra.status, ra.assignment_date AS "assignmentDate", ra.expected_return_date AS "expectedReturnDate", ra.actual_return_date AS "actualReturnDate", u.full_name AS "assignedUserName", d.name AS "departmentName" FROM resource_assignments ra LEFT JOIN users u ON u.id = ra.assigned_user_id LEFT JOIN departments d ON d.id = ra.department_id WHERE ra.resource_id = $1 ORDER BY ra.assignment_date DESC`, [id]),
    pool.query(`SELECT id, transfer_date AS "transferDate", reason, notes FROM resource_movements WHERE resource_id = $1 ORDER BY transfer_date DESC`, [id]),
  ]);
  return { ...result.rows[0], images: images.rows, assignments: assignments.rows, movements: movements.rows };
}

async function createResource(body, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await assertLocation(client, body);
    if (body.serialNumber) {
      const serial = await client.query('SELECT 1 FROM resources WHERE lower(serial_number) = lower($1)', [body.serialNumber]);
      if (serial.rowCount) throw new HttpError(409, 'DUPLICATE_SERIAL', 'A resource with that serial number already exists');
    }
    let assetTag = body.assetTag || null;
    if (body.trackingMode !== 'CONSUMABLE') {
      if (!assetTag) assetTag = generateAssetTag();
      const tag = await client.query('SELECT 1 FROM resources WHERE lower(asset_tag) = lower($1)', [assetTag]);
      if (tag.rowCount) assetTag = generateAssetTag();
    } else assetTag = null;
    const trackingMode = body.trackingMode || body.resourceType || 'INDIVIDUAL';
    const resourceType = trackingMode;
    const result = await client.query(
      `INSERT INTO resources (
        name, category_id, resource_type, tracking_mode, asset_tag, quantity, description,
        manufacturer, model, serial_number, purchase_date, purchase_price, supplier,
        warranty_expiration_date, condition, status, campus_id, building_id, floor_id,
        room_id, department_id, created_by, updated_by
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23
      ) RETURNING id`,
      [body.name, body.categoryId, resourceType, trackingMode, assetTag, body.quantity || 1,
       body.description || null, body.manufacturer || null, body.model || null, body.serialNumber || null,
       body.purchaseDate || null, body.purchasePrice || null, body.supplier || null,
       body.warrantyExpirationDate || null, body.condition || 'NEW', body.status || 'AVAILABLE',
       body.campusId, body.buildingId, body.floorId, body.roomId || null, body.departmentId || null, user.id, user.id],
    );
    if (trackingMode === 'CONSUMABLE') {
      await client.query(`INSERT INTO inventory_stock (resource_id, quantity_on_hand, quantity_reserved, unit)
                          VALUES ($1, $2, 0, COALESCE($3, 'units'))
                          ON CONFLICT (resource_id) DO UPDATE SET quantity_on_hand = EXCLUDED.quantity_on_hand`,
        [result.rows[0].id, body.quantity || 1, body.unit]);
    }
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_CREATED', entityType: 'resource', entityId: result.rows[0].id, metadata: { name: body.name, assetTag } });
    await client.query('COMMIT');
    return getResource(result.rows[0].id, user);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw new HttpError(409, 'DUPLICATE_RESOURCE', 'The asset tag or serial number already exists');
    throw error;
  } finally {
    client.release();
  }
}

async function updateResource(id, body, user) {
  const existing = await getResource(id, user);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await assertLocation(client, { ...existing, ...body });
    const result = await client.query(
      `UPDATE resources SET name=COALESCE($1,name), category_id=COALESCE($2,category_id),
        description=COALESCE($3,description), manufacturer=COALESCE($4,manufacturer),
        model=COALESCE($5,model), serial_number=COALESCE($6,serial_number),
        purchase_date=COALESCE($7,purchase_date), purchase_price=COALESCE($8,purchase_price),
        supplier=COALESCE($9,supplier), warranty_expiration_date=COALESCE($10,warranty_expiration_date),
        condition=COALESCE($11,condition), status=COALESCE($12,status),
        campus_id=COALESCE($13,campus_id), building_id=COALESCE($14,building_id),
        floor_id=COALESCE($15,floor_id), room_id=COALESCE($16,room_id),
        department_id=COALESCE($17,department_id), quantity=COALESCE($18,quantity),
        updated_by=$19, updated_at=now() WHERE id=$20 RETURNING id`,
      [body.name, body.categoryId, body.description, body.manufacturer, body.model, body.serialNumber,
       body.purchaseDate, body.purchasePrice, body.supplier, body.warrantyExpirationDate,
       body.condition, body.status, body.campusId, body.buildingId, body.floorId, body.roomId,
       body.departmentId, body.quantity, user.id, id],
    );
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_UPDATED', entityType: 'resource', entityId: id, metadata: body });
    await client.query('COMMIT');
    return getResource(id, user);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw new HttpError(409, 'DUPLICATE_RESOURCE', 'The asset tag or serial number already exists');
    throw error;
  } finally {
    client.release();
  }
}

async function updateResourceStatus(id, status, user) {
  const existing = await getResource(id, user);
  if (existing.status === 'ASSIGNED' && status !== 'AVAILABLE' && status !== 'ASSIGNED') throw new HttpError(409, 'INVALID_STATUS_CHANGE', 'Assigned resources must be returned before status can change');
  if (existing.status === 'RETIRED') throw new HttpError(409, 'INVALID_STATUS_CHANGE', 'Retired resources cannot change status');
  if (status === 'ASSIGNED' && existing.status !== 'ASSIGNED') throw new HttpError(409, 'INVALID_STATUS_CHANGE', 'Use the assignment workflow to assign a resource');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`UPDATE resources SET status=$1, updated_by=$2, updated_at=now() WHERE id=$3 RETURNING id`, [status, user.id, id]);
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_STATUS_CHANGED', entityType: 'resource', entityId: id, metadata: { from: existing.status, to: status } });
    await client.query('COMMIT');
    return getResource(result.rows[0].id, user);
  } finally {
    client.release();
  }
}

async function deleteResource(id, user) {
  const existing = await getResource(id, user);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const active = await client.query(`SELECT 1 FROM resource_assignments WHERE resource_id=$1 AND status='ACTIVE'`, [id]);
    if (active.rowCount) throw new HttpError(409, 'RESOURCE_ASSIGNED', 'Assigned resources cannot be archived');
    await client.query(`UPDATE resources SET status='RETIRED', updated_by=$1, updated_at=now() WHERE id=$2`, [user.id, id]);
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_ARCHIVED', entityType: 'resource', entityId: id, metadata: { previousStatus: existing.status } });
    await client.query('COMMIT');
    return getResource(id, user);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function createAssignment(fields, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resource = await client.query(
      `SELECT id, status, campus_id AS "campusId", department_id AS "departmentId", tracking_mode AS "trackingMode"
       FROM resources WHERE id = $1`, [fields.resourceId],
    );
    if (!resource.rowCount) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resource not found');
    const row = resource.rows[0];
    assertScope(user, row.campusId, row.departmentId);
    if (row.trackingMode === 'CONSUMABLE') throw new HttpError(400, 'CONSUMABLE_RESOURCE', 'Consumable resources must be issued through inventory stock-out');
    if (!['AVAILABLE', 'RESERVED'].includes(row.status)) throw new HttpError(409, 'RESOURCE_NOT_ASSIGNABLE', 'Only available or reserved resources can be assigned');
    if (row.status === 'ASSIGNED') throw new HttpError(409, 'RESOURCE_ALREADY_ASSIGNED', 'The resource already has an active assignment');
    const active = await client.query(`SELECT 1 FROM resource_assignments WHERE resource_id=$1 AND status='ACTIVE'`, [fields.resourceId]);
    if (active.rowCount) throw new HttpError(409, 'RESOURCE_ALREADY_ASSIGNED', 'The resource already has an active assignment');
    const result = await client.query(
      `INSERT INTO resource_assignments (
        resource_id, assigned_user_id, department_id, expected_return_date, purpose, notes, assigned_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, resource_id AS "resourceId", assigned_user_id AS "assignedUserId",
                 department_id AS "departmentId", status, assignment_date AS "assignmentDate",
                 expected_return_date AS "expectedReturnDate"`,
      [fields.resourceId, fields.assignedUserId || null, fields.departmentId || null,
       fields.expectedReturnDate || null, fields.purpose || null, fields.notes || null, user.id],
    );
    await client.query(`UPDATE resources SET status='ASSIGNED', updated_by=$1, updated_at=now() WHERE id=$2`, [user.id, fields.resourceId]);
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_ASSIGNED', entityType: 'resource_assignment', entityId: result.rows[0].id, metadata: { resourceId: fields.resourceId, assignedUserId: fields.assignedUserId } });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listAssignments(user, query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  const values = [];
  const conditions = [];
  scopeWhere(user, 'r', values, conditions);
  if (query.status) { values.push(query.status); conditions.push(`ra.status = $${values.length}`); }
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(r.name ILIKE $${values.length} OR r.asset_tag ILIKE $${values.length} OR u.full_name ILIKE $${values.length})`); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM resource_assignments ra JOIN resources r ON r.id=ra.resource_id
     LEFT JOIN users u ON u.id=ra.assigned_user_id ${where}`,
    values,
  );
  const result = await pool.query(
    `SELECT ra.id, ra.resource_id AS "resourceId", r.name AS "resourceName", r.asset_tag AS "assetTag",
            ra.assigned_user_id AS "assignedUserId", u.full_name AS "assignedUserName",
            ra.department_id AS "departmentId", d.name AS "departmentName",
            ra.assignment_date AS "assignmentDate", ra.expected_return_date AS "expectedReturnDate",
            ra.actual_return_date AS "actualReturnDate", ra.status, ra.purpose, ra.notes,
            CASE WHEN ra.status='ACTIVE' AND ra.expected_return_date IS NOT NULL
                 AND ra.expected_return_date < now() THEN true ELSE false END AS "isOverdue"
     FROM resource_assignments ra
     JOIN resources r ON r.id=ra.resource_id
     LEFT JOIN users u ON u.id=ra.assigned_user_id
     LEFT JOIN departments d ON d.id=ra.department_id
     ${where} ORDER BY ra.assignment_date DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total / limit) } };
}

async function returnAssignment(id, body, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const assignment = await client.query(
      `SELECT ra.resource_id AS "resourceId", ra.status, r.campus_id AS "campusId", r.department_id AS "departmentId"
       FROM resource_assignments ra JOIN resources r ON r.id=ra.resource_id WHERE ra.id=$1`,
      [id],
    );
    if (!assignment.rowCount) throw new HttpError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
    const row = assignment.rows[0];
    assertScope(user, row.campusId, row.departmentId);
    if (row.status !== 'ACTIVE') throw new HttpError(409, 'ASSIGNMENT_NOT_ACTIVE', 'Only active assignments can be returned');
    const condition = body.condition || 'GOOD';
    await client.query(
      `UPDATE resource_assignments SET status='RETURNED', actual_return_date=now(),
       return_condition=$1, updated_at=now() WHERE id=$2`,
      [condition, id],
    );
    await client.query(
      `UPDATE resources SET status=$1, condition=$2, updated_by=$3, updated_at=now()
       WHERE id=$4`,
      [condition === 'DAMAGED' ? 'DAMAGED' : 'AVAILABLE', condition, user.id, row.resourceId],
    );
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_RETURNED', entityType: 'resource_assignment', entityId: id, metadata: { resourceId: row.resourceId, condition } });
    await client.query('COMMIT');
    const result = await pool.query(`SELECT * FROM resource_assignments WHERE id=$1`, [id]);
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function createMovement(fields, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(
      `SELECT r.id, r.campus_id AS "campusId", r.building_id AS "buildingId", r.floor_id AS "floorId",
              r.room_id AS "roomId", r.department_id AS "departmentId"
       FROM resources r WHERE r.id=$1`,
      [fields.resourceId],
    );
    if (!existing.rowCount) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resource not found');
    const before = existing.rows[0];
    assertScope(user, before.campusId, before.departmentId);
    let toCampusId = before.campusId;
    let toBuildingId = before.buildingId;
    let toFloorId = before.floorId;
    if (fields.roomId) {
      const location = await client.query(
        `SELECT r.id, f.id AS "floorId", b.id AS "buildingId", b.campus_id AS "campusId"
         FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id
         WHERE r.id=$1 AND r.status='ACTIVE'`, [fields.roomId],
      );
      if (!location.rowCount) throw new HttpError(400, 'INVALID_LOCATION', 'The selected room is not active');
      toCampusId = location.rows[0].campusId;
      toBuildingId = location.rows[0].buildingId;
      toFloorId = location.rows[0].floorId;
    }
    const toDepartmentId = fields.departmentId || before.departmentId;
    assertScope(user, toCampusId, toDepartmentId);
    const result = await client.query(
      `INSERT INTO resource_movements (
        resource_id, from_campus_id, to_campus_id, from_building_id, to_building_id,
        from_floor_id, to_floor_id, from_room_id, to_room_id, from_department_id, to_department_id,
        requested_by, approved_by, reason, notes
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING id, resource_id AS "resourceId", transfer_date AS "transferDate", reason, notes`,
      [fields.resourceId, before.campusId, toCampusId, before.buildingId, toBuildingId,
       before.floorId, toFloorId, before.roomId, fields.roomId || before.roomId,
       before.departmentId, toDepartmentId, user.id, ['super_admin', 'campus_admin'].includes(user.role) ? user.id : null,
       fields.reason, fields.notes || null],
    );
    await client.query(
      `UPDATE resources SET campus_id=$1, building_id=$2, floor_id=$3, room_id=$4, department_id=$5,
       updated_by=$6, updated_at=now() WHERE id=$7`,
      [toCampusId, toBuildingId, toFloorId, fields.roomId || before.roomId, toDepartmentId, user.id, fields.resourceId],
    );
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_TRANSFERRED', entityType: 'resource_movement', entityId: result.rows[0].id, metadata: { resourceId: fields.resourceId, reason: fields.reason } });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listMovements(user, query, resourceId) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  const values = [];
  const conditions = [];
  scopeWhere(user, 'r', values, conditions);
  if (resourceId) { values.push(resourceId); conditions.push(`rm.resource_id=$${values.length}`); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM resource_movements rm JOIN resources r ON r.id=rm.resource_id ${where}`, values);
  const result = await pool.query(
    `SELECT rm.id, rm.resource_id AS "resourceId", r.name AS "resourceName", r.asset_tag AS "assetTag",
            rm.transfer_date AS "transferDate", rm.reason, rm.notes,
            rm.from_room_id AS "fromRoomId", rm.to_room_id AS "toRoomId",
            rm.from_department_id AS "fromDepartmentId", rm.to_department_id AS "toDepartmentId"
     FROM resource_movements rm JOIN resources r ON r.id=rm.resource_id ${where}
     ORDER BY rm.transfer_date DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total / limit) } };
}

async function listInventoryStock(user, query) {
  const values = [];
  const conditions = [`r.tracking_mode='CONSUMABLE'`];
  scopeWhere(user, 'r', values, conditions);
  const where = conditions.join(' AND ');
  const result = await pool.query(
    `SELECT r.id AS "resourceId", r.name AS "resourceName", r.asset_tag AS "assetTag",
            rc.name AS "categoryName", COALESCE(s.quantity_on_hand,0) AS "quantityOnHand",
            COALESCE(s.quantity_reserved,0) AS "quantityReserved",
            COALESCE(s.quantity_on_hand,0)-COALESCE(s.quantity_reserved,0) AS "quantityAvailable",
            COALESCE(s.unit,'units') AS unit,
            COALESCE(s.minimum_stock_level,0) AS "minimumStockLevel",
            CASE WHEN COALESCE(s.quantity_on_hand,0)-COALESCE(s.quantity_reserved,0)
                 <= COALESCE(s.minimum_stock_level,0) THEN true ELSE false END AS "isLowStock"
     FROM resources r
     JOIN resource_categories rc ON rc.id=r.category_id
     LEFT JOIN inventory_stock s ON s.resource_id=r.id
     WHERE ${where}
     ORDER BY r.name`,
    values,
  );
  return { rows: result.rows, pagination: { page: 1, limit: result.rows.length, total: result.rows.length, pages: 1 } };
}

async function createInventoryTransaction(body, user) {
  const transactionType = body.transactionType || (body.mode === 'stock-in' ? 'STOCK_IN' : body.mode === 'stock-out' ? 'STOCK_OUT' : null);
  const normalizedType = ['STOCK_IN', 'RECEIVE'].includes(transactionType) ? 'STOCK_IN'
    : ['STOCK_OUT', 'ISSUE'].includes(transactionType) ? 'STOCK_OUT'
    : transactionType;
  if (!['STOCK_IN', 'STOCK_OUT'].includes(normalizedType)) throw new HttpError(400, 'INVALID_TRANSACTION_TYPE', 'Use stock-in or stock-out');
  const quantity = Number(body.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) throw new HttpError(400, 'INVALID_QUANTITY', 'Quantity must be greater than zero');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const stock = await client.query(
      `SELECT s.resource_id, s.quantity_on_hand, s.quantity_reserved, r.tracking_mode, r.campus_id AS "campusId", r.department_id AS "departmentId", r.name
       FROM inventory_stock s JOIN resources r ON r.id=s.resource_id
       WHERE s.resource_id=$1 FOR UPDATE`,
      [body.resourceId],
    );
    if (!stock.rowCount) throw new HttpError(404, 'INVENTORY_NOT_FOUND', 'No consumable inventory record exists for this resource');
    const row = stock.rows[0];
    assertScope(user, row.campusId, row.departmentId);
    if (row.tracking_mode !== 'CONSUMABLE') throw new HttpError(400, 'NOT_CONSUMABLE', 'Stock transactions are only allowed for consumable resources');
    const nextBalance = normalizedType === 'STOCK_IN'
      ? Number(row.quantity_on_hand) + quantity
      : Number(row.quantity_on_hand) - quantity;
    if (nextBalance < 0) throw new HttpError(409, 'INSUFFICIENT_STOCK', 'There is not enough stock available');
    await client.query(`UPDATE inventory_stock SET quantity_on_hand=$1, updated_at=now() WHERE resource_id=$2`, [nextBalance, body.resourceId]);
    await client.query(`UPDATE resources SET quantity=$1, updated_by=$2, updated_at=now() WHERE id=$3`, [nextBalance, user.id, body.resourceId]);
    const result = await client.query(
      `INSERT INTO inventory_transactions (resource_id, transaction_type, quantity, balance_after, reason, notes, performed_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, resource_id AS "resourceId", transaction_type AS "transactionType",
                 quantity, balance_after AS "balanceAfter", reason, notes, created_at AS "createdAt"`,
      [body.resourceId, normalizedType, quantity, nextBalance, body.reason || 'Inventory adjustment', body.notes || null, user.id],
    );
    await writeAudit(client, { actorId: user.id, action: normalizedType === 'STOCK_IN' ? 'INVENTORY_STOCK_IN' : 'INVENTORY_STOCK_OUT', entityType: 'inventory_transaction', entityId: result.rows[0].id, metadata: { resourceId: body.resourceId, quantity, balanceAfter: nextBalance } });
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listInventoryTransactions(user, query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  const values = [];
  const conditions = [];
  scopeWhere(user, 'r', values, conditions);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM inventory_transactions it JOIN resources r ON r.id=it.resource_id ${where}`, values);
  const result = await pool.query(
    `SELECT it.id, it.resource_id AS "resourceId", r.name AS "resourceName",
            it.transaction_type AS "transactionType", it.quantity, it.balance_after AS "balanceAfter",
            it.reason, it.notes, it.created_at AS "createdAt"
     FROM inventory_transactions it JOIN resources r ON r.id=it.resource_id ${where}
     ORDER BY it.created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total / limit) } };
}

async function updateMinimumStock(resourceId, minimumStockLevel, user) {
  const quantity = Number(minimumStockLevel);
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new HttpError(400, 'INVALID_MINIMUM_STOCK', 'Minimum stock level must be zero or greater');
  }
  const stock = await pool.query(
    `SELECT s.resource_id, r.campus_id AS "campusId", r.department_id AS "departmentId"
     FROM inventory_stock s JOIN resources r ON r.id=s.resource_id
     WHERE s.resource_id=$1`,
    [resourceId],
  );
  if (!stock.rowCount) throw new HttpError(404, 'INVENTORY_NOT_FOUND', 'No consumable inventory record exists for this resource');
  assertScope(user, stock.rows[0].campusId, stock.rows[0].departmentId);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE inventory_stock SET minimum_stock_level=$1, updated_at=now() WHERE resource_id=$2`,
      [quantity, resourceId],
    );
    await writeAudit(client, {
      actorId: user.id,
      action: 'INVENTORY_MINIMUM_STOCK_UPDATED',
      entityType: 'inventory_stock',
      entityId: resourceId,
      metadata: { minimumStockLevel: quantity },
    });
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  return listInventoryStock(user, {});
}

async function lowStock(user) {
  const inventory = await listInventoryStock(user, {});
  return inventory.rows.filter((item) => item.isLowStock);
}

async function dashboard(user) {
  const values = [];
  const conditions = [];
  scopeWhere(user, 'r', values, conditions);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = await pool.query(
    `SELECT COUNT(*)::int AS "totalResources",
            COUNT(*) FILTER (WHERE status='AVAILABLE')::int AS "availableResources",
            COUNT(*) FILTER (WHERE status='ASSIGNED')::int AS "assignedResources",
            COUNT(*) FILTER (WHERE status='RESERVED')::int AS "reservedResources",
            COUNT(*) FILTER (WHERE status='UNDER_MAINTENANCE')::int AS "maintenanceResources",
            COUNT(*) FILTER (WHERE status='DAMAGED')::int AS "damagedResources",
            COUNT(*) FILTER (WHERE status='LOST')::int AS "lostResources",
            COUNT(*) FILTER (WHERE status='RETIRED')::int AS "retiredResources",
            COALESCE(SUM(purchase_price),0)::float AS "totalInventoryValue",
            COALESCE(SUM(quantity) FILTER (WHERE tracking_mode='CONSUMABLE'),0)::float AS "totalConsumableStock"
     FROM resources r ${where}`,
    values,
  );
  const monthlyWhere = `${where ? `${where} AND` : 'WHERE'} r.created_at >= now()-interval '12 months'`;
  const [category, status, campus, department, condition, monthly, lowStockResult, overdueResult] = await Promise.all([
    pool.query(`SELECT rc.name, COUNT(*)::int AS count FROM resources r JOIN resource_categories rc ON rc.id=r.category_id ${where} GROUP BY rc.name ORDER BY count DESC`, values),
    pool.query(`SELECT r.status AS name, COUNT(*)::int AS count FROM resources r ${where} GROUP BY r.status`, values),
    pool.query(`SELECT c.name, COUNT(*)::int AS count FROM resources r JOIN campuses c ON c.id=r.campus_id ${where} GROUP BY c.name`, values),
    pool.query(`SELECT COALESCE(d.name,'Unassigned') AS name, COUNT(*)::int AS count FROM resources r LEFT JOIN departments d ON d.id=r.department_id ${where} GROUP BY d.name`, values),
    pool.query(`SELECT r.condition AS name, COUNT(*)::int AS count FROM resources r ${where} GROUP BY r.condition`, values),
    pool.query(`SELECT to_char(r.created_at,'Mon') AS name, COUNT(*)::int AS count FROM resources r ${monthlyWhere} GROUP BY 1 ORDER BY MIN(r.created_at)`, values),
    pool.query(
      `SELECT COUNT(*)::int AS "lowStockAlerts"
       FROM inventory_stock s JOIN resources r ON r.id=s.resource_id
       ${conditions.length ? `${where} AND` : 'WHERE'}
       COALESCE(s.quantity_on_hand,0)-COALESCE(s.quantity_reserved,0) <= COALESCE(s.minimum_stock_level,0)`,
      values,
    ),
    pool.query(
      `SELECT COUNT(*)::int AS "overdueReturns"
       FROM resource_assignments ra JOIN resources r ON r.id=ra.resource_id
       ${conditions.length ? `${where} AND` : 'WHERE'}
       ra.status='ACTIVE' AND ra.expected_return_date IS NOT NULL
       AND ra.expected_return_date < now()`,
      values,
    ),
  ]);
  const summary = total.rows[0];
  return {
    ...summary,
    lowStockAlerts: lowStockResult.rows[0].lowStockAlerts,
    overdueReturns: overdueResult.rows[0].overdueReturns,
    resourcesByCategory: category.rows,
    resourcesByStatus: status.rows,
    resourcesByCampus: campus.rows,
    resourcesByDepartment: department.rows,
    resourcesByCondition: condition.rows,
    monthlyRegistrations: monthly.rows,
  };
}

async function updateAssignment(id, body, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(`SELECT ra.resource_id AS "resourceId", r.campus_id AS "campusId", r.department_id AS "departmentId" FROM resource_assignments ra JOIN resources r ON r.id=ra.resource_id WHERE ra.id=$1`, [id]);
    if (!existing.rowCount) throw new HttpError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
    assertScope(user, existing.rows[0].campusId, existing.rows[0].departmentId);
    const result = await client.query(
      `UPDATE resource_assignments SET expected_return_date=COALESCE($1,expected_return_date),
       purpose=COALESCE($2,purpose), notes=COALESCE($3,notes), updated_at=now() WHERE id=$4
       RETURNING id`,
      [body.expectedReturnDate || null, body.purpose, body.notes, id],
    );
    await writeAudit(client, { actorId: user.id, action: 'RESOURCE_ASSIGNMENT_UPDATED', entityType: 'resource_assignment', entityId: id, metadata: body });
    await client.query('COMMIT');
    return getAssignment(id, user);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function getAssignment(id, user) {
  const result = await pool.query(
    `SELECT ra.id, ra.resource_id AS "resourceId", r.name AS "resourceName",
            ra.assigned_user_id AS "assignedUserId", u.full_name AS "assignedUserName",
            ra.department_id AS "departmentId", d.name AS "departmentName",
            ra.status, ra.assignment_date AS "assignmentDate",
            ra.expected_return_date AS "expectedReturnDate", ra.actual_return_date AS "actualReturnDate",
            ra.purpose, ra.notes
     FROM resource_assignments ra JOIN resources r ON r.id=ra.resource_id
     LEFT JOIN users u ON u.id=ra.assigned_user_id LEFT JOIN departments d ON d.id=ra.department_id
     WHERE ra.id=$1`,
    [id],
  );
  if (!result.rowCount) throw new HttpError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  const resource = await pool.query(`SELECT campus_id, department_id FROM resources WHERE id=$1`, [result.rows[0].resourceId]);
  assertScope(user, resource.rows[0].campus_id, resource.rows[0].department_id);
  return result.rows[0];
}

async function deleteImage(id, user) {
  const existing = await pool.query(
    `SELECT ri.id, ri.resource_id AS "resourceId", r.campus_id AS "campusId", r.department_id AS "departmentId"
     FROM resource_images ri JOIN resources r ON r.id=ri.resource_id WHERE ri.id=$1`,
    [id],
  );
  if (!existing.rowCount) throw new HttpError(404, 'IMAGE_NOT_FOUND', 'Resource image not found');
  assertScope(user, existing.rows[0].campusId, existing.rows[0].departmentId);
  const result = await pool.query(`DELETE FROM resource_images WHERE id=$1 RETURNING id, resource_id AS "resourceId"`, [id]);
  if (!result.rowCount) throw new HttpError(404, 'IMAGE_NOT_FOUND', 'Resource image not found');
  await writeAudit(pool, { actorId: user.id, action: 'RESOURCE_IMAGE_DELETED', entityType: 'resource_image', entityId: id, metadata: result.rows[0] });
  return result.rows[0];
}

async function createImage(resourceId, body, user) {
  await getResource(resourceId, user);
  const result = await pool.query(
    `INSERT INTO resource_images (resource_id, file_name, file_path, mime_type, file_size, is_primary)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id, resource_id AS "resourceId", file_name AS "fileName", file_path AS "filePath"`,
    [resourceId, body.fileName, body.filePath, body.mimeType, body.fileSize, body.isPrimary || false],
  );
  await writeAudit(pool, { actorId: user.id, action: 'RESOURCE_IMAGE_ADDED', entityType: 'resource_image', entityId: result.rows[0].id, metadata: { resourceId } });
  return result.rows[0];
}

module.exports = {
  listCategories, getCategory, createCategory, updateCategory, deleteCategory,
  listResources, getResource, createResource, updateResource, updateResourceStatus, deleteResource,
  createAssignment, listAssignments, returnAssignment, updateAssignment, getAssignment,
  createMovement, listMovements,
  listInventoryStock, createInventoryTransaction, listInventoryTransactions, updateMinimumStock, lowStock,
  dashboard, createImage, deleteImage,
};
