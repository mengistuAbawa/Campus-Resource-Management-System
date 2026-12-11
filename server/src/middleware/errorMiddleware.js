const { sendError } = require('../utils/responseHandler');

function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) {
    console.error(error);
  }
  return sendError(
    res,
    status,
    error.code || 'INTERNAL_SERVER_ERROR',
    status >= 500 ? 'An unexpected error occurred' : error.message,
  );
}

module.exports = errorMiddleware;