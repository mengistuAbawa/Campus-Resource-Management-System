const { Router } = require('express');
const { body, param, query } = require('express-validator');
const controller = require('./user.controller');
const authMiddleware = require('../../middleware/authMiddleware');
const requireRoles = require('../../middleware/roleMiddleware');
const validateRequest = require('../../middleware/validateRequest');

const router = Router();
const adminRoles = ['super_admin', 'campus_admin'];

router.get(
  '/',
  authMiddleware,
  requireRoles(...adminRoles),
  query('search').optional().trim().isLength({ max: 100 }),
  query('status').optional().isIn(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']),
  query('role').optional().isIn(['super_admin', 'campus_admin', 'department_head', 'resource_manager', 'lecturer', 'student', 'maintenance_technician', 'security_officer']),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0, max: 1000000 }),
  validateRequest,
  controller.list,
);
router.get(
  '/:id',
  authMiddleware,
  param('id').isUUID().withMessage('Invalid user id'),
  validateRequest,
  controller.getById,
);
router.put(
  '/:id',
  authMiddleware,
  param('id').isUUID().withMessage('Invalid user id'),
  body('fullName').optional().trim().isLength({ min: 2, max: 120 }),
  body('phone').optional({ checkFalsy: true }).trim().isMobilePhone('any'),
  body('departmentId').optional({ checkFalsy: true }).isUUID(),
  body('campusId').optional({ nullable: true, checkFalsy: true }).isUUID(),
  body('role').optional().isIn(['super_admin', 'campus_admin', 'department_head', 'resource_manager', 'lecturer', 'student', 'maintenance_technician', 'security_officer']),
  body('profile').optional().isObject(),
  validateRequest,
  controller.update,
);
router.patch(
  '/:id/status',
  authMiddleware,
  requireRoles(...adminRoles),
  param('id').isUUID().withMessage('Invalid user id'),
  body('status').isIn(['APPROVED', 'REJECTED', 'SUSPENDED']),
  body('reason').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  validateRequest,
  controller.updateStatus,
);

module.exports = router;