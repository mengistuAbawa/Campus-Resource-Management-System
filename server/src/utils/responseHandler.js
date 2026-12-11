function sendSuccess(res, status, data, message) {
  return res.status(status).json({ success: true, message, data });
}

function sendError(res, status, code, message, details) {
  const body = { success: false, error: { code, message } };
  if (details) body.error.details = details;
  return res.status(status).json(body);
}

module.exports = { sendSuccess, sendError };