const pool = require('../../config/database');
const userModel = require('./user.model');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

const allowedStatuses = new Set(['APPROVED', 'REJECTED', 'SUSPENDED']);

async function listUsers(options) {
  return userModel.list(options);
}

async function getUser(id) {
  const user = await userModel.findById(id);
  if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'User not found');
  return user;
}

async function updateUser(id, actor, fields) {
  const isAdmin = ['super_admin', 'campus_admin'].includes(actor.role);
  if (actor.id !== id && !isAdmin) throw new HttpError(403, 'FORBIDDEN', 'You cannot update this account');
  if (fields.role !== undefined && !isAdmin) {
    throw new HttpError(403, 'FORBIDDEN', 'Only administrators can change an account role');
  }
  if (fields.role !== undefined && actor.id === id && fields.role !== actor.role) {
    throw new HttpError(403, 'SELF_ROLE_CHANGE_FORBIDDEN', 'You cannot change your own role');
  }
  if ((fields.departmentId !== undefined || fields.campusId !== undefined) && !isAdmin) {
    throw new HttpError(403, 'FORBIDDEN', 'Only administrators can change a user campus or department');
  }
  if (fields.departmentId === '') fields.departmentId = null;
  if (fields.campusId === '') fields.campusId = null;
  const current = await userModel.findById(id);
  if (!current) throw new HttpError(404, 'USER_NOT_FOUND', 'User not found');
  if (actor.role === 'campus_admin' && current.campusId !== actor.campusId) {
    throw new HttpError(404, 'USER_NOT_FOUND', 'User not found');
  }
  let nextCampusId = fields.campusId === undefined ? current.campusId : fields.campusId;
  const nextDepartmentId = fields.departmentId === undefined ? current.departmentId : fields.departmentId;
  if (nextDepartmentId) {
    const department = await pool.query(
      'SELECT campus_id AS "campusId" FROM departments WHERE id = $1',
      [nextDepartmentId],
    );
    if (!department.rowCount) throw new HttpError(400, 'INVALID_DEPARTMENT', 'The selected department does not exist');
    const departmentCampusId = department.rows[0].campusId;
    if (departmentCampusId && nextCampusId && departmentCampusId !== nextCampusId) {
      throw new HttpError(400, 'INVALID_CAMPUS_DEPARTMENT', 'The selected department does not belong to this campus');
    }
    if (!nextCampusId && departmentCampusId) {
      nextCampusId = departmentCampusId;
      fields.campusId = departmentCampusId;
    }
  }
  if (actor.role === 'campus_admin'
      && (fields.campusId !== undefined || fields.departmentId !== undefined)
      && (!actor.campusId || nextCampusId !== actor.campusId)) {
    throw new HttpError(403, 'FORBIDDEN', 'Campus Admins can only assign users within their own campus');
  }
  if (fields.role !== undefined) {
    if (actor.role === 'campus_admin' && ['super_admin', 'campus_admin'].includes(fields.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Campus Admins cannot assign administrator roles');
    }
    const role = await pool.query('SELECT id FROM roles WHERE code = $1', [fields.role]);
    if (!role.rowCount) throw new HttpError(400, 'INVALID_ROLE', 'The selected role does not exist');
    fields.roleId = role.rows[0].id;
    delete fields.role;
  }
  const fieldMap = {
    fullName: 'full_name',
    phone: 'phone',
    departmentId: 'department_id',
    campusId: 'campus_id',
    roleId: 'role_id',
    profile: 'profile',
  };
  const entries = Object.entries(fields).filter(([key]) => fieldMap[key]);
  if (!entries.length) return getUser(id);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const values = [];
    const assignments = entries.map(([key, value]) => {
      values.push(value);
      return `${fieldMap[key]} = $${values.length}`;
    });
    values.push(id);
    const result = await client.query(
      `UPDATE users SET ${assignments.join(', ')}, updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING id`,
      values,
    );
    if (!result.rowCount) throw new HttpError(404, 'USER_NOT_FOUND', 'User not found');
    await writeAudit(client, {
      actorId: actor.id,
      action: 'user.updated',
      entityType: 'user',
      entityId: id,
      metadata: { changedFields: entries.map(([key]) => key) },
    });
    const user = await userModel.findById(id, client);
    await client.query('COMMIT');
    return user;
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23503') throw new HttpError(400, 'INVALID_DEPARTMENT', 'The selected department does not exist');
    throw error;
  } finally {
    client.release();
  }
}

async function updateStatus(id, actor, status, reason) {
  if (actor.id === id) throw new HttpError(403, 'SELF_STATUS_CHANGE_FORBIDDEN', 'You cannot change your own account status');
  if (!allowedStatuses.has(status)) throw new HttpError(400, 'INVALID_ACCOUNT_STATUS', 'Status must be APPROVED, REJECTED, or SUSPENDED');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT id, account_status AS status, campus_id AS "campusId"
       FROM users WHERE id = $1 FOR UPDATE`,
      [id],
    );
    if (!result.rowCount) throw new HttpError(404, 'USER_NOT_FOUND', 'User not found');
    if (actor.role === 'campus_admin' && result.rows[0].campusId !== actor.campusId) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (result.rows[0].status === status) throw new HttpError(409, 'STATUS_UNCHANGED', 'The account already has this status');

    await client.query('UPDATE users SET account_status = $1, updated_at = NOW() WHERE id = $2', [status, id]);
    if (status === 'APPROVED' || status === 'REJECTED') {
      await client.query(
        `UPDATE account_approvals
         SET decision = $1, decided_by = $2, decided_at = NOW(), reason = $3
         WHERE user_id = $4 AND decision = 'PENDING'`,
        [status, actor.id, reason || null, id],
      );
    }
    if (status !== 'APPROVED') {
      await client.query('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, NOW()) WHERE user_id = $1', [id]);
    }
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES ($1, 'account_status', $2, $3)`,
      [id, 'Account status updated', `Your account status is now ${status}.${reason ? ` Reason: ${reason}` : ''}`],
    );
    await writeAudit(client, {
      actorId: actor.id,
      action: 'user.status_changed',
      entityType: 'user',
      entityId: id,
      metadata: { from: result.rows[0].status, to: status, reason: reason || null },
    });
    const user = await userModel.findById(id, client);
    await client.query('COMMIT');
    return user;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { listUsers, getUser, updateUser, updateStatus };