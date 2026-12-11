const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');
const structureService = require('../structure/structure.service');

const departmentColumns = `d.id, d.name, d.code, d.description, d.campus_id AS "campusId",
  c.name AS "campusName", d.department_head_id AS "departmentHeadId",
  head.full_name AS "departmentHeadName", d.is_active AS "isActive",
  CASE WHEN d.is_active THEN 'ACTIVE' ELSE 'INACTIVE' END AS status,
  d.created_at AS "createdAt", d.updated_at AS "updatedAt"`;

function assertDepartmentScope(user, department) {
  if (user.role === 'super_admin') return;
  if (!department.campusId || !user.campusId || department.campusId !== user.campusId) {
    throw new HttpError(404, 'DEPARTMENT_NOT_FOUND', 'Department not found');
  }
  if (user.role === 'department_head' && department.id !== user.departmentId) {
    throw new HttpError(404, 'DEPARTMENT_NOT_FOUND', 'Department not found');
  }
}

async function findDepartment(id, db = pool) {
  const result = await db.query(
    `SELECT ${departmentColumns} FROM departments d
     LEFT JOIN campuses c ON c.id = d.campus_id
     LEFT JOIN users head ON head.id = d.department_head_id
     WHERE d.id = $1`,
    [id],
  );
  return result.rows[0] || null;
}

async function getDepartment(id, user, db = pool) {
  const department = await findDepartment(id, db);
  if (!department) throw new HttpError(404, 'DEPARTMENT_NOT_FOUND', 'Department not found');
  assertDepartmentScope(user, department);
  return department;
}

async function listDepartments(user, query) {
  const values = [];
  const conditions = [];
  if (user.role !== 'super_admin') {
    if (!user.campusId) conditions.push('FALSE');
    else {
      values.push(user.campusId);
      conditions.push(`d.campus_id = $${values.length}`);
    }
    if (user.role === 'department_head' && user.departmentId) {
      values.push(user.departmentId);
      conditions.push(`d.id = $${values.length}`);
    }
  }
  if (query.campusId) {
    values.push(query.campusId);
    conditions.push(`d.campus_id = $${values.length}`);
  }
  if (query.status) {
    values.push(query.status === 'ACTIVE');
    conditions.push(`d.is_active = $${values.length}`);
  }
  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(d.name ILIKE $${values.length} OR d.code ILIKE $${values.length})`);
  }
  return structureService.pageRows({
    select: departmentColumns,
    from: 'departments d LEFT JOIN campuses c ON c.id = d.campus_id LEFT JOIN users head ON head.id = d.department_head_id',
    conditions, values, query,
    sorts: { name: 'd.name', code: 'd.code', createdAt: 'd.created_at' },
  });
}

async function listPublicDepartments(campusId) {
  const values = [];
  const conditions = ['is_active = true'];
  if (campusId) {
    values.push(campusId);
    conditions.push(`campus_id = $1`);
  }
  const result = await pool.query(
    `SELECT id, name, code, campus_id AS "campusId"
     FROM departments WHERE ${conditions.join(' AND ')} ORDER BY name`,
    values,
  );
  return result.rows;
}

async function validateDepartmentHead(client, departmentHeadId, campusId, departmentId = null) {
  if (!departmentHeadId) return;
  const result = await client.query(
    `SELECT u.id, u.campus_id AS "campusId", r.code AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1`,
    [departmentHeadId],
  );
  const candidate = result.rows[0];
  if (!candidate || candidate.role !== 'department_head'
      || (candidate.campusId && candidate.campusId !== campusId)) {
    throw new HttpError(400, 'INVALID_DEPARTMENT_HEAD', 'Choose an existing Department Head assigned to this campus');
  }
  if (departmentId) {
    const assigned = await client.query(
      'SELECT 1 FROM departments WHERE department_head_id = $1 AND id <> $2',
      [departmentHeadId, departmentId],
    );
    if (assigned.rowCount) throw new HttpError(409, 'DEPARTMENT_HEAD_ASSIGNED', 'This Department Head already leads another department');
  }
}

async function createDepartment(fields, user) {
  if (!fields.campusId && user.role !== 'super_admin') {
    throw new HttpError(403, 'FORBIDDEN', 'Only a Super Admin can create a central department');
  }
  if (fields.campusId) structureService.assertCampusScope(user, fields.campusId, null, { write: true });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const campusResult = fields.campusId
      ? await client.query('SELECT id, status FROM campuses WHERE id = $1', [fields.campusId])
      : { rowCount: 1, rows: [{ id: null, status: 'ACTIVE' }] };
    if (!campusResult.rowCount) throw new HttpError(400, 'INVALID_CAMPUS', 'Choose an existing campus');
    if (campusResult.rows[0].status !== 'ACTIVE') throw new HttpError(409, 'CAMPUS_INACTIVE', 'Departments cannot be added to an inactive campus');
    await validateDepartmentHead(client, fields.departmentHeadId, fields.campusId);
    const inserted = await client.query(
      `INSERT INTO departments (name, code, description, campus_id, department_head_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [fields.name.trim(), fields.code.trim(), fields.description || null, fields.campusId || null,
        fields.departmentHeadId || null, (fields.status || 'ACTIVE') === 'ACTIVE'],
    );
    if (fields.departmentHeadId) {
      await client.query(
        'UPDATE users SET department_id = $1, campus_id = COALESCE($2, campus_id), updated_at = NOW() WHERE id = $3',
        [inserted.rows[0].id, fields.campusId || null, fields.departmentHeadId],
      );
    }
    await writeAudit(client, { actorId: user.id, action: 'department.created', entityType: 'department', entityId: inserted.rows[0].id });
    const department = await findDepartment(inserted.rows[0].id, client);
    await client.query('COMMIT');
    return department;
  } catch (error) {
    await client.query('ROLLBACK');
    structureService.mapDatabaseError(error, 'department');
  } finally {
    client.release();
  }
}

async function updateDepartment(id, fields, user, statusOnly = false) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await getDepartment(id, user, client);
    const map = { name: 'name', code: 'code', description: 'description', campusId: 'campus_id',
      departmentHeadId: 'department_head_id', status: 'is_active' };
    const entries = Object.entries(fields).filter(([key]) => map[key] && (!statusOnly || key === 'status'));
    if (!entries.length) {
      await client.query('COMMIT');
      return current;
    }
    const nextCampusId = fields.campusId === undefined ? current.campusId : fields.campusId;
    if (nextCampusId) structureService.assertCampusScope(user, nextCampusId, null, { write: true });
    else if (user.role !== 'super_admin') throw new HttpError(403, 'FORBIDDEN', 'Only a Super Admin can make a department central');
    if (fields.departmentHeadId !== undefined) {
      await validateDepartmentHead(client, fields.departmentHeadId, nextCampusId, id);
    }
    const values = [];
    const assignments = entries.map(([key, value]) => {
      const fieldValue = key === 'status' ? value === 'ACTIVE' : (value === '' ? null : value);
      values.push(fieldValue);
      return `${map[key]} = $${values.length}`;
    });
    assignments.push('updated_at = NOW()');
    values.push(id);
    await client.query(`UPDATE departments SET ${assignments.join(', ')} WHERE id = $${values.length}`, values);
    const nextHeadId = fields.departmentHeadId === undefined ? current.departmentHeadId : fields.departmentHeadId;
    if (current.departmentHeadId && current.departmentHeadId !== nextHeadId) {
      await client.query(
        'UPDATE users SET department_id = NULL, updated_at = NOW() WHERE id = $1 AND department_id = $2',
        [current.departmentHeadId, id],
      );
    }
    if (nextHeadId) {
      await client.query(
        'UPDATE users SET department_id = $1, campus_id = COALESCE($2, campus_id), updated_at = NOW() WHERE id = $3',
        [id, nextCampusId, nextHeadId],
      );
    }
    await writeAudit(client, {
      actorId: user.id,
      action: statusOnly ? 'department.status_changed' : 'department.updated',
      entityType: 'department',
      entityId: id,
      metadata: { changedFields: entries.map(([key]) => key) },
    });
    const department = await findDepartment(id, client);
    await client.query('COMMIT');
    return department;
  } catch (error) {
    await client.query('ROLLBACK');
    structureService.mapDatabaseError(error, 'department');
  } finally {
    client.release();
  }
}

async function deleteDepartment(id, user) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const department = await getDepartment(id, user, client);
    const usage = await client.query(
      `SELECT EXISTS (SELECT 1 FROM users WHERE department_id = $1)
        OR EXISTS (SELECT 1 FROM buildings WHERE department_id = $1)
        OR EXISTS (SELECT 1 FROM rooms WHERE department_id = $1) AS in_use`,
      [id],
    );
    if (usage.rows[0].in_use) throw new HttpError(409, 'DEPARTMENT_IN_USE', 'Department cannot be deleted while users, buildings, or rooms reference it');
    await client.query('DELETE FROM departments WHERE id = $1', [id]);
    await writeAudit(client, { actorId: user.id, action: 'department.deleted', entityType: 'department', entityId: id });
    await client.query('COMMIT');
    return department;
  } catch (error) {
    await client.query('ROLLBACK');
    structureService.mapDatabaseError(error, 'department', true);
  } finally {
    client.release();
  }
}

async function listDepartmentRooms(id, user, query) {
  const department = await getDepartment(id, user);
  const values = [id];
  const conditions = ['r.department_id = $1'];
  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(r.room_number ILIKE $${values.length} OR r.room_name ILIKE $${values.length})`);
  }
  if (query.roomType) {
    values.push(query.roomType);
    conditions.push(`r.room_type = $${values.length}`);
  }
  return structureService.pageRows({
    select: `r.id, r.room_number AS "roomNumber", r.room_name AS "roomName", r.room_type AS "roomType",
      r.capacity, r.area, r.status, r.availability_status AS "availabilityStatus",
      f.floor_number AS "floorNumber", b.building_name AS "buildingName", c.name AS "campusName",
      r.department_id AS "departmentId", d.name AS "departmentName"`,
    from: 'rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id JOIN campuses c ON c.id = b.campus_id LEFT JOIN departments d ON d.id = r.department_id',
    conditions, values, query,
    sorts: { name: 'r.room_name', number: 'r.room_number', capacity: 'r.capacity', createdAt: 'r.created_at' },
  }).then((result) => ({ ...result, department }));
}

module.exports = {
  listDepartments, listPublicDepartments, getDepartment, createDepartment,
  updateDepartment, deleteDepartment, listDepartmentRooms,
};
