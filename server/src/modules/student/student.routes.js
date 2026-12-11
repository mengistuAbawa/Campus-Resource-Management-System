const { Router } = require('express');
const { body, param, query } = require('express-validator');
const authMiddleware = require('../../middleware/authMiddleware');
const requireRoles = require('../../middleware/roleMiddleware');
const validateRequest = require('../../middleware/validateRequest');
const controller = require('./student.controller');

const router = Router();
const studentOnly = [authMiddleware, requireRoles('student')];

router.get('/dashboard', ...studentOnly, controller.dashboard);
router.get('/resources/categories', ...studentOnly, controller.categories);
router.get('/resources', ...studentOnly,
  query('search').optional().trim().isLength({ max: 100 }),
  query('categoryId').optional().isUUID(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  validateRequest, controller.resources);
router.get('/facilities', ...studentOnly, query('search').optional().trim().isLength({ max: 100 }), validateRequest, controller.facilities);
router.get('/rooms', ...studentOnly,
  query('search').optional().trim().isLength({ max: 100 }),
  query('roomType').optional().isIn(['classroom','laboratory','office','meeting_room','conference_room','library','storage','auditorium','other']),
  query('availabilityStatus').optional().isIn(['AVAILABLE','UNAVAILABLE','MAINTENANCE','RESERVED']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  validateRequest, controller.rooms);
router.get('/bookings', ...studentOnly,
  query('status').optional().isIn(['PENDING','APPROVED','REJECTED','COMPLETED','CANCELLED']),
  query('from').optional().isISO8601(),
  query('to').optional().isISO8601(),
  validateRequest, controller.bookings);
router.post('/bookings', ...studentOnly,
  body('roomId').optional({ nullable: true }).isUUID(),
  body('resourceId').optional({ nullable: true }).isUUID(),
  body('title').trim().isLength({ min: 3, max: 150 }),
  body('purpose').optional({ nullable: true }).isLength({ max: 1000 }),
  body('startAt').isISO8601(),
  body('endAt').isISO8601(),
  validateRequest, controller.createBooking);
router.patch('/bookings/:id/cancel', ...studentOnly, param('id').isUUID(), validateRequest, controller.cancelBooking);
router.get('/assignments', ...studentOnly, controller.assignments);
router.get('/notifications', ...studentOnly, query('limit').optional().isInt({ min: 1, max: 100 }), validateRequest, controller.notifications);

module.exports = router;
