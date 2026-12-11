const { Router } = require('express');
const { body, param, query } = require('express-validator');
const authMiddleware = require('../../middleware/authMiddleware');
const requirePermission = require('../../middleware/permissionMiddleware');
const validateRequest = require('../../middleware/validateRequest');
const controller = require('./resource.controller');

const router = Router();
const id = (name = 'id') => param(name).isUUID();

router.get('/resource-categories', authMiddleware, requirePermission('resource.view'), query('search').optional().trim().isLength({ max: 100 }), query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), validateRequest, controller.listCategories);
router.post('/resource-categories', authMiddleware, requirePermission('resource_category.manage'), body('name').trim().isLength({ min: 2, max: 150 }), body('code').trim().matches(/^[A-Za-z0-9._-]{2,50}$/), body('description').optional({ nullable: true }).isLength({ max: 2000 }), body('parentId').optional({ nullable: true }).isUUID(), body('isActive').optional().isBoolean(), validateRequest, controller.createCategory);
router.get('/resource-categories/:id', authMiddleware, requirePermission('resource.view'), id(), validateRequest, controller.getCategory);
router.put('/resource-categories/:id', authMiddleware, requirePermission('resource_category.manage'), id(), body('name').optional().trim().isLength({ min: 2, max: 150 }), body('code').optional().trim().matches(/^[A-Za-z0-9._-]{2,50}$/), body('description').optional({ nullable: true }).isLength({ max: 2000 }), body('parentId').optional({ nullable: true }).isUUID(), body('isActive').optional().isBoolean(), validateRequest, controller.updateCategory);
router.delete('/resource-categories/:id', authMiddleware, requirePermission('resource_category.manage'), id(), validateRequest, controller.removeCategory);

router.get('/resources', authMiddleware, requirePermission('resource.view'), query('search').optional().trim().isLength({ max: 100 }), query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), query('categoryId').optional().isUUID(), query('status').optional().isIn(['AVAILABLE', 'ASSIGNED', 'RESERVED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']), query('condition').optional().isIn(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']), query('campusId').optional().isUUID(), query('buildingId').optional().isUUID(), query('roomId').optional().isUUID(), query('departmentId').optional().isUUID(), validateRequest, controller.list);
router.post('/resources', authMiddleware, requirePermission('resource.create'),
  body('name').trim().isLength({ min: 2, max: 150 }),
  body('categoryId').isUUID(),
  body('trackingMode').optional().isIn(['INDIVIDUAL', 'CONSUMABLE']),
  body('quantity').optional().isFloat({ min: 0 }),
  body('assetTag').optional({ nullable: true, checkFalsy: true }).isLength({ min: 1, max: 50 }),
  body('serialNumber').optional({ nullable: true, checkFalsy: true }).isLength({ max: 150 }),
  body('purchaseDate').optional({ nullable: true, checkFalsy: true }).isISO8601(),
  body('warrantyExpirationDate').optional({ nullable: true, checkFalsy: true }).isISO8601(),
  body('purchasePrice').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('condition').optional().isIn(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']),
  body('status').optional().isIn(['AVAILABLE', 'ASSIGNED', 'RESERVED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']),
  body('campusId').isUUID(), body('buildingId').isUUID(), body('floorId').isUUID(),
  body('roomId').optional({ nullable: true, checkFalsy: true }).isUUID(),
  body('departmentId').optional({ nullable: true, checkFalsy: true }).isUUID(),
  validateRequest, controller.create);
router.get('/resources/:id', authMiddleware, requirePermission('resource.view'), id(), validateRequest, controller.getById);
router.post('/resources/:id/images', authMiddleware, requirePermission('resource.update'), id(), body('fileName').trim().isLength({ min: 1, max: 255 }), body('filePath').trim().isLength({ min: 1, max: 500 }), body('mimeType').trim().isLength({ min: 1, max: 100 }), body('fileSize').isInt({ min: 1 }), body('isPrimary').optional().isBoolean(), validateRequest, controller.createImage);
router.delete('/resource-images/:imageId', authMiddleware, requirePermission('resource.update'), id('imageId'), validateRequest, controller.removeImage);
router.put('/resources/:id', authMiddleware, requirePermission('resource.update'), id(), body('name').optional().trim().isLength({ min: 2, max: 150 }), body('categoryId').optional().isUUID(), body('serialNumber').optional({ nullable: true }).isLength({ max: 150 }), body('campusId').optional().isUUID(), body('buildingId').optional().isUUID(), body('floorId').optional().isUUID(), body('roomId').optional({ nullable: true }).isUUID(), body('departmentId').optional({ nullable: true }).isUUID(), body('condition').optional().isIn(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']), body('status').optional().isIn(['AVAILABLE', 'ASSIGNED', 'RESERVED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']), validateRequest, controller.update);
router.patch('/resources/:id/status', authMiddleware, requirePermission('resource.update'), id(), body('status').isIn(['AVAILABLE', 'ASSIGNED', 'RESERVED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']), validateRequest, controller.updateStatus);
router.delete('/resources/:id', authMiddleware, requirePermission('resource.archive'), id(), validateRequest, controller.remove);

router.post('/resources/:id/assign', authMiddleware, requirePermission('resource.assign'), id(), body('assignedUserId').optional({ nullable: true, checkFalsy: true }).isUUID(), body('departmentId').optional({ nullable: true, checkFalsy: true }).isUUID(), body('expectedReturnDate').optional({ nullable: true, checkFalsy: true }).isISO8601(), body('purpose').optional({ nullable: true }).isLength({ max: 500 }), body('notes').optional({ nullable: true }).isLength({ max: 2000 }), validateRequest, controller.createAssignment);
router.get('/assignments', authMiddleware, requirePermission('resource.view'), query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), query('status').optional().isIn(['ACTIVE', 'RETURNED', 'OVERDUE', 'CANCELLED']), query('search').optional().trim().isLength({ max: 100 }), validateRequest, controller.listAssignments);
router.get('/assignments/:id', authMiddleware, requirePermission('resource.view'), id(), validateRequest, controller.getAssignment);
router.patch('/assignments/:id', authMiddleware, requirePermission('resource.assign'), id(), body('expectedReturnDate').optional({ nullable: true }).isISO8601(), body('purpose').optional({ nullable: true }).isString(), body('notes').optional({ nullable: true }).isString(), validateRequest, controller.updateAssignment);
router.post('/assignments/:id/return', authMiddleware, requirePermission('resource.return'), id(), body('condition').optional().isIn(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']), validateRequest, controller.returnAssignment);

router.post('/resources/:id/movements', authMiddleware, requirePermission('resource.transfer'), id(), body('roomId').optional({ nullable: true, checkFalsy: true }).isUUID(), body('departmentId').optional({ nullable: true, checkFalsy: true }).isUUID(), body('reason').trim().isLength({ min: 2, max: 500 }), body('notes').optional({ nullable: true }).isLength({ max: 2000 }), validateRequest, controller.createMovement);
router.get('/resources/:id/movements', authMiddleware, requirePermission('resource.view'), id(), validateRequest, controller.listMovements);
router.get('/resource-movements', authMiddleware, requirePermission('resource.view'), query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), validateRequest, controller.listMovements);

router.get('/inventory', authMiddleware, requirePermission('inventory.view'), validateRequest, controller.listStock);
router.post('/inventory/stock-in', authMiddleware, requirePermission('inventory.stock_in'), body('resourceId').isUUID(), body('quantity').isFloat({ gt: 0 }), body('reason').trim().isLength({ min: 2, max: 500 }), body('notes').optional({ nullable: true }).isLength({ max: 2000 }), validateRequest, (req, res) => controller.createTransaction({ ...req, body: { ...req.body, transactionType: 'STOCK_IN' } }, res));
router.post('/inventory/stock-out', authMiddleware, requirePermission('inventory.stock_out'), body('resourceId').isUUID(), body('quantity').isFloat({ gt: 0 }), body('reason').trim().isLength({ min: 2, max: 500 }), body('notes').optional({ nullable: true }).isLength({ max: 2000 }), validateRequest, (req, res) => controller.createTransaction({ ...req, body: { ...req.body, transactionType: 'STOCK_OUT' } }, res));
router.get('/inventory/transactions', authMiddleware, requirePermission('inventory.view'), query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), validateRequest, controller.listTransactions);
router.get('/inventory/low-stock', authMiddleware, requirePermission('inventory.view'), validateRequest, controller.lowStock);
router.put('/inventory/:resourceId/minimum', authMiddleware, requirePermission('inventory.stock_in'), id('resourceId'), body('minimumStockLevel').isFloat({ min: 0 }), validateRequest, controller.updateMinimumStock);

router.get('/dashboard/resources-overview', authMiddleware, requirePermission('resource.view'), controller.dashboard);
router.get('/dashboard/resource-statistics', authMiddleware, requirePermission('resource.view'), controller.dashboard);

module.exports = router;
