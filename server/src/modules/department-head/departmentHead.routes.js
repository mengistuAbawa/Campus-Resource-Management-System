const { Router } = require('express');
const { body, param, query } = require('express-validator');
const authMiddleware = require('../../middleware/authMiddleware');
const requireRoles = require('../../middleware/roleMiddleware');
const validateRequest = require('../../middleware/validateRequest');
const controller = require('./departmentHead.controller');

const router = Router();
const departmentHead = [authMiddleware, requireRoles('department_head')];
const id = () => param('id').isUUID();

router.get('/dashboard', ...departmentHead, controller.overview);
router.get('/members', ...departmentHead, query('role').optional().isIn(['lecturer', 'student']), query('status').optional().isIn(['PENDING','APPROVED','REJECTED','SUSPENDED']), query('search').optional().trim().isLength({ max: 100 }), validateRequest, controller.members);
router.get('/members/:id', ...departmentHead, id(), validateRequest, controller.member);
router.get('/resources', ...departmentHead, query('search').optional().trim().isLength({ max: 100 }), validateRequest, controller.resources);
router.get('/resources/:id/history', ...departmentHead, id(), validateRequest, controller.resourceHistory);
router.get('/resource-requests', ...departmentHead, controller.resourceRequests);
router.post('/resource-requests', ...departmentHead,
  body('resourceId').optional({ nullable: true }).isUUID(),
  body('requestType').optional().isIn(['ASSIGNMENT','TRANSFER','PURCHASE']),
  body('quantity').optional().isFloat({ min: 0.01 }),
  body('purpose').trim().isLength({ min: 3, max: 1000 }),
  body('neededFrom').optional({ nullable: true }).isISO8601(),
  body('neededUntil').optional({ nullable: true }).isISO8601(),
  validateRequest, controller.createResourceRequest);
router.patch('/resource-requests/:id/cancel', ...departmentHead, id(), validateRequest, controller.cancelResourceRequest);
router.get('/rooms', ...departmentHead, controller.rooms);
router.get('/bookings', ...departmentHead, controller.bookings);
router.post('/bookings', ...departmentHead,
  body('roomId').optional({ nullable: true }).isUUID(),
  body('resourceId').optional({ nullable: true }).isUUID(),
  body('title').trim().isLength({ min: 3, max: 150 }),
  body('purpose').optional({ nullable: true }).isLength({ max: 1000 }),
  body('startAt').isISO8601(),
  body('endAt').isISO8601(),
  validateRequest, controller.createBooking);
router.patch('/bookings/:id/cancel', ...departmentHead, id(), validateRequest, controller.cancelBooking);
router.get('/maintenance', ...departmentHead, controller.maintenance);
router.post('/maintenance', ...departmentHead,
  body('resourceId').isUUID(),
  body('title').trim().isLength({ min: 3, max: 150 }),
  body('description').trim().isLength({ min: 5, max: 2000 }),
  body('priority').optional().isIn(['LOW','MEDIUM','HIGH','URGENT']),
  validateRequest, controller.createMaintenance);
router.get('/reports', ...departmentHead, controller.reports);

module.exports = router;
