const hasTestDatabase = Boolean(process.env.CRMS_TEST_DATABASE_URL);
const integration = hasTestDatabase ? describe : describe.skip;

integration('authentication and approval API (requires an isolated CRMS_TEST_DATABASE_URL)', () => {
  let app;
  let pool;
  let approvalService;
  let hashToken;
  let admin;
  let email;
  let campusId;
  let departmentId;
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const password = 'CampusPassword123!';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = process.env.CRMS_TEST_DATABASE_URL;
    app = require('../src/app');
    pool = require('../src/config/database');
    approvalService = require('../src/modules/approvals/approval.service');
    ({ hashToken } = require('../src/utils/generateToken'));
    await require('../src/scripts/migrate').runMigrations();
    await require('../src/scripts/seedDatabase').seedDatabase();

    const role = await pool.query("SELECT id FROM roles WHERE code = 'super_admin'");
    const bcrypt = require('bcryptjs');
    const adminHash = await bcrypt.hash('AdminPassword123!', 12);
    const adminResult = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role_id, account_status)
       VALUES ($1, $2, $3, $4, 'APPROVED')
       RETURNING id`,
      ['CRMS Integration Admin', `admin-${suffix}@example.test`, adminHash, role.rows[0].id],
    );
    admin = { id: adminResult.rows[0].id, role: 'super_admin' };
    const campus = await pool.query("SELECT id FROM campuses WHERE campus_code='INU' LIMIT 1");
    campusId = campus.rows[0]?.id || null;
    if (campusId) {
      const department = await pool.query('SELECT id FROM departments WHERE campus_id=$1 ORDER BY name LIMIT 1', [campusId]);
      departmentId = department.rows[0]?.id || null;
    }
    email = `student-${suffix}@example.test`;
  });

  afterAll(async () => {
    if (pool) {
      await pool.query('DELETE FROM users WHERE email LIKE $1', [`%${suffix}@example.test`]);
      await pool.end();
    }
  });

  test('rejects public restricted role registration', async () => {
    const restricted = await require('supertest')(app).post('/api/v1/auth/register').send({
      fullName: 'Restricted Role Request',
      email: `restricted-${suffix}@example.test`,
      phone: '+12025550198',
      password,
      confirmPassword: password,
      role: 'super_admin',
      campusId,
      departmentId,
      roleSpecific: { employeeId: `SA-${suffix}` },
    });
    expect(restricted.status).toBe(400);
  });

  test('registers a pending student, prevents duplicates, and rejects pending login', async () => {
    const registration = {
      fullName: 'Campus Test Student',
      email,
      phone: '+12025550199',
      password,
      confirmPassword: password,
      role: 'student',
      campusId,
      departmentId,
      roleSpecific: {
        studentId: `ST-${suffix}`,
        faculty: 'Faculty of Technology',
        program: 'Computer Science',
        studyLevel: 'Bachelor',
        academicYear: 'Year 2',
        semester: 'Semester 1',
      },
    };
    const created = await require('supertest')(app).post('/api/v1/auth/register').send(registration);
    expect(created.status).toBe(201);
    expect(created.body.data.user.accountStatus).toBe('PENDING');
    expect(created.body.data.user.role).toBe('student');

    const duplicate = await require('supertest')(app).post('/api/v1/auth/register').send(registration);
    expect(duplicate.status).toBe(409);

    const pendingLogin = await require('supertest')(app)
      .post('/api/v1/auth/login')
      .send({ email, password });
    expect(pendingLogin.status).toBe(403);
    expect(pendingLogin.body.error.code).toBe('ACCOUNT_PENDING');

    const stored = await pool.query('SELECT password_hash FROM users WHERE email = $1', [email]);
    expect(stored.rows[0].password_hash).not.toBe(password);
    expect(await require('../src/utils/passwordHash').verifyPassword(password, stored.rows[0].password_hash)).toBe(true);

    const pending = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    await expect(approvalService.decide(
      (await pool.query('SELECT id FROM account_approvals WHERE user_id = $1', [pending.rows[0].id])).rows[0].id,
      { id: pending.rows[0].id, role: 'student' },
      'APPROVED',
    )).rejects.toMatchObject({ status: 403, code: 'SELF_APPROVAL_FORBIDDEN' });
  });

  test('approves a user, issues access and rotated refresh tokens, and revokes logout token', async () => {
    const pending = await pool.query(
      "SELECT id FROM account_approvals WHERE user_id = (SELECT id FROM users WHERE email = $1) AND decision = 'PENDING'",
      [email],
    );
    await approvalService.decide(pending.rows[0].id, admin, 'APPROVED');

    const request = require('supertest')(app);
    const login = await request.post('/api/v1/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    expect(login.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    const accessToken = login.body.data.accessToken;
    const oldCookie = login.headers['set-cookie'][0].split(';')[0];

    const current = await request.get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(current.status).toBe(200);
    expect(current.body.data.user.email).toBe(email);

    const notifications = await request.get('/api/v1/notifications').set('Authorization', `Bearer ${accessToken}`);
    expect(notifications.status).toBe(200);
    expect(notifications.body.data.notifications[0].title).toBe('Account approved');
    const notificationId = notifications.body.data.notifications[0].id;
    const read = await request.patch(`/api/v1/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(read.status).toBe(200);
    expect(read.body.data.notification.readAt).toBeTruthy();

    const refreshed = await request.post('/api/v1/auth/refresh').set('Cookie', oldCookie);
    expect(refreshed.status).toBe(200);
    const newCookie = refreshed.headers['set-cookie'][0].split(';')[0];
    expect(newCookie).not.toBe(oldCookie);

    const reused = await request.post('/api/v1/auth/refresh').set('Cookie', oldCookie);
    expect(reused.status).toBe(401);

    const logout = await request.post('/api/v1/auth/logout').set('Cookie', newCookie);
    expect(logout.status).toBe(200);
    const revoked = await request.post('/api/v1/auth/refresh').set('Cookie', newCookie);
    expect(revoked.status).toBe(401);
  });

  test('rejects an account and prevents subsequent login', async () => {
    const rejectedEmail = `rejected-${suffix}@example.test`;
    await require('supertest')(app).post('/api/v1/auth/register').send({
      fullName: 'Rejected Test Student',
      email: rejectedEmail,
      password,
      confirmPassword: password,
      role: 'student',
      campusId,
      departmentId,
      roleSpecific: {
        studentId: `RJ-${suffix}`,
        program: 'Information Systems',
        studyLevel: 'Bachelor',
        academicYear: 'Year 1',
      },
    });
    const pending = await pool.query(
      "SELECT id FROM account_approvals WHERE user_id = (SELECT id FROM users WHERE email = $1) AND decision = 'PENDING'",
      [rejectedEmail],
    );
    await approvalService.decide(pending.rows[0].id, admin, 'REJECTED', 'Test rejection');

    const login = await require('supertest')(app).post('/api/v1/auth/login').send({ email: rejectedEmail, password });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe('ACCOUNT_REJECTED');
  });

  test('expires reset tokens and accepts a valid one without returning the token', async () => {
    const request = require('supertest')(app);
    const emailLogs = jest.spyOn(console, 'info').mockImplementation(() => {});
    try {
      const forgot = await request.post('/api/v1/auth/forgot-password').send({ email });
      expect(forgot.status).toBe(200);
      expect(forgot.text).not.toMatch(/token=/);
      const firstLog = emailLogs.mock.calls.map((call) => call.join(' ')).find((line) => line.includes('reset-password'));
      const expiredToken = new URL(firstLog.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
      await pool.query(
        'UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL \'1 minute\' WHERE token_hash = $1',
        [hashToken(expiredToken)],
      );
      const expired = await request.post('/api/v1/auth/reset-password').send({
        token: expiredToken,
        password: 'NewCampusPassword456!',
        confirmPassword: 'NewCampusPassword456!',
      });
      expect(expired.status).toBe(400);
      expect(expired.body.error.code).toBe('INVALID_RESET_TOKEN');

      emailLogs.mockClear();
      await request.post('/api/v1/auth/forgot-password').send({ email });
      const nextLog = emailLogs.mock.calls.map((call) => call.join(' ')).find((line) => line.includes('reset-password'));
      const validToken = new URL(nextLog.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
      const reset = await request.post('/api/v1/auth/reset-password').send({
        token: validToken,
        password: 'NewCampusPassword456!',
        confirmPassword: 'NewCampusPassword456!',
      });
      expect(reset.status).toBe(200);
      const oldPasswordLogin = await request.post('/api/v1/auth/login').send({ email, password });
      expect(oldPasswordLogin.status).toBe(401);
      const newPasswordLogin = await request.post('/api/v1/auth/login').send({ email, password: 'NewCampusPassword456!' });
      expect(newPasswordLogin.status).toBe(200);
    } finally {
      emailLogs.mockRestore();
    }
  });
});
