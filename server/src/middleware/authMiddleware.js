const jwt = require('jsonwebtoken');
const config = require('../config/environment');
const pool = require('../config/database');

async function authMiddleware(req, res, next) {
  const authorization = req.get('authorization') || '';
  const [scheme, token] = authorization.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ success: false, error: { code: 'AUTH_REQUIRED', message: 'Authentication is required' } });
  }

  try {
    const payload = jwt.verify(token, config.accessSecret, {
      issuer: 'crms-api',
      audience: 'crms-client',
      algorithms: ['HS256'],
    });
    const result = await pool.query(
      `SELECT u.id, u.full_name AS "fullName", u.email, u.phone,
              COALESCE(u.department_id, led.id) AS "departmentId",
              COALESCE(d.name, led.name) AS department,
              COALESCE(u.campus_id, d.campus_id, led.campus_id) AS "campusId",
              u.account_status AS "accountStatus", u.profile,
              r.code AS role, r.name AS "roleName"
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN LATERAL (
         SELECT id, campus_id, name FROM departments
         WHERE department_head_id = u.id LIMIT 1
       ) led ON true
       WHERE u.id = $1`,
      [payload.sub],
    );
    const user = result.rows[0];
    if (!user || user.accountStatus !== 'APPROVED') {
      return res.status(401).json({ success: false, error: { code: 'ACCOUNT_NOT_APPROVED', message: 'This account cannot access protected resources' } });
    }
    req.user = user;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: { code: 'INVALID_ACCESS_TOKEN', message: 'Your session has expired; sign in again' } });
    }
    return next(error);
  }
}

module.exports = authMiddleware;