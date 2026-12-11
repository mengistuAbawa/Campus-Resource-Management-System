const config = require('../config/environment');

function verifyRequestOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin && origin !== config.clientUrl) {
    return res.status(403).json({
      success: false,
      error: { code: 'INVALID_ORIGIN', message: 'This request origin is not allowed' },
    });
  }
  return next();
}

module.exports = verifyRequestOrigin;
