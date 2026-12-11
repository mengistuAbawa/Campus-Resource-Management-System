const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');

async function listForUser(userId, limit = 10) {
  const result = await pool.query(
    `SELECT id, type, title, body, read_at AS "readAt", created_at AS "createdAt"
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [userId, limit],
  );
  return result.rows;
}

async function markRead(userId, notificationId) {
  const result = await pool.query(
    `UPDATE notifications
     SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2
     RETURNING id, read_at AS "readAt"`,
    [notificationId, userId],
  );
  if (!result.rowCount) throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  return result.rows[0];
}

module.exports = { listForUser, markRead };
