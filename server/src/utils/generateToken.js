const { randomBytes, createHmac } = require('node:crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/environment');

function generateAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    config.accessSecret,
    {
      algorithm: 'HS256',
      expiresIn: config.accessTokenTtl,
      issuer: 'crms-api',
      audience: 'crms-client',
    },
  );
}

function generateOpaqueToken() {
  return randomBytes(48).toString('base64url');
}

function hashToken(token) {
  return createHmac('sha256', config.refreshSecret).update(token).digest('hex');
}

module.exports = { generateAccessToken, generateOpaqueToken, hashToken };