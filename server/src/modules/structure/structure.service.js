const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

const campusColumns = `c.id, c.name, c.campus_code AS "campusCode", c.description,
  c.address, c.city, c.region, c.country, c.latitude, c.longitude, c.status,
  c.created_at AS "createdAt", c.updated_at AS "updatedAt"`;
const buildingColumns = `b.id, b.campus_id AS "campusId", b.department_id AS "departmentId",
  b.building_name AS "buildingName", b.building_code AS "buildingCode", b.description,
  b.building_type AS "buildingType", b.address, b.latitude, b.longitude,
  b.total_floors AS "totalFloors", b.image_url AS "imageUrl", b.image_alt AS "imageAlt",
  b.status, c.name AS "campusName",
  d.name AS "departmentName", b.created_at AS "createdAt", b.updated_at AS "updatedAt"`;
const floorColumns = `f.id, f.building_id AS "buildingId", f.floor_number AS "floorNumber",
  f.floor_name AS "floorName", f.description, f.status, b.building_name AS "buildingName",
  b.campus_id AS "campusId", b.department_id AS "buildingDepartmentId",
  f.created_at AS "createdAt", f.updated_at AS "updatedAt"`;
const roomColumns = `r.id, r.floor_id AS "floorId", r.department_id AS "departmentId",
  r.room_number AS "roomNumber", r.room_name AS "roomName", r.room_type AS "roomType",
  r.capacity, r.area, r.description, r.availability_status AS "availabilityStatus",
  r.status, f.floor_number AS "floorNumber", f.building_id AS "buildingId",
  b.building_name AS "buildingName", b.building_code AS "buildingCode",
  b.campus_id AS "campusId", c.name AS "campusName", d.name AS "departmentName",
  r.created_at AS "createdAt", r.updated_at AS "updatedAt"`;

const sortFields = {
  campuses: { name: 'c.name', code: 'c.campus_code', createdAt: 'c.created_at' },
  buildings: { name: 'b.building_name', code: 'b.building_code', createdAt: 'b.created_at' },
  floors: { number: 'f.floor_number', name: 'f.floor_name', createdAt: 'f.created_at' },
  rooms: { number: 'r.room_number', name: 'r.room_name', capacity: 'r.capacity', createdAt: 'r.created_at' },
};

function bind(values, value) {
  values.push(value);
  return `$${values.length}`;
}

function addScope(conditions, values, user, campusExpression, departmentExpression) {
  if (user.role === 'super_admin') return;
  if (!user.campusId) {
    conditions.push('FALSE');
    return;
  }
  conditions.push(`${campusExpression} = ${bind(values, user.campusId)}`);
  if (user.role === 'department_head' && user.departmentId && departmentExpression) {
    const department = bind(values, user.departmentId);
    conditions.push(`(${departmentExpression} IS NULL OR ${departmentExpression} = ${department})`);
  }
}

function addSearch(conditions, values, expressions, search) {
  if (!search) return;
  const term = bind(values, `%${search}%`);
  conditions.push(`(${expressions.map((expression) => `${expression} ILIKE ${term}`).join(' OR ')})`);
}

async function pageRows({ db = pool, select, from, conditions, values, query, sorts }) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM ${from} ${where}`, values);
  const sortColumn = sorts[query.sortBy] || sorts.createdAt;
  const direction = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
  const listValues = [...values, limit, (page - 1) * limit];
  const result = await db.query(
    `SELECT ${select} FROM ${from} ${where}
     ORDER BY ${sortColumn} ${direction} NULLS LAST, ${sorts.createdAt || sortColumn} DESC
     LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
    listValues,
  );
  return { rows: result.rows, pagination: { page, limit, total: countResult.rows[0].total, pages: Math.ceil(countResult.rows[0].total / limit) } };
}

function assertCampusScope(user, campusId, departmentId = null, { write = false, room = false } = {}) {
  if (user.role === 'super_admin') return;
  if (!user.campusId || user.campusId !== campusId) {
    throw new HttpError(404, 'STRUCTURE_NOT_FOUND', 'The requested campus structure was not found');
  }
  if (user.role === 'department_head' && departmentId && departmentId !== user.departmentId) {
    throw new HttpError(404, 'STRUCTURE_NOT_FOUND', 'The requested campus structure was not found');
  }
  if (write && room && user.role === 'resource_manager'
      && user.departmentId && departmentId !== user.departmentId) {
    throw new HttpError(404, 'STRUCTURE_NOT_FOUND', 'The requested campus structure was not found');
  }
}

function mapDatabaseError(error, entity, deleting = false) {
  if (error.code === '23505') {
    throw new HttpError(409, 'DUPLICATE_STRUCTURE', `A ${entity} with the same code or number already exists`);
  }
  if (error.code === '23503') {
    if (deleting) throw new HttpError(409, `${entity.toUpperCase()}_IN_USE`, `${entity} cannot be deleted while other records reference it`);
    throw new HttpError(400, 'INVALID_RELATIONSHIP', 'A referenced campus structure or department does not exist');
  }
  if (error.code === '23514' || error.code === '22003') {
    throw new HttpError(400, 'INVALID_STRUCTURE_VALUE', 'One or more values are outside the allowed range');
  }
  throw error;
}

async function transaction(work, entity, deleting = false) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    mapDatabaseError(error, entity, deleting);
  } finally {
    client.release();
  }
}

async function findCampus(id, db = pool) {
  const result = await db.query(`SELECT ${campusColumns} FROM campuses c WHERE c.id = $1`, [id]);
  return result.rows[0] || null;
}

async function findBuilding(id, db = pool) {
  const result = await db.query(
    `SELECT ${buildingColumns} FROM buildings b
     JOIN campuses c ON c.id = b.campus_id
     LEFT JOIN departments d ON d.id = b.department_id
     WHERE b.id = $1`,
    [id],
  );
  return result.rows[0] || null;
}

async function findFloor(id, db = pool) {
  const result = await db.query(
    `SELECT ${floorColumns} FROM floors f
     JOIN buildings b ON b.id = f.building_id WHERE f.id = $1`,
    [id],
  );
  return result.rows[0] || null;
}

async function findRoom(id, db = pool) {
  const result = await db.query(
    `SELECT ${roomColumns} FROM rooms r
     JOIN floors f ON f.id = r.floor_id
     JOIN buildings b ON b.id = f.building_id
     JOIN campuses c ON c.id = b.campus_id
     LEFT JOIN departments d ON d.id = r.department_id
     WHERE r.id = $1`,
    [id],
  );
  return result.rows[0] || null;
}

async function ensureDepartmentCampus(departmentId, campusId, db) {
  if (!departmentId) return;
  const result = await db.query(
    'SELECT campus_id AS "campusId", is_active AS "isActive" FROM departments WHERE id = $1',
    [departmentId],
  );
  if (!result.rowCount || !result.rows[0].isActive
      || (result.rows[0].campusId && result.rows[0].campusId !== campusId)) {
    throw new HttpError(400, 'INVALID_DEPARTMENT', 'Choose an active department belonging to this campus');
  }
}

async function ensureWritableBuilding(client, id, user) {
  const building = await findBuilding(id, client);
  if (!building) throw new HttpError(404, 'BUILDING_NOT_FOUND', 'Building not found');
  assertCampusScope(user, building.campusId, building.departmentId, { write: true });
  if (building.status !== 'ACTIVE') throw new HttpError(409, 'BUILDING_INACTIVE', 'Floors cannot be added to an inactive building');
  return building;
}

async function ensureWritableFloor(client, id, user) {
  const floor = await findFloor(id, client);
  if (!floor) throw new HttpError(404, 'FLOOR_NOT_FOUND', 'Floor not found');
  assertCampusScope(user, floor.campusId, floor.buildingDepartmentId, { write: true });
  if (floor.status !== 'ACTIVE') throw new HttpError(409, 'FLOOR_INACTIVE', 'Rooms cannot be added to an inactive floor');
  const building = await client.query('SELECT status FROM buildings WHERE id = $1', [floor.buildingId]);
  if (building.rows[0].status !== 'ACTIVE') throw new HttpError(409, 'BUILDING_INACTIVE', 'Rooms cannot be added to an inactive building');
  return floor;
}

async function listCampuses(user, query) {
  const values = [];
  const conditions = [];
  addScope(conditions, values, user, 'c.id');
  addSearch(conditions, values, ['c.name', 'c.campus_code', 'c.city'], query.search);
  if (query.status) conditions.push(`c.status = ${bind(values, query.status)}`);
  return pageRows({
    select: campusColumns,
    from: 'campuses c',
    conditions,
    values,
    query,
    sorts: sortFields.campuses,
  });
}

async function getCampus(id, user) {
  const campus = await findCampus(id);
  if (!campus) throw new HttpError(404, 'CAMPUS_NOT_FOUND', 'Campus not found');
  assertCampusScope(user, campus.id);
  return campus;
}

async function createCampus(fields, user) {
  if (user.role !== 'super_admin') throw new HttpError(403, 'FORBIDDEN', 'Only a Super Admin can create a campus');
  return transaction(async (client) => {
    const result = await client.query(
      `INSERT INTO campuses (name, campus_code, description, address, city, region, country, latitude, longitude, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [fields.name.trim(), fields.campusCode.trim(), fields.description || null, fields.address || null,
        fields.city || null, fields.region || null, fields.country || null, fields.latitude ?? null,
        fields.longitude ?? null, fields.status || 'ACTIVE'],
    );
    await writeAudit(client, { actorId: user.id, action: 'campus.created', entityType: 'campus', entityId: result.rows[0].id });
    return findCampus(result.rows[0].id, client);
  }, 'campus');
}

async function updateCampus(id, fields, user, statusOnly = false) {
  return transaction(async (client) => {
    const current = await findCampus(id, client);
    if (!current) throw new HttpError(404, 'CAMPUS_NOT_FOUND', 'Campus not found');
    assertCampusScope(user, id);
    const map = { name: 'name', campusCode: 'campus_code', description: 'description', address: 'address',
      city: 'city', region: 'region', country: 'country', latitude: 'latitude', longitude: 'longitude', status: 'status' };
    const entries = Object.entries(fields).filter(([key]) => map[key] && (!statusOnly || key === 'status'));
    if (!entries.length) return current;
    const values = [];
    const assignments = entries.map(([key, value]) => `${map[key]} = ${bind(values, value === '' ? null : value)}`);
    assignments.push('updated_at = NOW()');
    values.push(id);
    await client.query(`UPDATE campuses SET ${assignments.join(', ')} WHERE id = $${values.length}`, values);
    await writeAudit(client, {
      actorId: user.id, action: statusOnly ? 'campus.status_changed' : 'campus.updated',
      entityType: 'campus', entityId: id, metadata: { changedFields: entries.map(([key]) => key) },
    });
    return findCampus(id, client);
  }, 'campus');
}

async function deleteCampus(id, user) {
  if (user.role !== 'super_admin') throw new HttpError(403, 'FORBIDDEN', 'Only a Super Admin can delete a campus');
  return transaction(async (client) => {
    const current = await findCampus(id, client);
    if (!current) throw new HttpError(404, 'CAMPUS_NOT_FOUND', 'Campus not found');
    const usage = await client.query(
      `SELECT
         EXISTS (SELECT 1 FROM buildings WHERE campus_id = $1)
         OR EXISTS (SELECT 1 FROM departments WHERE campus_id = $1)
         OR EXISTS (SELECT 1 FROM users WHERE campus_id = $1) AS in_use`,
      [id],
    );
    if (usage.rows[0].in_use) throw new HttpError(409, 'CAMPUS_IN_USE', 'Campus cannot be deleted while it has users, departments, or buildings');
    await client.query('DELETE FROM campuses WHERE id = $1', [id]);
    await writeAudit(client, { actorId: user.id, action: 'campus.deleted', entityType: 'campus', entityId: id });
    return current;
  }, 'campus', true);
}

async function listBuildings(user, query) {
  const values = [];
  const conditions = [];
  addScope(conditions, values, user, 'b.campus_id', 'b.department_id');
  addSearch(conditions, values, ['b.building_name', 'b.building_code', 'c.name'], query.search);
  if (query.campusId) conditions.push(`b.campus_id = ${bind(values, query.campusId)}`);
  if (query.departmentId) conditions.push(`b.department_id = ${bind(values, query.departmentId)}`);
  if (query.status) conditions.push(`b.status = ${bind(values, query.status)}`);
  if (query.buildingType) conditions.push(`b.building_type = ${bind(values, query.buildingType)}`);
  return pageRows({
    select: buildingColumns,
    from: 'buildings b JOIN campuses c ON c.id = b.campus_id LEFT JOIN departments d ON d.id = b.department_id',
    conditions, values, query, sorts: sortFields.buildings,
  });
}

async function getBuilding(id, user, db = pool) {
  const building = await findBuilding(id, db);
  if (!building) throw new HttpError(404, 'BUILDING_NOT_FOUND', 'Building not found');
  assertCampusScope(user, building.campusId, building.departmentId);
  return building;
}

async function createBuilding(fields, user) {
  return transaction(async (client) => {
    const campus = await findCampus(fields.campusId, client);
    if (!campus) throw new HttpError(400, 'INVALID_CAMPUS', 'Choose an existing campus');
    assertCampusScope(user, campus.id, fields.departmentId, { write: true });
    if (campus.status !== 'ACTIVE') throw new HttpError(409, 'CAMPUS_INACTIVE', 'Buildings cannot be added to an inactive campus');
    await ensureDepartmentCampus(fields.departmentId, campus.id, client);
    const result = await client.query(
      `INSERT INTO buildings
        (campus_id, department_id, building_name, building_code, description, building_type,
         address, latitude, longitude, total_floors, image_url, image_alt, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
      [campus.id, fields.departmentId || null, fields.buildingName.trim(), fields.buildingCode.trim(),
        fields.description || null, fields.buildingType || 'other', fields.address || null,
        fields.latitude ?? null, fields.longitude ?? null, fields.totalFloors || 1,
        fields.imageUrl || null, fields.imageAlt || null, fields.status || 'ACTIVE'],
    );
    await writeAudit(client, { actorId: user.id, action: 'building.created', entityType: 'building', entityId: result.rows[0].id });
    return findBuilding(result.rows[0].id, client);
  }, 'building');
}

async function updateBuilding(id, fields, user, statusOnly = false) {
  return transaction(async (client) => {
    const current = await getBuilding(id, user, client);
    const map = { campusId: 'campus_id', departmentId: 'department_id', buildingName: 'building_name',
      buildingCode: 'building_code', description: 'description', buildingType: 'building_type', address: 'address',
      latitude: 'latitude', longitude: 'longitude', totalFloors: 'total_floors',
      imageUrl: 'image_url', imageAlt: 'image_alt', status: 'status' };
    const entries = Object.entries(fields).filter(([key]) => map[key] && (!statusOnly || key === 'status'));
    if (!entries.length) return current;
    const nextCampusId = fields.campusId || current.campusId;
    assertCampusScope(user, nextCampusId, fields.departmentId || current.departmentId, { write: true });
    if (fields.campusId) {
      const campus = await findCampus(nextCampusId, client);
      if (!campus) throw new HttpError(400, 'INVALID_CAMPUS', 'Choose an existing campus');
      if (campus.status !== 'ACTIVE') throw new HttpError(409, 'CAMPUS_INACTIVE', 'Buildings cannot be moved to an inactive campus');
    }
    await ensureDepartmentCampus(
      fields.departmentId === undefined ? current.departmentId : fields.departmentId,
      nextCampusId,
      client,
    );
    const values = [];
    const assignments = entries.map(([key, value]) => `${map[key]} = ${bind(values, value === '' ? null : value)}`);
    assignments.push('updated_at = NOW()');
    values.push(id);
    await client.query(`UPDATE buildings SET ${assignments.join(', ')} WHERE id = $${values.length}`, values);
    await writeAudit(client, {
      actorId: user.id, action: statusOnly ? 'building.status_changed' : 'building.updated',
      entityType: 'building', entityId: id, metadata: { changedFields: entries.map(([key]) => key) },
    });
    return findBuilding(id, client);
  }, 'building');
}

async function deleteBuilding(id, user) {
  return transaction(async (client) => {
    const current = await getBuilding(id, user, client);
    const floors = await client.query('SELECT 1 FROM floors WHERE building_id = $1 LIMIT 1', [id]);
    if (floors.rowCount) throw new HttpError(409, 'BUILDING_IN_USE', 'Delete or move its floors before deleting this building');
    await client.query('DELETE FROM buildings WHERE id = $1', [id]);
    await writeAudit(client, { actorId: user.id, action: 'building.deleted', entityType: 'building', entityId: id });
    return current;
  }, 'building', true);
}

async function listFloors(buildingId, user, query) {
  const building = await getBuilding(buildingId, user);
  const values = [buildingId];
  const conditions = ['f.building_id = $1'];
  if (query.status) conditions.push(`f.status = ${bind(values, query.status)}`);
  if (query.search) {
    const term = bind(values, `%${query.search}%`);
    conditions.push(`(f.floor_name ILIKE ${term} OR f.floor_number::text ILIKE ${term})`);
  }
  return pageRows({
    select: floorColumns,
    from: 'floors f JOIN buildings b ON b.id = f.building_id',
    conditions, values, query, sorts: sortFields.floors,
  });
}

async function getFloor(id, user, db = pool) {
  const floor = await findFloor(id, db);
  if (!floor) throw new HttpError(404, 'FLOOR_NOT_FOUND', 'Floor not found');
  assertCampusScope(user, floor.campusId, floor.buildingDepartmentId);
  return floor;
}

async function createFloor(buildingId, fields, user) {
  return transaction(async (client) => {
    await ensureWritableBuilding(client, buildingId, user);
    const result = await client.query(
      `INSERT INTO floors (building_id, floor_number, floor_name, description, status)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [buildingId, fields.floorNumber, fields.floorName || null, fields.description || null, fields.status || 'ACTIVE'],
    );
    await writeAudit(client, { actorId: user.id, action: 'floor.created', entityType: 'floor', entityId: result.rows[0].id });
    return findFloor(result.rows[0].id, client);
  }, 'floor');
}

async function updateFloor(id, fields, user) {
  return transaction(async (client) => {
    const current = await getFloor(id, user, client);
    const map = { floorNumber: 'floor_number', floorName: 'floor_name', description: 'description', status: 'status' };
    const entries = Object.entries(fields).filter(([key]) => map[key]);
    if (!entries.length) return current;
    const values = [];
    const assignments = entries.map(([key, value]) => `${map[key]} = ${bind(values, value === '' ? null : value)}`);
    assignments.push('updated_at = NOW()');
    values.push(id);
    await client.query(`UPDATE floors SET ${assignments.join(', ')} WHERE id = $${values.length}`, values);
    await writeAudit(client, { actorId: user.id, action: 'floor.updated', entityType: 'floor', entityId: id, metadata: { changedFields: entries.map(([key]) => key) } });
    return findFloor(id, client);
  }, 'floor');
}

async function deleteFloor(id, user) {
  return transaction(async (client) => {
    const current = await getFloor(id, user, client);
    const rooms = await client.query('SELECT 1 FROM rooms WHERE floor_id = $1 LIMIT 1', [id]);
    if (rooms.rowCount) throw new HttpError(409, 'FLOOR_IN_USE', 'Delete or move its rooms before deleting this floor');
    await client.query('DELETE FROM floors WHERE id = $1', [id]);
    await writeAudit(client, { actorId: user.id, action: 'floor.deleted', entityType: 'floor', entityId: id });
    return current;
  }, 'floor', true);
}

async function listRooms(user, query) {
  const values = [];
  const conditions = [];
  addScope(conditions, values, user, 'b.campus_id', 'r.department_id');
  addSearch(conditions, values, ['r.room_number', 'r.room_name', 'b.building_name', 'c.name'], query.search);
  if (query.campusId) conditions.push(`b.campus_id = ${bind(values, query.campusId)}`);
  if (query.buildingId) conditions.push(`b.id = ${bind(values, query.buildingId)}`);
  if (query.floorId) conditions.push(`f.id = ${bind(values, query.floorId)}`);
  if (query.departmentId) conditions.push(`r.department_id = ${bind(values, query.departmentId)}`);
  if (query.roomType) conditions.push(`r.room_type = ${bind(values, query.roomType)}`);
  if (query.status) conditions.push(`r.status = ${bind(values, query.status)}`);
  if (query.availabilityStatus) conditions.push(`r.availability_status = ${bind(values, query.availabilityStatus)}`);
  return pageRows({
    select: roomColumns,
    from: 'rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id JOIN campuses c ON c.id = b.campus_id LEFT JOIN departments d ON d.id = r.department_id',
    conditions, values, query, sorts: sortFields.rooms,
  });
}

async function getRoom(id, user, db = pool) {
  const room = await findRoom(id, db);
  if (!room) throw new HttpError(404, 'ROOM_NOT_FOUND', 'Room not found');
  assertCampusScope(user, room.campusId, room.departmentId);
  return room;
}

async function createRoom(floorId, fields, user) {
  return transaction(async (client) => {
    const floor = await ensureWritableFloor(client, floorId, user);
    await ensureDepartmentCampus(fields.departmentId, floor.campusId, client);
    assertCampusScope(user, floor.campusId, fields.departmentId, { write: true, room: true });
    const result = await client.query(
      `INSERT INTO rooms
        (floor_id, department_id, room_number, room_name, room_type, capacity, area,
         description, availability_status, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [floorId, fields.departmentId || null, fields.roomNumber.trim(), fields.roomName || null,
        fields.roomType || 'other', fields.capacity ?? null, fields.area ?? null, fields.description || null,
        fields.availabilityStatus || 'AVAILABLE', fields.status || 'ACTIVE'],
    );
    await writeAudit(client, { actorId: user.id, action: 'room.created', entityType: 'room', entityId: result.rows[0].id });
    return findRoom(result.rows[0].id, client);
  }, 'room');
}

async function updateRoom(id, fields, user, statusOnly = false) {
  return transaction(async (client) => {
    const current = await getRoom(id, user, client);
    assertCampusScope(user, current.campusId, current.departmentId, { write: true, room: true });
    const map = { floorId: 'floor_id', departmentId: 'department_id', roomNumber: 'room_number',
      roomName: 'room_name', roomType: 'room_type', capacity: 'capacity', area: 'area',
      description: 'description', availabilityStatus: 'availability_status', status: 'status' };
    const entries = Object.entries(fields).filter(([key]) => map[key] && (!statusOnly || key === 'status'));
    if (!entries.length) return current;
    const targetFloorId = fields.floorId || current.floorId;
    const targetFloor = await findFloor(targetFloorId, client);
    if (!targetFloor) throw new HttpError(400, 'INVALID_FLOOR', 'Choose an existing floor');
    const targetDepartmentId = fields.departmentId === undefined ? current.departmentId : fields.departmentId;
    assertCampusScope(user, targetFloor.campusId, targetDepartmentId, { write: true, room: true });
    await ensureDepartmentCampus(targetDepartmentId, targetFloor.campusId, client);
    if (fields.floorId) await ensureWritableFloor(client, fields.floorId, user);
    const values = [];
    const assignments = entries.map(([key, value]) => `${map[key]} = ${bind(values, value === '' ? null : value)}`);
    assignments.push('updated_at = NOW()');
    values.push(id);
    await client.query(`UPDATE rooms SET ${assignments.join(', ')} WHERE id = $${values.length}`, values);
    await writeAudit(client, {
      actorId: user.id, action: statusOnly ? 'room.status_changed' : 'room.updated',
      entityType: 'room', entityId: id, metadata: { changedFields: entries.map(([key]) => key) },
    });
    return findRoom(id, client);
  }, 'room');
}

async function deleteRoom(id, user) {
  return transaction(async (client) => {
    const current = await getRoom(id, user, client);
    assertCampusScope(user, current.campusId, current.departmentId, { write: true, room: true });
    await client.query('DELETE FROM rooms WHERE id = $1', [id]);
    await writeAudit(client, { actorId: user.id, action: 'room.deleted', entityType: 'room', entityId: id });
    return current;
  }, 'room', true);
}

async function getCampusStructure(id, user) {
  const campus = await getCampus(id, user);
  const buildingConditions = ['b.campus_id = $1'];
  const buildingValues = [id];
  if (user.role === 'department_head' && user.departmentId) {
    buildingConditions.push('(b.department_id IS NULL OR b.department_id = $2)');
    buildingValues.push(user.departmentId);
  }
  const buildingResult = await pool.query(
    `SELECT ${buildingColumns} FROM buildings b
     JOIN campuses c ON c.id = b.campus_id LEFT JOIN departments d ON d.id = b.department_id
     WHERE ${buildingConditions.join(' AND ')} ORDER BY b.building_name`,
    buildingValues,
  );
  const buildings = buildingResult.rows.map((building) => ({ ...building, floors: [] }));
  if (user.role === 'security_officer' || buildings.length === 0) return { ...campus, buildings };
  const buildingIds = buildings.map(({ id: buildingId }) => buildingId);
  const floorResult = await pool.query(
    `SELECT ${floorColumns} FROM floors f JOIN buildings b ON b.id = f.building_id
     WHERE f.building_id = ANY($1::uuid[]) ORDER BY b.building_name, f.floor_number`,
    [buildingIds],
  );
  const floors = floorResult.rows.map((floor) => ({ ...floor, rooms: [] }));
  const roomsQuery = await pool.query(
    `SELECT ${roomColumns} FROM rooms r
     JOIN floors f ON f.id = r.floor_id
     JOIN buildings b ON b.id = f.building_id
     JOIN campuses c ON c.id = b.campus_id
     LEFT JOIN departments d ON d.id = r.department_id
     WHERE f.building_id = ANY($1::uuid[])
       AND ($2::uuid IS NULL OR r.department_id IS NULL OR r.department_id = $2)
     ORDER BY b.building_name, f.floor_number, r.room_number`,
    [buildingIds, user.role === 'department_head' ? user.departmentId : null],
  );
  const floorsByBuilding = new Map();
  floors.forEach((floor) => {
    const building = buildings.find((item) => item.id === floor.buildingId);
    if (building) building.floors.push(floor);
    floorsByBuilding.set(floor.id, floor);
  });
  roomsQuery.rows.forEach((room) => floorsByBuilding.get(room.floorId)?.rooms.push(room));
  return { ...campus, buildings };
}

async function getBuildingStructure(id, user) {
  const building = await getBuilding(id, user);
  const floorResult = await pool.query(
    `SELECT ${floorColumns} FROM floors f JOIN buildings b ON b.id = f.building_id
     WHERE f.building_id = $1 ORDER BY f.floor_number`,
    [id],
  );
  const floors = floorResult.rows.map((floor) => ({ ...floor, rooms: [] }));
  if (user.role === 'security_officer') return { ...building, floors: [] };
  const floorIds = floors.map(({ id: floorId }) => floorId);
  if (floorIds.length) {
    const rooms = await pool.query(
      `SELECT ${roomColumns} FROM rooms r
       JOIN floors f ON f.id = r.floor_id
       JOIN buildings b ON b.id = f.building_id
       JOIN campuses c ON c.id = b.campus_id
       LEFT JOIN departments d ON d.id = r.department_id
       WHERE f.id = ANY($1::uuid[])
         AND ($2::uuid IS NULL OR r.department_id IS NULL OR r.department_id = $2)
       ORDER BY f.floor_number, r.room_number`,
      [floorIds, user.role === 'department_head' ? user.departmentId : null],
    );
    const floorsById = new Map(floors.map((floor) => [floor.id, floor]));
    rooms.rows.forEach((room) => floorsById.get(room.floorId)?.rooms.push(room));
  }
  return { ...building, floors };
}

function emptyOverview() {
  return {
    totalCampuses: 0, totalDepartments: 0, totalBuildings: 0, totalFloors: 0,
    totalRooms: 0, totalClassrooms: 0, totalLaboratories: 0,
    activeBuildings: 0, inactiveBuildings: 0, totalRoomCapacity: 0,
    buildingsByCampus: [], roomsByType: [], roomsByDepartment: [], capacityDistribution: [],
  };
}

async function getCampusOverview(user) {
  if (user.role !== 'super_admin' && !user.campusId) return emptyOverview();
  const campusValues = user.role === 'super_admin' ? [] : [user.campusId];
  const campusFilter = user.role === 'super_admin' ? '' : ' AND c.id = $1';
  const buildingFilter = user.role === 'super_admin' ? '' : ' AND b.campus_id = $1';
  const departmentFilter = user.role === 'super_admin' ? ''
    : user.role === 'department_head' && user.departmentId ? ' AND d.id = $2' : ' AND d.campus_id = $1';
  const roomDepartmentFilter = user.role === 'department_head' && user.departmentId
    ? ' AND (r.department_id IS NULL OR r.department_id = $2)' : '';
  const roomValues = user.role === 'department_head' && user.departmentId
    ? [...campusValues, user.departmentId] : campusValues;
  const departmentValues = user.role === 'department_head' && user.departmentId
    ? [...campusValues, user.departmentId] : campusValues;
  const [campuses, departments, buildings, floors, rooms, classroom, laboratories,
    activeBuildings, inactiveBuildings, capacity, buildingsByCampus, roomsByType,
    roomsByDepartment, capacityDistribution] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS count FROM campuses c WHERE TRUE${campusFilter}`, campusValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM departments d WHERE TRUE${departmentFilter}`, departmentValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM buildings b WHERE TRUE${buildingFilter}`, campusValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM floors f JOIN buildings b ON b.id = f.building_id WHERE TRUE${buildingFilter}`, campusValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id WHERE TRUE${buildingFilter}${roomDepartmentFilter}`, roomValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id WHERE r.room_type = 'classroom'${buildingFilter}${roomDepartmentFilter}`, roomValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id WHERE r.room_type = 'laboratory'${buildingFilter}${roomDepartmentFilter}`, roomValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM buildings b WHERE b.status = 'ACTIVE'${buildingFilter}`, campusValues),
    pool.query(`SELECT COUNT(*)::int AS count FROM buildings b WHERE b.status = 'INACTIVE'${buildingFilter}`, campusValues),
    pool.query(`SELECT COALESCE(SUM(r.capacity), 0)::int AS total FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id WHERE TRUE${buildingFilter}${roomDepartmentFilter}`, roomValues),
    pool.query(`SELECT c.name AS name, COUNT(b.id)::int AS count FROM campuses c LEFT JOIN buildings b ON b.campus_id = c.id WHERE TRUE${campusFilter} GROUP BY c.id ORDER BY c.name`, campusValues),
    pool.query(`SELECT r.room_type AS name, COUNT(*)::int AS count FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id WHERE TRUE${buildingFilter}${roomDepartmentFilter} GROUP BY r.room_type ORDER BY count DESC`, roomValues),
    pool.query(`SELECT COALESCE(d.name, 'Unassigned') AS name, COUNT(*)::int AS count FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id LEFT JOIN departments d ON d.id = r.department_id WHERE TRUE${buildingFilter}${roomDepartmentFilter} GROUP BY d.name ORDER BY count DESC`, roomValues),
    pool.query(`SELECT CASE WHEN r.capacity <= 10 THEN '1-10' WHEN r.capacity <= 25 THEN '11-25' WHEN r.capacity <= 50 THEN '26-50' WHEN r.capacity <= 100 THEN '51-100' ELSE '100+' END AS name, COUNT(*)::int AS count FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id WHERE r.capacity IS NOT NULL${buildingFilter}${roomDepartmentFilter} GROUP BY 1 ORDER BY MIN(r.capacity)`, roomValues),
  ]);
  const count = (result) => result.rows[0].count;
  return {
    totalCampuses: count(campuses), totalDepartments: count(departments), totalBuildings: count(buildings),
    totalFloors: count(floors), totalRooms: count(rooms), totalClassrooms: count(classroom),
    totalLaboratories: count(laboratories), activeBuildings: count(activeBuildings),
    inactiveBuildings: count(inactiveBuildings), totalRoomCapacity: capacity.rows[0].total,
    buildingsByCampus: buildingsByCampus.rows, roomsByType: roomsByType.rows,
    roomsByDepartment: roomsByDepartment.rows, capacityDistribution: capacityDistribution.rows,
  };
}

module.exports = {
  listCampuses, getCampus, createCampus, updateCampus, deleteCampus,
  listBuildings, getBuilding, createBuilding, updateBuilding, deleteBuilding,
  listFloors, getFloor, createFloor, updateFloor, deleteFloor,
  listRooms, getRoom, createRoom, updateRoom, deleteRoom,
  getCampusStructure, getBuildingStructure, getCampusOverview, assertCampusScope,
  bind, pageRows, mapDatabaseError,
};
