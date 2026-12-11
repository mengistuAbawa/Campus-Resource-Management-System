const pool = require('../config/database');

function requirePermission(permissionCode) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: { code: 'AUTH_REQUIRED', message: 'Authentication is required' } });
    }
    try {
      const result = await pool.query(
        `SELECT 1
         FROM role_permissions rp
         JOIN permissions p ON p.id = rp.permission_id
         JOIN users u ON u.role_id = rp.role_id
         WHERE u.id = $1 AND p.code = $2`,
        [req.user.id, permissionCode],
      );
      if (!result.rowCount) {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You do not have permission to perform this action' } });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = requirePermission;