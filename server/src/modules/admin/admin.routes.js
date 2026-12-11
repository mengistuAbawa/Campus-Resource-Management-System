const { Router } = require('express');
const { body, param, query } = require('express-validator');
const authMiddleware = require('../../middleware/authMiddleware');
const requireRoles = require('../../middleware/roleMiddleware');
const validateRequest = require('../../middleware/validateRequest');
const controller = require('./admin.controller');

const router = Router();
const superAdminOnly = [authMiddleware, requireRoles('super_admin')];

router.get('/dashboard/super-admin-overview', superAdminOnly, controller.overview);
router.get('/audit-logs', superAdminOnly,
  query('search').optional().trim().isLength({ max: 100 }),
  query('action').optional().trim().isLength({ max: 100 }),
  query('entityType').optional().trim().isLength({ max: 100 }),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  validateRequest,
  controller.auditLogs,
);
router.get('/roles', superAdminOnly, controller.roles);
router.put('/roles/:roleCode/permissions', superAdminOnly,
  param('roleCode').isIn(['super_admin', 'campus_admin', 'department_head', 'resource_manager', 'lecturer', 'student', 'maintenance_technician', 'security_officer']),
  body('permissionCodes').isArray({ min: 1 }).withMessage('Permission codes must be a non-empty array'),
  body('permissionCodes.*').isString().isLength({ min: 1, max: 100 }),
  validateRequest,
  controller.updateRolePermissions,
);

module.exports = router;
