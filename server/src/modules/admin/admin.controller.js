const { sendSuccess } = require('../../utils/responseHandler');
const service = require('./admin.service');

async function overview(req, res) {
  return sendSuccess(res, 200, { overview: await service.superAdminOverview() }, 'Super Admin overview loaded');
}

async function auditLogs(req, res) {
  const result = await service.listAuditLogs(req.query);
  return sendSuccess(res, 200, { auditLogs: result.rows, pagination: result.pagination }, 'Audit logs loaded');
}

async function roles(req, res) {
  return sendSuccess(res, 200, await service.listRolesAndPermissions(), 'Roles and permissions loaded');
}

async function updateRolePermissions(req, res) {
  const result = await service.updateRolePermissions(req.params.roleCode, req.body.permissionCodes || [], req.user);
  return sendSuccess(res, 200, { role: result }, 'Role permissions updated');
}

module.exports = { overview, auditLogs, roles, updateRolePermissions };
