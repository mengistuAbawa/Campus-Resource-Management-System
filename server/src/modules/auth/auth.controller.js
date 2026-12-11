const authService = require('../../services/authService');
const config = require('../../config/environment');
const { sendSuccess } = require('../../utils/responseHandler');

const refreshCookieOptions = {
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  sameSite: config.cookieSameSite,
  path: '/api/v1/auth',
  maxAge: config.refreshTokenDays * 24 * 60 * 60 * 1000,
};

function clearRefreshCookie(res) {
  res.clearCookie('crms_refresh', {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: config.cookieSameSite,
    path: '/api/v1/auth',
  });
}

async function register(req, res) {
  const user = await authService.register(req.body);
  return sendSuccess(res, 201, { user }, 'Registration submitted for approval');
}

async function registrationOptions(req, res) {
  const options = await authService.getRegistrationOptions();
  return sendSuccess(res, 200, options, 'Registration options loaded');
}

async function registrationStatus(req, res) {
  const status = await authService.getRegistrationStatus(req.query.email);
  return sendSuccess(res, 200, { registration: status }, 'Registration status loaded');
}

async function login(req, res) {
  const session = await authService.login(req.body.email, req.body.password);
  res.cookie('crms_refresh', session.refreshToken, refreshCookieOptions);
  return sendSuccess(res, 200, { user: session.user, accessToken: session.accessToken }, 'Signed in successfully');
}

async function refresh(req, res) {
  const session = await authService.refresh(req.cookies.crms_refresh);
  res.cookie('crms_refresh', session.refreshToken, refreshCookieOptions);
  return sendSuccess(res, 200, { user: session.user, accessToken: session.accessToken }, 'Session refreshed');
}

async function logout(req, res) {
  await authService.logout(req.cookies.crms_refresh, req.user && req.user.id);
  clearRefreshCookie(res);
  return sendSuccess(res, 200, null, 'Signed out successfully');
}

async function me(req, res) {
  return sendSuccess(res, 200, { user: req.user }, 'Current user loaded');
}

async function forgotPassword(req, res) {
  await authService.forgotPassword(req.body.email);
  return sendSuccess(res, 200, null, 'If an approved account matches that email, password reset instructions will be sent');
}

async function resetPassword(req, res) {
  await authService.resetPassword(req.body.token, req.body.password);
  clearRefreshCookie(res);
  return sendSuccess(res, 200, null, 'Password reset successfully; please sign in again');
}

module.exports = { register, registrationOptions, registrationStatus, login, refresh, logout, me, forgotPassword, resetPassword };