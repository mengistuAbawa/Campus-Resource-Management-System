const { Router } = require('express');
const { body, param, query } = require('express-validator');
const controller = require('./department.controller');
const authMiddleware = require('../../middleware/authMiddleware');
const requirePermission = require('../../middleware/permissionMiddleware');
const validateRequest = require('../../middleware/validateRequest');

const router = Router();
const departmentFields = (partial = false) => {
  const fields = [
    body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Department name must be 2-150 characters'),
    body('code').trim().matches(/^[A-Za-z0-9._-]{2,30}$/).withMessage('Department code must be 2-30 letters, numbers, dots, underscores, or hyphens'),
    body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('campusId').optional({ nullable: true, checkFalsy: true }).isUUID(),
    body('departmentHeadId').optional({ nullable: true, checkFalsy: true }).isUUID(),
    body('status').optional().isIn(['ACTIVE', 'INACTIVE']),
  ];
  return partial ? fields.map((field) => field.optional()) : fields;
};
const departmentId = () => param('id').isUUID().withMessage('Invalid department id');
const listValidators = () => [
  query('search').optional().trim().isLength({ max: 100 }),
  query('campusId').optional().isUUID(),
  query('status').optional().isIn(['ACTIVE', 'INACTIVE']),
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sortBy').optional().isIn(['name', 'code', 'createdAt']),
  query('sortOrder').optional().isIn(['asc', 'desc']),
];

router.get('/public', controller.listPublic);
router.get('/', authMiddleware, requirePermission('department.view'), ...listValidators(), validateRequest, controller.list);
router.post('/', authMiddleware, requirePermission('department.create'), ...departmentFields(), validateRequest, controller.create);
router.get(
  '/:id/rooms',
  authMiddleware,
  requirePermission('department.view'),
  requirePermission('room.view'),
  departmentId(),
  ...listValidators(),
  query('roomType').optional().isIn(['classroom', 'laboratory', 'office', 'meeting_room', 'conference_room', 'library', 'storage', 'auditorium', 'other']),
  validateRequest,
  controller.listRooms,
);
router.get('/:id', authMiddleware, requirePermission('department.view'), departmentId(), validateRequest, controller.getById);
router.put('/:id', authMiddleware, requirePermission('department.update'), departmentId(), ...departmentFields(true), validateRequest, controller.update);
router.patch(
  '/:id/status',
  authMiddleware,
  requirePermission('department.update'),
  departmentId(),
  body('status').isIn(['ACTIVE', 'INACTIVE']),
  validateRequest,
  controller.updateStatus,
);
router.delete('/:id', authMiddleware, requirePermission('department.delete'), departmentId(), validateRequest, controller.remove);

module.exports = router;
