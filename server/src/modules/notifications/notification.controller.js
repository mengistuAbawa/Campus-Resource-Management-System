const notificationService = require('./notification.service');
const { sendSuccess } = require('../../utils/responseHandler');

async function list(req, res) {
  const notifications = await notificationService.listForUser(req.user.id);
  return sendSuccess(res, 200, { notifications }, 'Notifications loaded');
}

async function markRead(req, res) {
  const notification = await notificationService.markRead(req.user.id, req.params.id);
  return sendSuccess(res, 200, { notification }, 'Notification marked as read');
}

module.exports = { list, markRead };
