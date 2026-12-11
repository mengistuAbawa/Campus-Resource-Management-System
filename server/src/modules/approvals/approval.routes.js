const { Router } = require('express');
const { body, param } = require('express-validator');
const controller = require('./approval.controller');
const authMiddleware = require('../../middleware/authMiddleware');
const requireRoles = require('../../middleware/roleMiddleware');
const validateRequest = require('../../middleware/validateRequest');

const router = Router();
const adminsOnly = [authMiddleware, requireRoles('super_admin', 'campus_admin')];

router.get('/pending', adminsOnly, controller.listPending);
router.get('/history', adminsOnly, controller.listHistory);
router.patch(
  '/:id/approve',
  adminsOnly,
  param('id').isUUID().withMessage('Invalid approval id'),
  validateRequest,
  controller.approve,
);
router.patch(
  '/:id/reject',
  adminsOnly,
  param('id').isUUID().withMessage('Invalid approval id'),
  body('reason').optional({ checkFalsy: true }).trim().isLength({ max: 500 }).withMessage('Reason must be 500 characters or fewer'),
  validateRequest,
  controller.reject,
);

module.exports = router;