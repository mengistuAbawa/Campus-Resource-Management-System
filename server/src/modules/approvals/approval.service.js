const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

async function listPending() {
  const result = await pool.query(
    `SELECT a.id AS "approvalId", a.requested_at AS "requestedAt",
            u.id AS "userId", u.full_name AS "fullName", u.email, u.phone,
            d.name AS department
     FROM account_approvals a
     JOIN users u ON u.id = a.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     WHERE a.decision = 'PENDING'
     ORDER BY a.requested_at ASC`,
  );
  return result.rows;
}

async function decide(approvalId, actor, decision, reason) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT a.id, a.user_id AS "userId", u.full_name AS "fullName", u.account_status AS status
       FROM account_approvals a
       JOIN users u ON u.id = a.user_id
       WHERE a.id = $1 AND a.decision = 'PENDING'
       FOR UPDATE OF a, u`,
      [approvalId],
    );
    if (!result.rowCount) throw new HttpError(404, 'PENDING_APPROVAL_NOT_FOUND', 'Pending approval was not found');
    const pending = result.rows[0];
    if (pending.userId === actor.id) throw new HttpError(403, 'SELF_APPROVAL_FORBIDDEN', 'You cannot approve or reject your own account');
    const status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    await client.query(
      `UPDATE account_approvals
       SET decision = $1, decided_by = $2, decided_at = NOW(), reason = $3
       WHERE id = $4`,
      [decision, actor.id, reason || null, approvalId],
    );
    await client.query(
      'UPDATE users SET account_status = $1, updated_at = NOW() WHERE id = $2',
      [status, pending.userId],
    );
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES ($1, 'account_status', $2, $3)`,
      [
        pending.userId,
        decision === 'APPROVED' ? 'Account approved' : 'Account application update',
        decision === 'APPROVED'
          ? 'Your account has been approved. You can now sign in.'
          : `Your account application was rejected.${reason ? ` Reason: ${reason}` : ''}`,
      ],
    );
    await writeAudit(client, {
      actorId: actor.id,
      action: `account.${decision.toLowerCase()}`,
      entityType: 'user',
      entityId: pending.userId,
      metadata: { approvalId, reason: reason || null },
    });
    await client.query('COMMIT');
    return { approvalId, userId: pending.userId, accountStatus: status };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { listPending, decide };