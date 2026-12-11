const { sendSuccess } = require('../../utils/responseHandler');
const service = require('./resource.service');

async function listCategories(req, res) {
  const result = await service.listCategories(req.user, req.query);
  return sendSuccess(res, 200, { categories: result.rows, pagination: result.pagination }, 'Resource categories loaded');
}

async function getCategory(req, res) {
  const category = await service.getCategory(req.params.id);
  return sendSuccess(res, 200, { category }, 'Resource category loaded');
}

async function createCategory(req, res) {
  const category = await service.createCategory(req.body, req.user);
  return sendSuccess(res, 201, { category }, 'Resource category created');
}

async function updateCategory(req, res) {
  const category = await service.updateCategory(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { category }, 'Resource category updated');
}

async function removeCategory(req, res) {
  const category = await service.deleteCategory(req.params.id, req.user);
  return sendSuccess(res, 200, { category }, 'Resource category deleted');
}

async function list(req, res) {
  const result = await service.listResources(req.user, req.query);
  return sendSuccess(res, 200, { resources: result.rows, pagination: result.pagination }, 'Resources loaded');
}

async function getById(req, res) {
  const resource = await service.getResource(req.params.id, req.user);
  return sendSuccess(res, 200, { resource }, 'Resource loaded');
}

async function create(req, res) {
  const resource = await service.createResource(req.body, req.user);
  return sendSuccess(res, 201, { resource }, 'Resource created');
}

async function update(req, res) {
  const resource = await service.updateResource(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { resource }, 'Resource updated');
}

async function updateStatus(req, res) {
  const resource = await service.updateResourceStatus(req.params.id, req.body.status, req.user);
  return sendSuccess(res, 200, { resource }, 'Resource status updated');
}

async function remove(req, res) {
  const resource = await service.deleteResource(req.params.id, req.user);
  return sendSuccess(res, 200, { resource }, 'Resource deleted');
}

async function createAssignment(req, res) {
  const fields = { ...req.body, resourceId: req.params.id || req.body.resourceId };
  const assignment = await service.createAssignment(fields, req.user);
  return sendSuccess(res, 201, { assignment }, 'Resource assignment created');
}

async function listAssignments(req, res) {
  const result = await service.listAssignments(req.user, req.query, req.params.id);
  return sendSuccess(res, 200, { assignments: result.rows, pagination: result.pagination }, 'Resource assignments loaded');
}

async function getAssignment(req, res) {
  const assignment = await service.getAssignment(req.params.id, req.user);
  return sendSuccess(res, 200, { assignment }, 'Resource assignment loaded');
}

async function updateAssignment(req, res) {
  const assignment = await service.updateAssignment(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { assignment }, 'Resource assignment updated');
}

async function returnAssignment(req, res) {
  const assignment = await service.returnAssignment(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { assignment }, 'Resource assignment returned');
}

async function createMovement(req, res) {
  const fields = { ...req.body, resourceId: req.params.id || req.body.resourceId };
  const movement = await service.createMovement(fields, req.user);
  return sendSuccess(res, 201, { movement }, 'Resource movement recorded');
}

async function listMovements(req, res) {
  const result = await service.listMovements(req.user, req.query, req.params.id);
  return sendSuccess(res, 200, { movements: result.rows, pagination: result.pagination }, 'Resource movements loaded');
}

async function createImage(req, res) {
  const image = await service.createImage(req.params.id, req.body, req.user);
  return sendSuccess(res, 201, { image }, 'Resource image added');
}

async function removeImage(req, res) {
  const image = await service.deleteImage(req.params.imageId, req.user);
  return sendSuccess(res, 200, { image }, 'Resource image deleted');
}

async function listStock(req, res) {
  const result = await service.listInventoryStock(req.user, req.query);
  return sendSuccess(res, 200, { stock: result.rows, inventory: result.rows, pagination: result.pagination }, 'Inventory stock loaded');
}

async function listTransactions(req, res) {
  const result = await service.listInventoryTransactions(req.user, req.query);
  return sendSuccess(res, 200, { transactions: result.rows, pagination: result.pagination }, 'Inventory transactions loaded');
}

async function createTransaction(req, res) {
  const transaction = await service.createInventoryTransaction(req.body, req.user);
  return sendSuccess(res, 201, { transaction }, 'Inventory transaction recorded');
}

async function dashboard(req, res) {
  const result = await service.dashboard(req.user);
  return sendSuccess(res, 200, result, 'Resource dashboard loaded');
}

async function lowStock(req, res) {
  const rows = await service.lowStock(req.user);
  return sendSuccess(res, 200, { lowStock: rows, alerts: rows }, 'Low-stock resources loaded');
}

async function updateMinimumStock(req, res) {
  const result = await service.updateMinimumStock(req.params.resourceId, req.body.minimumStockLevel, req.user);
  return sendSuccess(res, 200, { inventory: result.rows, stock: result.rows }, 'Minimum stock level updated');
}

module.exports = {
  listCategories, getCategory, createCategory, updateCategory, removeCategory,
  list, getById, create, update, updateStatus, remove,
  createAssignment, listAssignments, returnAssignment,
  getAssignment, updateAssignment,
  createMovement, listMovements, createImage, removeImage,
  listStock, listTransactions, createTransaction, dashboard,
  lowStock, updateMinimumStock,
};
