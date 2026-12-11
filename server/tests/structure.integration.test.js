const hasTestDatabase = Boolean(process.env.CRMS_TEST_DATABASE_URL);
const integration = hasTestDatabase ? describe : describe.skip;

integration('campus structure API (requires an isolated CRMS_TEST_DATABASE_URL)', () => {
  let app;
  let pool;
  let request;
  let adminToken;
  let scopedAdminToken;
  let campusId;
  let otherCampusId;
  let departmentId;
  let buildingId;
  let floorId;
  let roomId;
  let adminUserId;
  let scopedAdminId;
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const campusCode = `T${suffix.replace(/[^0-9]/g, '').slice(-10)}`;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = process.env.CRMS_TEST_DATABASE_URL;
    app = require('../src/app');
    pool = require('../src/config/database');
    request = require('supertest');
    await require('../src/scripts/migrate').runMigrations();
    await require('../src/scripts/seedDatabase').seedDatabase();

    const roles = await pool.query(
      `SELECT code, id FROM roles WHERE code IN ('super_admin', 'campus_admin')`,
    );
    const roleIds = Object.fromEntries(roles.rows.map((role) => [role.code, role.id]));
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('IntegrationAdminPassword123!', 12);
    const createdAdmin = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role_id, account_status)
       VALUES ($1, $2, $3, $4, 'APPROVED') RETURNING id`,
      ['Structure Integration Admin', `structure-admin-${suffix}@example.test`, hash, roleIds.super_admin],
    );
    adminUserId = createdAdmin.rows[0].id;
    const { generateAccessToken } = require('../src/utils/generateToken');
    adminToken = generateAccessToken({ id: adminUserId, role: 'super_admin' });
  });

  afterAll(async () => {
    if (!pool) return;
    if (campusId || otherCampusId) {
      const campusIds = [campusId, otherCampusId].filter(Boolean);
      await pool.query('DELETE FROM rooms WHERE floor_id IN (SELECT id FROM floors WHERE building_id IN (SELECT id FROM buildings WHERE campus_id = ANY($1::uuid[])))', [campusIds]);
      await pool.query('DELETE FROM floors WHERE building_id IN (SELECT id FROM buildings WHERE campus_id = ANY($1::uuid[]))', [campusIds]);
      await pool.query('DELETE FROM buildings WHERE campus_id = ANY($1::uuid[])', [campusIds]);
      await pool.query('DELETE FROM departments WHERE campus_id = ANY($1::uuid[])', [campusIds]);
      await pool.query('DELETE FROM campuses WHERE id = ANY($1::uuid[])', [campusIds]);
    }
    if (adminUserId || scopedAdminId) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [[adminUserId, scopedAdminId].filter(Boolean)]);
    }
    await pool.end();
  });

  test('creates campus hierarchy, validates duplicates, filters lists, and prevents unsafe deletes', async () => {
    const campusResponse = await request(app)
      .post('/api/v1/campuses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Integration Campus ${suffix}`, campusCode, latitude: 9.03, longitude: 38.74 });
    expect(campusResponse.status).toBe(201);
    campusId = campusResponse.body.data.campus.id;

    const duplicateCampus = await request(app)
      .post('/api/v1/campuses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Duplicate Campus ${suffix}`, campusCode: campusCode.toLowerCase() });
    expect(duplicateCampus.status).toBe(409);

    const departmentResponse = await request(app)
      .post('/api/v1/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Engineering ${suffix}`, code: `ENG${suffix.slice(-8)}`, campusId });
    expect(departmentResponse.status).toBe(201);
    departmentId = departmentResponse.body.data.department.id;

    const buildingResponse = await request(app)
      .post('/api/v1/buildings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        campusId, departmentId, buildingName: `Science Hall ${suffix}`,
        buildingCode: 'SCI', buildingType: 'academic', totalFloors: 4,
      });
    expect(buildingResponse.status).toBe(201);
    buildingId = buildingResponse.body.data.building.id;
    expect(buildingResponse.body.data.building.campusId).toBe(campusId);

    const floorResponse = await request(app)
      .post(`/api/v1/buildings/${buildingId}/floors`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ floorNumber: -1, floorName: 'Basement' });
    expect(floorResponse.status).toBe(201);
    floorId = floorResponse.body.data.floor.id;

    const duplicateFloor = await request(app)
      .post(`/api/v1/buildings/${buildingId}/floors`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ floorNumber: -1 });
    expect(duplicateFloor.status).toBe(409);

    const invalidCapacity = await request(app)
      .post(`/api/v1/floors/${floorId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roomNumber: 'B01', capacity: 0 });
    expect(invalidCapacity.status).toBe(400);

    const invalidFloor = await request(app)
      .post('/api/v1/floors/00000000-0000-4000-8000-000000000001/rooms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roomNumber: 'X01' });
    expect(invalidFloor.status).toBe(404);

    const roomResponse = await request(app)
      .post(`/api/v1/floors/${floorId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roomNumber: 'B01', roomName: 'Physics Lab', roomType: 'laboratory', departmentId, capacity: 24, area: 90 });
    expect(roomResponse.status).toBe(201);
    roomId = roomResponse.body.data.room.id;

    const structure = await request(app)
      .get(`/api/v1/campuses/${campusId}/structure`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(structure.status).toBe(200);
    expect(structure.body.data.campus.buildings[0].floors[0].rooms[0].roomNumber).toBe('B01');

    const filteredRooms = await request(app)
      .get('/api/v1/rooms')
      .query({ campusId, departmentId, roomType: 'laboratory', page: 1, limit: 1 });
    expect(filteredRooms.status).toBe(401);
    const authorizedRooms = await request(app)
      .get('/api/v1/rooms')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ campusId, departmentId, roomType: 'laboratory', page: 1, limit: 1 });
    expect(authorizedRooms.status).toBe(200);
    expect(authorizedRooms.body.data.rooms).toHaveLength(1);
    expect(authorizedRooms.body.data.pagination.total).toBe(1);

    const deleteBuilding = await request(app)
      .delete(`/api/v1/buildings/${buildingId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteBuilding.status).toBe(409);
  });

  test('enforces campus scope for Campus Admin list and detail requests', async () => {
    const otherCampus = await request(app)
      .post('/api/v1/campuses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Other Campus ${suffix}`, campusCode: `O${campusCode.slice(1)}` });
    expect(otherCampus.status).toBe(201);
    otherCampusId = otherCampus.body.data.campus.id;

    const campusAdminRole = await pool.query("SELECT id FROM roles WHERE code = 'campus_admin'");
    const hash = await require('bcryptjs').hash('ScopedAdminPassword123!', 12);
    const scopedAdmin = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role_id, account_status, campus_id)
       VALUES ($1, $2, $3, $4, 'APPROVED', $5) RETURNING id`,
      ['Scoped Campus Admin', `scoped-admin-${suffix}@example.test`, hash, campusAdminRole.rows[0].id, otherCampusId],
    );
    scopedAdminId = scopedAdmin.rows[0].id;
    scopedAdminToken = require('../src/utils/generateToken')
      .generateAccessToken({ id: scopedAdminId, role: 'campus_admin' });

    const campuses = await request(app)
      .get('/api/v1/campuses')
      .set('Authorization', `Bearer ${scopedAdminToken}`);
    expect(campuses.status).toBe(200);
    expect(campuses.body.data.campuses.map((campus) => campus.id)).toEqual([otherCampusId]);

    const forbiddenDetail = await request(app)
      .get(`/api/v1/campuses/${campusId}`)
      .set('Authorization', `Bearer ${scopedAdminToken}`);
    expect(forbiddenDetail.status).toBe(404);

    const forbiddenBuilding = await request(app)
      .get(`/api/v1/buildings/${buildingId}`)
      .set('Authorization', `Bearer ${scopedAdminToken}`);
    expect(forbiddenBuilding.status).toBe(404);
  });

  test('deletes leaf records after dependencies are removed', async () => {
    const deleteRoom = await request(app).delete(`/api/v1/rooms/${roomId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRoom.status).toBe(200);
    const deleteFloor = await request(app).delete(`/api/v1/floors/${floorId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteFloor.status).toBe(200);
    const deleteBuilding = await request(app).delete(`/api/v1/buildings/${buildingId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteBuilding.status).toBe(200);
    await pool.query('DELETE FROM departments WHERE id = $1', [departmentId]);
    await pool.query('DELETE FROM campuses WHERE id = $1', [campusId]);
    campusId = null;
    buildingId = null;
    floorId = null;
    roomId = null;
    departmentId = null;
  });
});
