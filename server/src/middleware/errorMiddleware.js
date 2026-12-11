const { sendError } = require('../utils/responseHandler');

function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) {
    console.error(error);
  }
  const message = status >= 500
    ? (process.env.NODE_ENV !== 'production' && error.message
      ? error.message
      : 'An unexpected error occurred')
    : error.message;
  return sendError(
    res,
    status,
    error.code || 'INTERNAL_SERVER_ERROR',
    message,
  );
}

module.exports = errorMiddleware;