const path = require('node:path');
const { randomBytes } = require('node:crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const configuredClientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
let clientUrl;
try {
  const parsedClientUrl = new URL(configuredClientUrl);
  if (!['http:', 'https:'].includes(parsedClientUrl.protocol) || parsedClientUrl.pathname !== '/') {
    throw new Error();
  }
  if (nodeEnv === 'production' && parsedClientUrl.protocol !== 'https:') {
    throw new Error();
  }
  clientUrl = parsedClientUrl.origin;
} catch {
  throw new Error('CLIENT_URL must be an origin using HTTP in development or HTTPS in production');
}

function secret(name) {
  const value = process.env[name];
  if (value) {
    if (nodeEnv === 'production') {
      if (value.length < 32) {
        throw new Error(`${name} must be at least 32 characters in production`);
      }
      if (/^(replace|change|example|your[-_])/i.test(value)) {
        throw new Error(`${name} must be replaced with a unique random secret in production`);
      }
    }
    return value;
  }
  if (nodeEnv === 'production') {
    throw new Error(`${name} is required in production`);
  }
  return randomBytes(48).toString('hex');
}

const config = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  clientUrl,
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  accessSecret: secret('JWT_ACCESS_SECRET'),
  refreshSecret: secret('JWT_REFRESH_SECRET'),
  accessTokenTtl: process.env.JWT_ACCESS_TTL || '15m',
  refreshTokenDays: Number(process.env.JWT_REFRESH_DAYS || 7),
  resetTokenMinutes: Number(process.env.PASSWORD_RESET_MINUTES || 30),
  frontendUrl: clientUrl,
  email: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.EMAIL_FROM || 'Campus Resource Management <no-reply@localhost>',
  },
};

if (config.accessSecret === config.refreshSecret) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values');
}
if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
  throw new Error('PORT must be a valid TCP port');
}
if (!Number.isInteger(config.refreshTokenDays) || config.refreshTokenDays < 1) {
  throw new Error('JWT_REFRESH_DAYS must be a positive integer');
}
if (!Number.isInteger(config.resetTokenMinutes) || config.resetTokenMinutes < 1) {
  throw new Error('PASSWORD_RESET_MINUTES must be a positive integer');
}
if (!Number.isInteger(config.email.port) || config.email.port < 1 || config.email.port > 65535) {
  throw new Error('SMTP_PORT must be a valid TCP port');
}
if (!['strict', 'lax', 'none'].includes(config.cookieSameSite)) {
  throw new Error('COOKIE_SAME_SITE must be strict, lax, or none');
}
if (config.cookieSameSite === 'none' && nodeEnv !== 'production') {
  throw new Error('COOKIE_SAME_SITE=none requires HTTPS and is only supported in production');
}
if (nodeEnv === 'production' && !config.email.host) {
  throw new Error('SMTP_HOST is required in production so password reset email can be delivered');
}
if (nodeEnv === 'production' && (!config.email.user || !config.email.password)) {
  throw new Error('SMTP_USER and SMTP_PASSWORD are required in production');
}

module.exports = config;