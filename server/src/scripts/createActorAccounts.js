const { randomBytes } = require('node:crypto');
const pool = require('../config/database');
const { writeAudit } = require('../services/auditService');
const { hashPassword } = require('../utils/passwordHash');

const actors = [
  ['super_admin', 'Super Administrator', 'super.admin@campus.edu'],
  ['campus_admin', 'Campus Administrator', 'campus.admin@campus.edu'],
  ['department_head', 'Department Head', 'department.head@campus.edu'],
  ['resource_manager', 'Resource Manager', 'resource.manager@campus.edu'],
  ['lecturer', 'Lecturer', 'lecturer@campus.edu'],
  ['student', 'Student Actor', 'student@campus.edu'],
  ['maintenance_technician', 'Maintenance Technician', 'maintenance.tech@campus.edu'],
  ['security_officer', 'Security Officer', 'security.officer@campus.edu'],
];

function randomPassword() {
  return `${randomBytes(9).toString('base64url').replace(/[^A-Za-z0-9]/g, 'A')}aA1!`;
}

async function createActorAccounts() {
  const client = await pool.connect();
  const credentials = [];
  try {
    await client.query('BEGIN');

    const campusResult = await client.query(
      `SELECT id FROM campuses WHERE status = 'ACTIVE' ORDER BY created_at LIMIT 1`,
    );
    const departmentResult = await client.query(
      `SELECT d.id, d.campus_id AS "campusId"
       FROM departments d
       ORDER BY d.created_at LIMIT 1`,
    );

    const campusId = campusResult.rows[0]?.id || null;
    const departmentId = departmentResult.rows[0]?.id || null;
    const departmentCampusId = departmentResult.rows[0]?.campusId || campusId;
    let superAdminId = null;

    for (const [roleCode, fullName, email] of actors) {
      const roleResult = await client.query(`SELECT id FROM roles WHERE code = $1`, [roleCode]);
      if (!roleResult.rowCount) {
        throw new Error(`Role ${roleCode} is missing; run the database seeds first`);
      }

      const password = randomPassword();
      const passwordHash = await hashPassword(password);
      const assignedCampusId = roleCode === 'super_admin' ? null : (departmentCampusId || campusId);
      const assignedDepartmentId = ['department_head', 'resource_manager', 'lecturer', 'student', 'maintenance_technician', 'security_officer'].includes(roleCode)
        ? departmentId
        : null;

      const existing = await client.query(
        `SELECT id FROM users WHERE lower(email) = lower($1)`,
        [email],
      );
      let userId;
      if (existing.rowCount) {
        userId = existing.rows[0].id;
        await client.query(
          `UPDATE users SET
             full_name = $1,
             password_hash = $2,
             role_id = $3,
             department_id = $4,
             campus_id = $5,
             account_status = 'APPROVED',
             updated_at = now()
           WHERE id = $6`,
          [fullName, passwordHash, roleResult.rows[0].id, assignedDepartmentId, assignedCampusId, userId],
        );
      } else {
        const result = await client.query(
          `INSERT INTO users (
             full_name, email, password_hash, role_id, department_id, campus_id, account_status
           ) VALUES ($1, $2, $3, $4, $5, $6, 'APPROVED')
           RETURNING id`,
          [fullName, email, passwordHash, roleResult.rows[0].id, assignedDepartmentId, assignedCampusId],
        );
        userId = result.rows[0].id;
      }
      if (roleCode === 'super_admin') superAdminId = userId;

      await client.query(
        `INSERT INTO account_approvals (user_id, decision, requested_at, decided_by, decided_at)
         VALUES ($1, 'APPROVED', now(), $2, now())
         ON CONFLICT (user_id) DO UPDATE SET
           decision = 'APPROVED',
           decided_by = EXCLUDED.decided_by,
           decided_at = now(),
           reason = NULL,
           updated_at = now()`,
        [userId, superAdminId || userId],
      );

      await writeAudit(client, {
        actorId: superAdminId || userId,
        action: 'actor_account.provisioned',
        entityType: 'user',
        entityId: userId,
        metadata: { role: roleCode, source: 'createActorAccounts' },
      });

      credentials.push({
        role: roleCode,
        name: fullName,
        email,
        password,
        campusId: assignedCampusId,
        departmentId: assignedDepartmentId,
      });
    }

    await client.query('COMMIT');
    return credentials;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  createActorAccounts()
    .then((credentials) => {
      console.log(JSON.stringify({ accounts: credentials }, null, 2));
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { createActorAccounts };
