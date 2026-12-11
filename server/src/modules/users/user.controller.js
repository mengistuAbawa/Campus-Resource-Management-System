const userService = require('./user.service');
const { sendSuccess } = require('../../utils/responseHandler');

async function list(req, res) {
  const limit = Math.min(Number(req.query.limit) || 25, 100);
  const offset = Number(req.query.offset) || 0;
  const users = await userService.listUsers({
    search: req.query.search,
    status: req.query.status,
    role: req.query.role,
    actor: req.user,
    limit,
    offset,
  });
  return sendSuccess(res, 200, { users, pagination: { limit, offset } }, 'Users loaded');
}

async function getById(req, res) {
  const user = await userService.getUser(req.params.id);
  if (req.user.id !== user.id && !['super_admin', 'campus_admin'].includes(req.user.role)) {
    return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You cannot view this account' } });
  }
  return sendSuccess(res, 200, { user }, 'User loaded');
}

async function update(req, res) {
  const user = await userService.updateUser(req.params.id, req.user, req.body);
  return sendSuccess(res, 200, { user }, 'User updated');
}

async function updateStatus(req, res) {
  const user = await userService.updateStatus(req.params.id, req.user, req.body.status, req.body.reason);
  return sendSuccess(res, 200, { user }, 'Account status updated');
}

module.exports = { list, getById, update, updateStatus };