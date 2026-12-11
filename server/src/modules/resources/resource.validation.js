const { body, param, query } = require('express-validator');

const uuid = (field, label = field) => param(field).isUUID().withMessage(`Invalid ${label}`);
const optionalUuid = (field) => body(field).optional({ nullable: true, checkFalsy: true }).isUUID();
const optionalText = (field, max = 2000) => body(field).optional({ nullable: true, checkFalsy: true }).isString().isLength({ max });
const statusValues = ['AVAILABLE', 'ASSIGNED', 'MAINTENANCE', 'RETIRED', 'INACTIVE'];
const resourceTypes = ['EQUIPMENT', 'VEHICLE', 'INVENTORY', 'OTHER'];

function categoryFields(partial = false) {
  const fields = [
    body('name').trim().isLength({ min: 2, max: 150 }),
    body('code').trim().matches(/^[A-Za-z0-9._-]{2,30}$/),
    body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('parentId').optional({ nullable: true, checkFalsy: true }).isUUID(),
    body('resourceType').optional().isIn(resourceTypes),
    body('isActive').optional().isBoolean(),
  ];
  return partial ? fields.map((field) => field.optional()) : fields;
}

function resourceFields(partial = false) {
  const fields = [
    body('categoryId').isUUID(),
    body('name').trim().isLength({ min: 2, max: 150 }),
    body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('assetTag').trim().isLength({ min: 1, max: 100 }),
    body('serialNumber').optional({ nullable: true, checkFalsy: true }).isLength({ max: 100 }),
    body('resourceType').isIn(resourceTypes),
    body('status').optional().isIn(statusValues),
    body('conditionStatus').optional().isIn(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']),
    body('campusId').isUUID(),
    optionalUuid('departmentId'),
    optionalUuid('roomId'),
    optionalText('manufacturer', 150),
    optionalText('model', 150),
    body('purchaseDate').optional({ nullable: true, checkFalsy: true }).isISO8601().toDate(),
    body('purchaseCost').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
    body('warrantyExpiry').optional({ nullable: true, checkFalsy: true }).isISO8601().toDate(),
    optionalText('supplier', 150),
    optionalText('notes'),
    body('equipmentDetails').optional({ nullable: true }).isObject(),
    body('vehicleDetails').optional({ nullable: true }).isObject(),
  ];
  return partial ? fields.map((field) => field.optional()) : fields;
}

const listValidators = [
  query('search').optional().trim().isLength({ max: 100 }),
  query('categoryId').optional().isUUID(),
  query('campusId').optional().isUUID(),
  query('departmentId').optional().isUUID(),
  query('roomId').optional().isUUID(),
  query('status').optional().isIn(statusValues),
  query('resourceType').optional().isIn(resourceTypes),
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sortBy').optional().isIn(['name', 'assetTag', 'createdAt']),
  query('sortOrder').optional().isIn(['asc', 'desc']),
];

const assignmentValidators = [
  body('resourceId').isUUID(),
  body('assignedTo').isUUID(),
  body('departmentId').optional({ nullable: true, checkFalsy: true }).isUUID(),
  body('purpose').optional({ nullable: true }).isString().isLength({ max: 2000 }),
  body('expectedReturnAt').optional({ nullable: true, checkFalsy: true }).isISO8601().toDate(),
  body('notes').optional({ nullable: true }).isString().isLength({ max: 2000 }),
];

const movementValidators = [
  body('resourceId').isUUID(),
  body('toCampusId').isUUID(),
  optionalUuid('toDepartmentId'),
  optionalUuid('toRoomId'),
  body('movementType').optional().isIn(['TRANSFER', 'RETURN', 'DEPLOYMENT', 'RELOCATION']),
  body('reason').optional({ nullable: true }).isString().isLength({ max: 2000 }),
];

const inventoryValidators = [
  body('resourceId').isUUID(),
  body('transactionType').isIn(['RECEIVE', 'ISSUE', 'ADJUST', 'RETURN', 'TRANSFER', 'DAMAGED', 'LOST']),
  body('quantity').isFloat({ gt: 0 }),
  body('unitCost').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('reference').optional({ nullable: true }).isString().isLength({ max: 150 }),
  body('notes').optional({ nullable: true }).isString().isLength({ max: 2000 }),
];

module.exports = {
  uuid,
  categoryFields,
  resourceFields,
  listValidators,
  assignmentValidators,
  movementValidators,
  inventoryValidators,
};
