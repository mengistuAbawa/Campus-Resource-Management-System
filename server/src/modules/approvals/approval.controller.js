const approvalService = require('./approval.service');
const { sendSuccess } = require('../../utils/responseHandler');

async function listPending(req, res) {
  const approvals = await approvalService.listPending(req.user);
  return sendSuccess(res, 200, { approvals }, 'Pending approvals loaded');
}

async function approve(req, res) {
  const result = await approvalService.decide(req.params.id, req.user, 'APPROVED');
  return sendSuccess(res, 200, result, 'Account approved');
}

async function reject(req, res) {
  const result = await approvalService.decide(req.params.id, req.user, 'REJECTED', req.body.reason);
  return sendSuccess(res, 200, result, 'Account rejected');
}

async function listHistory(req, res) {
  const history = await approvalService.listHistory(req.user);
  return sendSuccess(res, 200, { history }, 'Approval history loaded');
}

module.exports = { listPending, listHistory, approve, reject };