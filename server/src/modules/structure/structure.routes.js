const { Router } = require('express');
const { body, param, query } = require('express-validator');
const controller = require('./structure.controller');
const authMiddleware = require('../../middleware/authMiddleware');
const requirePermission = require('../../middleware/permissionMiddleware');
const validateRequest = require('../../middleware/validateRequest');

const router = Router();
const id = (name = 'id') => param(name).isUUID().withMessage(`Invalid ${name}`);
const listValidators = () => [
  query('search').optional().trim().isLength({ max: 100 }),
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sortBy').optional().isIn(['name', 'code', 'number', 'capacity', 'createdAt']),
  query('sortOrder').optional().isIn(['asc', 'desc']),
  query('status').optional().isIn(['ACTIVE', 'INACTIVE']),
  query('campusId').optional().isUUID(),
  query('buildingId').optional().isUUID(),
  query('floorId').optional().isUUID(),
  query('departmentId').optional().isUUID(),
  query('buildingType').optional().isIn(['academic', 'administration', 'library', 'laboratory', 'student_services', 'sports', 'residential', 'other']),
  query('roomType').optional().isIn(['classroom', 'laboratory', 'office', 'meeting_room', 'conference_room', 'library', 'storage', 'auditorium', 'other']),
  query('availabilityStatus').optional().isIn(['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE', 'RESERVED']),
];

const campusFields = (partial = false) => {
  const fields = [
    body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Campus name must be 2-150 characters'),
    body('campusCode').trim().matches(/^[A-Za-z0-9._-]{2,30}$/).withMessage('Campus code must be 2-30 letters, numbers, dots, underscores, or hyphens'),
    body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('address').optional({ nullable: true }).isString().isLength({ max: 250 }),
    body('city').optional({ nullable: true }).isString().isLength({ max: 100 }),
    body('region').optional({ nullable: true }).isString().isLength({ max: 100 }),
    body('country').optional({ nullable: true }).isString().isLength({ max: 100 }),
    body('latitude').optional({ nullable: true }).isFloat({ min: -90, max: 90 }).toFloat(),
    body('longitude').optional({ nullable: true }).isFloat({ min: -180, max: 180 }).toFloat(),
    body('status').optional().isIn(['ACTIVE', 'INACTIVE']),
  ];
  return partial ? fields.map((field) => field.optional()) : fields;
};

const buildingFields = (partial = false) => {
  const fields = [
    body('campusId').isUUID(),
    body('departmentId').optional({ nullable: true, checkFalsy: true }).isUUID(),
    body('buildingName').trim().isLength({ min: 2, max: 150 }),
    body('buildingCode').trim().matches(/^[A-Za-z0-9._-]{1,30}$/),
    body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('buildingType').optional().isIn(['academic', 'administration', 'library', 'laboratory', 'student_services', 'sports', 'residential', 'other']),
    body('address').optional({ nullable: true }).isString().isLength({ max: 250 }),
    body('latitude').optional({ nullable: true }).isFloat({ min: -90, max: 90 }).toFloat(),
    body('longitude').optional({ nullable: true }).isFloat({ min: -180, max: 180 }).toFloat(),
    body('totalFloors').optional().isInt({ min: 1, max: 200 }).toInt(),
    body('imageUrl').optional({ nullable: true, checkFalsy: true }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 500 }),
    body('imageAlt').optional({ nullable: true, checkFalsy: true }).isLength({ max: 200 }),
    body('status').optional().isIn(['ACTIVE', 'INACTIVE']),
  ];
  return partial ? fields.map((field) => field.optional()) : fields;
};

const floorFields = (partial = false) => {
  const fields = [
    body('floorNumber').isInt({ min: -20, max: 200 }).toInt(),
    body('floorName').optional({ nullable: true }).isString().isLength({ max: 100 }),
    body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('status').optional().isIn(['ACTIVE', 'INACTIVE']),
  ];
  return partial ? fields.map((field) => field.optional()) : fields;
};

const roomFields = (partial = false, includeFloorId = true) => {
  const fields = [
    ...(includeFloorId ? [body('floorId').isUUID()] : []),
    body('departmentId').optional({ nullable: true, checkFalsy: true }).isUUID(),
    body('roomNumber').trim().isLength({ min: 1, max: 30 }),
    body('roomName').optional({ nullable: true }).isString().isLength({ max: 150 }),
    body('roomType').optional().isIn(['classroom', 'laboratory', 'office', 'meeting_room', 'conference_room', 'library', 'storage', 'auditorium', 'other']),
    body('capacity').optional({ nullable: true }).isInt({ min: 1, max: 100000 }).toInt(),
    body('area').optional({ nullable: true }).isFloat({ min: 0.01, max: 10000000 }).toFloat(),
    body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('availabilityStatus').optional().isIn(['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE', 'RESERVED']),
    body('status').optional().isIn(['ACTIVE', 'INACTIVE']),
  ];
  return partial ? fields.map((field) => field.optional()) : fields;
};

router.get('/dashboard/campus-overview', authMiddleware, requirePermission('campus.view'), controller.campusOverview);

router.get('/campuses', authMiddleware, requirePermission('campus.view'), ...listValidators(), validateRequest, controller.listCampuses);
router.post('/campuses', authMiddleware, requirePermission('campus.create'), ...campusFields(), validateRequest, controller.createCampus);
router.get('/campuses/:id/structure', authMiddleware, requirePermission('campus.view'), id(), validateRequest, controller.campusStructure);
router.get('/campuses/:id', authMiddleware, requirePermission('campus.view'), id(), validateRequest, controller.getCampus);
router.put('/campuses/:id', authMiddleware, requirePermission('campus.update'), id(), ...campusFields(true), validateRequest, controller.updateCampus);
router.patch('/campuses/:id/status', authMiddleware, requirePermission('campus.update'), id(), body('status').isIn(['ACTIVE', 'INACTIVE']), validateRequest, controller.updateCampusStatus);
router.delete('/campuses/:id', authMiddleware, requirePermission('campus.delete'), id(), validateRequest, controller.deleteCampus);

router.get('/buildings', authMiddleware, requirePermission('building.view'), ...listValidators(), validateRequest, controller.listBuildings);
router.post('/buildings', authMiddleware, requirePermission('building.create'), ...buildingFields(), validateRequest, controller.createBuilding);
router.get('/buildings/:id/structure', authMiddleware, requirePermission('building.view'), id(), validateRequest, controller.buildingStructure);
router.get('/buildings/:buildingId/floors', authMiddleware, requirePermission('floor.view'), id('buildingId'), ...listValidators(), validateRequest, controller.listFloors);
router.post('/buildings/:buildingId/floors', authMiddleware, requirePermission('floor.create'), id('buildingId'), ...floorFields(), validateRequest, controller.createFloor);
router.get('/buildings/:id', authMiddleware, requirePermission('building.view'), id(), validateRequest, controller.getBuilding);
router.put('/buildings/:id', authMiddleware, requirePermission('building.update'), id(), ...buildingFields(true), validateRequest, controller.updateBuilding);
router.patch('/buildings/:id/status', authMiddleware, requirePermission('building.update'), id(), body('status').isIn(['ACTIVE', 'INACTIVE']), validateRequest, controller.updateBuildingStatus);
router.delete('/buildings/:id', authMiddleware, requirePermission('building.delete'), id(), validateRequest, controller.deleteBuilding);

router.get('/floors/:id', authMiddleware, requirePermission('floor.view'), id(), validateRequest, controller.getFloor);
router.put('/floors/:id', authMiddleware, requirePermission('floor.update'), id(), ...floorFields(true), validateRequest, controller.updateFloor);
router.delete('/floors/:id', authMiddleware, requirePermission('floor.delete'), id(), validateRequest, controller.deleteFloor);

router.get('/rooms', authMiddleware, requirePermission('room.view'), ...listValidators(), validateRequest, controller.listRooms);
router.post('/floors/:floorId/rooms', authMiddleware, requirePermission('room.create'), id('floorId'), ...roomFields(false, false), validateRequest, controller.createRoom);
router.get('/rooms/:id', authMiddleware, requirePermission('room.view'), id(), validateRequest, controller.getRoom);
router.put('/rooms/:id', authMiddleware, requirePermission('room.update'), id(), ...roomFields(true), validateRequest, controller.updateRoom);
router.patch('/rooms/:id/status', authMiddleware, requirePermission('room.update'), id(), body('status').isIn(['ACTIVE', 'INACTIVE']), validateRequest, controller.updateRoomStatus);
router.delete('/rooms/:id', authMiddleware, requirePermission('room.delete'), id(), validateRequest, controller.deleteRoom);

module.exports = router;
