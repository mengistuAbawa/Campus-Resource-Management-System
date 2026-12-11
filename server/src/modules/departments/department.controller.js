const { sendSuccess } = require('../../utils/responseHandler');
const service = require('./department.service');

async function listPublic(req, res) {
  const departments = await service.listPublicDepartments(req.query.campusId);
  return sendSuccess(res, 200, { departments }, 'Departments loaded');
}

async function list(req, res) {
  const result = await service.listDepartments(req.user, req.query);
  return sendSuccess(res, 200, { departments: result.rows, pagination: result.pagination }, 'Departments loaded');
}

async function getById(req, res) {
  const department = await service.getDepartment(req.params.id, req.user);
  return sendSuccess(res, 200, { department }, 'Department loaded');
}

async function create(req, res) {
  const department = await service.createDepartment(req.body, req.user);
  return sendSuccess(res, 201, { department }, 'Department created');
}

async function update(req, res) {
  const department = await service.updateDepartment(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { department }, 'Department updated');
}

async function updateStatus(req, res) {
  const department = await service.updateDepartment(req.params.id, { status: req.body.status }, req.user, true);
  return sendSuccess(res, 200, { department }, 'Department status updated');
}

async function remove(req, res) {
  const department = await service.deleteDepartment(req.params.id, req.user);
  return sendSuccess(res, 200, { department }, 'Department deleted');
}

async function listRooms(req, res) {
  const result = await service.listDepartmentRooms(req.params.id, req.user, req.query);
  return sendSuccess(res, 200, { rooms: result.rows, pagination: result.pagination }, 'Department rooms loaded');
}

module.exports = { listPublic, list, getById, create, update, updateStatus, remove, listRooms };
