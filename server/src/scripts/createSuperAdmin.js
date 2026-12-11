const pool = require('../config/database');
const { writeAudit } = require('../services/auditService');
const { hashPassword } = require('../utils/passwordHash');

async function createSuperAdmin() {
  const { SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD } = process.env;
  if (!SUPER_ADMIN_NAME || !SUPER_ADMIN_EMAIL || !SUPER_ADMIN_PASSWORD) {
    throw new Error('Set SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, and SUPER_ADMIN_PASSWORD for this one-time command');
  }
  if (SUPER_ADMIN_NAME.trim().length < 2 || SUPER_ADMIN_NAME.trim().length > 120) {
    throw new Error('SUPER_ADMIN_NAME must be between 2 and 120 characters');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(SUPER_ADMIN_EMAIL.trim())) {
    throw new Error('SUPER_ADMIN_EMAIL must be a valid email address');
  }
  if (SUPER_ADMIN_PASSWORD.length < 12 || SUPER_ADMIN_PASSWORD.length > 128) {
    throw new Error('SUPER_ADMIN_PASSWORD must be between 12 and 128 characters');
  }
  if (!/[a-z]/.test(SUPER_ADMIN_PASSWORD) || !/[A-Z]/.test(SUPER_ADMIN_PASSWORD)
      || !/\d/.test(SUPER_ADMIN_PASSWORD) || !/[^A-Za-z0-9]/.test(SUPER_ADMIN_PASSWORD)) {
    throw new Error('SUPER_ADMIN_PASSWORD must include uppercase and lowercase letters, a number, and a symbol');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('crms_initial_super_admin'))");
    const role = await client.query("SELECT id FROM roles WHERE code = 'super_admin'");
    if (!role.rowCount) throw new Error('The Super Admin role is missing; run the database seeds first');
    const existing = await client.query(
      `SELECT 1 FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE r.code = 'super_admin'
       LIMIT 1`,
    );
    if (existing.rowCount) throw new Error('The initial Super Admin already exists; no account was changed');
    const passwordHash = await hashPassword(SUPER_ADMIN_PASSWORD);
    const inserted = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role_id, account_status)
       VALUES ($1, $2, $3, $4, 'APPROVED')
       RETURNING id`,
      [SUPER_ADMIN_NAME.trim(), SUPER_ADMIN_EMAIL.trim().toLowerCase(), passwordHash, role.rows[0].id],
    );
    await writeAudit(client, {
      actorId: inserted.rows[0].id,
      action: 'admin.initialized',
      entityType: 'user',
      entityId: inserted.rows[0].id,
    });
    await client.query('COMMIT');
    console.info(`Super Admin created: ${SUPER_ADMIN_EMAIL.trim().toLowerCase()}`);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw new Error('That email already belongs to an account; no account was changed');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  createSuperAdmin()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { createSuperAdmin };
