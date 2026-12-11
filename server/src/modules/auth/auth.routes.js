const { Router } = require('express');
const controller = require('./auth.controller');
const validateRequest = require('../../middleware/validateRequest');
const verifyRequestOrigin = require('../../middleware/originMiddleware');
const authMiddleware = require('../../middleware/authMiddleware');
const {
  authRateLimit,
  passwordResetRateLimit,
  refreshRateLimit,
} = require('../../middleware/rateLimitMiddleware');
const {
  registrationRules,
  loginRules,
  forgotPasswordRules,
  resetPasswordRules,
} = require('./auth.validation');

const router = Router();

router.get('/registration-options', controller.registrationOptions);
router.get('/registration-status', controller.registrationStatus);
router.post('/register', authRateLimit, registrationRules, validateRequest, controller.register);
router.post('/login', authRateLimit, loginRules, validateRequest, controller.login);
router.post('/logout', verifyRequestOrigin, controller.logout);
router.get('/me', authMiddleware, controller.me);
router.post('/refresh', verifyRequestOrigin, refreshRateLimit, controller.refresh);
router.post('/forgot-password', passwordResetRateLimit, forgotPasswordRules, validateRequest, controller.forgotPassword);
router.post('/reset-password', passwordResetRateLimit, resetPasswordRules, validateRequest, controller.resetPassword);

module.exports = router;