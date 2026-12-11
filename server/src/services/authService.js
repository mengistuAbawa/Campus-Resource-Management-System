const pool = require('../config/database');
const config = require('../config/environment');
const HttpError = require('../utils/httpError');
const { generateAccessToken, generateOpaqueToken, hashToken } = require('../utils/generateToken');
const { isStrongPassword } = require('../utils/passwordPolicy');
const { hashPassword, verifyPassword } = require('../utils/passwordHash');
const { writeAudit } = require('./auditService');
const { sendPasswordResetEmail } = require('./emailService');

const publicUserQuery = `
  SELECT u.id, u.full_name AS "fullName", u.email, u.phone,
         COALESCE(u.department_id, led.id) AS "departmentId",
         COALESCE(d.name, led.name) AS department,
         COALESCE(u.campus_id, d.campus_id, led.campus_id) AS "campusId",
         u.account_status AS "accountStatus", u.profile,
         sp.student_id AS "studentId", sp.program, sp.study_level AS "studyLevel",
         ep.employee_id AS "employeeId", ep.technical_specialization AS "technicalSpecialization",
         r.code AS role, r.name AS "roleName"
  FROM users u
  JOIN roles r ON r.id = u.role_id
  LEFT JOIN departments d ON d.id = u.department_id
  LEFT JOIN student_profiles sp ON sp.user_id=u.id
  LEFT JOIN employee_profiles ep ON ep.user_id=u.id
  LEFT JOIN LATERAL (
    SELECT id, campus_id, name FROM departments
    WHERE department_head_id = u.id LIMIT 1
  ) led ON true`;
const loginUserQuery = publicUserQuery.replace(
  'u.id,',
  'u.id, u.password_hash AS "passwordHash",',
);

const dummyHashPromise = hashPassword(generateOpaqueToken());

function getRefreshExpiration() {
  return new Date(Date.now() + config.refreshTokenDays * 24 * 60 * 60 * 1000);
}

async function issueSession(db, user) {
  const refreshToken = generateOpaqueToken();
  await db.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [user.id, hashToken(refreshToken), getRefreshExpiration()],
  );
  return { user, accessToken: generateAccessToken(user), refreshToken };
}

async function getRegistrationOptions() {
  const [roles, campuses] = await Promise.all([
    pool.query(`SELECT code, name, description FROM roles WHERE code IN ('student','lecturer','maintenance_technician','security_officer') ORDER BY name`),
    pool.query(`SELECT id, name, campus_code AS "campusCode", city, country FROM campuses WHERE status='ACTIVE' ORDER BY name`),
  ]);
  return { roles: roles.rows, campuses: campuses.rows };
}

async function register({ fullName, email, phone, password, campusId, departmentId, role = 'student', roleSpecific = {} }) {
  if (!isStrongPassword(password)) {
    throw new HttpError(400, 'WEAK_PASSWORD', 'Password must be 12-128 characters and include upper- and lowercase letters, a number, and a symbol');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const allowedRoles = new Set(['lecturer', 'student', 'maintenance_technician', 'security_officer']);
    if (!allowedRoles.has(role)) {
      throw new HttpError(400, 'INVALID_ROLE', 'Select a valid account type');
    }
    const roleResult = await client.query('SELECT id FROM roles WHERE code=$1', [role]);
    if (!roleResult.rowCount) throw new Error(`The ${role} role is missing; run database seeds first`);
    let selectedCampusId = campusId || null;
    if (selectedCampusId) {
      const campus = await client.query(`SELECT id FROM campuses WHERE id=$1 AND status='ACTIVE'`, [selectedCampusId]);
      if (!campus.rowCount) throw new HttpError(400, 'INVALID_CAMPUS', 'The selected campus is not active');
    }
    if (departmentId) {
      const department = await client.query(
        'SELECT campus_id AS "campusId" FROM departments WHERE id = $1 AND is_active = true',
        [departmentId],
      );
      if (!department.rowCount) throw new HttpError(400, 'INVALID_DEPARTMENT', 'The selected department is not active');
      if (selectedCampusId && department.rows[0].campusId !== selectedCampusId) {
        throw new HttpError(400, 'INVALID_CAMPUS_DEPARTMENT', 'The selected department does not belong to the campus');
      }
      selectedCampusId = department.rows[0].campusId;
    }
    if (!selectedCampusId) {
      throw new HttpError(400, 'CAMPUS_REQUIRED', 'Select a campus');
    }
    if (role !== 'security_officer' && !departmentId) {
      throw new HttpError(400, 'DEPARTMENT_REQUIRED', 'Select a department for this account');
    }

    if (role === 'student') {
      if (!roleSpecific.studentId) throw new HttpError(400, 'STUDENT_ID_REQUIRED', 'Student ID is required');
      if (!roleSpecific.program || !roleSpecific.studyLevel || !roleSpecific.academicYear) {
        throw new HttpError(400, 'STUDENT_INFORMATION_REQUIRED', 'Program, study level, and academic year are required');
      }
    } else {
      if (!roleSpecific.employeeId) throw new HttpError(400, 'EMPLOYEE_ID_REQUIRED', 'Employee ID is required');
      if (role === 'lecturer' && (!roleSpecific.academicPosition || !roleSpecific.specialization || !roleSpecific.qualification)) {
        throw new HttpError(400, 'LECTURER_INFORMATION_REQUIRED', 'Academic position, specialization, and qualification are required');
      }
      if (role === 'maintenance_technician' && (!roleSpecific.technicalSpecialization || !roleSpecific.qualification)) {
        throw new HttpError(400, 'TECHNICIAN_INFORMATION_REQUIRED', 'Technical specialization and qualification are required');
      }
      if (role === 'security_officer' && !roleSpecific.securityUnit) {
        throw new HttpError(400, 'SECURITY_UNIT_REQUIRED', 'Assigned security unit is required');
      }
    }
    const passwordHash = await hashPassword(password);
    const userResult = await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, department_id, campus_id, role_id, account_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING')
       RETURNING id`,
      [fullName, email, phone || null, passwordHash, departmentId || null, selectedCampusId, roleResult.rows[0].id],
    );
    const userId = userResult.rows[0].id;
    await client.query(
      "INSERT INTO account_approvals (user_id, decision) VALUES ($1, 'PENDING')",
      [userId],
    );
    if (role === 'student') {
      await client.query(
        `INSERT INTO student_profiles
         (user_id, student_id, campus_id, department_id, faculty, program, study_level, academic_year, semester)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [userId, roleSpecific.studentId.trim(), selectedCampusId, departmentId || null,
          roleSpecific.faculty || null, roleSpecific.program.trim(), roleSpecific.studyLevel,
          roleSpecific.academicYear, roleSpecific.semester || null],
      );
    } else {
      await client.query(
        `INSERT INTO employee_profiles
         (user_id, employee_id, campus_id, department_id, academic_position, specialization,
          qualification, office_number, technical_specialization, years_of_experience,
          security_unit, shift_preference, supervisor)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [userId, roleSpecific.employeeId.trim(), selectedCampusId, departmentId || null,
          roleSpecific.academicPosition || null, roleSpecific.specialization || null,
          roleSpecific.qualification || null, roleSpecific.officeNumber || null,
          roleSpecific.technicalSpecialization || null,
          roleSpecific.yearsOfExperience === '' || roleSpecific.yearsOfExperience === undefined
            ? null : Number(roleSpecific.yearsOfExperience),
          roleSpecific.securityUnit || null, roleSpecific.shiftPreference || null,
          roleSpecific.supervisor || null],
      );
    }
    const administratorIds = await client.query(
      `SELECT u.id
       FROM users u JOIN roles r ON r.id=u.role_id
       WHERE r.code='super_admin'
          OR (r.code='campus_admin' AND ($1::uuid IS NULL OR u.campus_id=$1))`,
      [selectedCampusId],
    );
    for (const administrator of administratorIds.rows) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body)
         VALUES ($1, 'account_approval', 'New account approval request',
                 $2)`,
        [administrator.id, `${fullName} submitted a ${role.replaceAll('_', ' ')} account request.`],
      );
    }
    await writeAudit(client, {
      actorId: userId,
      action: 'account.registered',
      entityType: 'user',
      entityId: userId,
      metadata: { email },
    });
    await client.query('COMMIT');
    return { id: userId, fullName, email, accountStatus: 'PENDING', role };
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      if (error.constraint === 'users_email_unique_idx') throw new HttpError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists');
      if (error.constraint === 'student_profiles_student_id_unique_idx') throw new HttpError(409, 'STUDENT_ID_ALREADY_REGISTERED', 'This student ID is already registered');
      if (error.constraint === 'employee_profiles_employee_id_unique_idx') throw new HttpError(409, 'EMPLOYEE_ID_ALREADY_REGISTERED', 'This employee ID is already registered');
      throw new HttpError(409, 'DUPLICATE_REGISTRATION', 'A duplicate registration value was submitted');
    }
    if (error.code === '23503') throw new HttpError(400, 'INVALID_DEPARTMENT', 'The selected department does not exist');
    throw error;
  } finally {
    client.release();
  }
}

async function getRegistrationStatus(email) {
  if (!email) throw new HttpError(400, 'EMAIL_REQUIRED', 'Email is required');
  const result = await pool.query(
    `SELECT u.account_status AS "accountStatus", a.requested_at AS "requestedAt",
            a.decided_at AS "decidedAt", a.reason, r.name AS "roleName"
     FROM users u JOIN roles r ON r.id=u.role_id
     LEFT JOIN account_approvals a ON a.user_id=u.id
     WHERE lower(u.email)=lower($1)`,
    [email.trim()],
  );
  if (!result.rowCount) throw new HttpError(404, 'REGISTRATION_NOT_FOUND', 'No registration was found for this email');
  return result.rows[0];
}

async function login(email, password) {
  const result = await pool.query(
    `${loginUserQuery}
     WHERE LOWER(u.email) = LOWER($1)`,
    [email],
  );
  const user = result.rows[0];
  const passwordHash = user ? user.passwordHash : await dummyHashPromise;
  const passwordMatches = await verifyPassword(password, passwordHash);
  if (!user || !passwordMatches) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  if (user.accountStatus !== 'APPROVED') {
    const messages = {
      PENDING: ['ACCOUNT_PENDING', 'Your account is awaiting administrator approval'],
      REJECTED: ['ACCOUNT_REJECTED', 'Your account application was rejected'],
      SUSPENDED: ['ACCOUNT_SUSPENDED', 'Your account is suspended'],
    };
    const [code, message] = messages[user.accountStatus] || ['ACCOUNT_UNAVAILABLE', 'This account cannot sign in'];
    throw new HttpError(403, code, message);
  }
  delete user.passwordHash;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const session = await issueSession(client, user);
    await writeAudit(client, { actorId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id });
    await client.query('COMMIT');
    return session;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function refresh(refreshToken) {
  if (!refreshToken) throw new HttpError(401, 'REFRESH_TOKEN_REQUIRED', 'Refresh token is required');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tokenResult = await client.query(
      `SELECT rt.id, rt.user_id AS "userId"
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token_hash = $1 AND rt.revoked_at IS NULL
         AND rt.expires_at > NOW() AND u.account_status = 'APPROVED'
       FOR UPDATE OF rt`,
      [hashToken(refreshToken)],
    );
    if (!tokenResult.rowCount) throw new HttpError(401, 'INVALID_REFRESH_TOKEN', 'Your session has expired; sign in again');
    const userResult = await client.query(`${publicUserQuery} WHERE u.id = $1`, [tokenResult.rows[0].userId]);
    const user = userResult.rows[0];
    const nextSession = await issueSession(client, user);
    await client.query(
      'UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by = $2 WHERE id = $1',
      [tokenResult.rows[0].id, hashToken(nextSession.refreshToken)],
    );
    await client.query('COMMIT');
    return nextSession;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function logout(refreshToken, userId) {
  if (!refreshToken) return;
  await pool.query(
    `UPDATE refresh_tokens
     SET revoked_at = COALESCE(revoked_at, NOW())
     WHERE token_hash = $1 AND ($2::uuid IS NULL OR user_id = $2)`,
    [hashToken(refreshToken), userId || null],
  );
}

async function currentUser(userId) {
  const result = await pool.query(`${publicUserQuery} WHERE u.id = $1`, [userId]);
  if (!result.rowCount) throw new HttpError(404, 'USER_NOT_FOUND', 'User not found');
  return result.rows[0];
}

async function forgotPassword(email) {
  const result = await pool.query(
    'SELECT id, email FROM users WHERE LOWER(email) = LOWER($1) AND account_status = $2',
    [email, 'APPROVED'],
  );
  if (!result.rowCount) return;
  const user = result.rows[0];
  const token = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + config.resetTokenMinutes * 60 * 1000);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [user.id]);
    await client.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [user.id]);
    await client.query(
      'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, hashToken(token), expiresAt],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  const resetUrl = new URL('/reset-password', config.frontendUrl);
  resetUrl.searchParams.set('token', token);
  await sendPasswordResetEmail(user.email, resetUrl.toString());
}

async function resetPassword(token, password) {
  if (!isStrongPassword(password)) {
    throw new HttpError(400, 'WEAK_PASSWORD', 'Password must be 12-128 characters and include upper- and lowercase letters, a number, and a symbol');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tokenResult = await client.query(
      `SELECT id, user_id AS "userId"
       FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       FOR UPDATE`,
      [hashToken(token)],
    );
    if (!tokenResult.rowCount) throw new HttpError(400, 'INVALID_RESET_TOKEN', 'The password reset link is invalid or has expired');
    const { id, userId } = tokenResult.rows[0];
    const passwordHash = await hashPassword(password);
    await client.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [passwordHash, userId]);
    await client.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [id]);
    await client.query('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, NOW()) WHERE user_id = $1', [userId]);
    await writeAudit(client, { actorId: userId, action: 'auth.password_reset', entityType: 'user', entityId: userId });
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { register, getRegistrationOptions, getRegistrationStatus, login, refresh, logout, currentUser, forgotPassword, resetPassword };
