const { body, param } = require('express-validator');

const passwordRules = [
  body('password')
    .isLength({ min: 12, max: 128 })
    .withMessage('Password must be 12-128 characters')
    .matches(/[a-z]/).withMessage('Password must include a lowercase letter')
    .matches(/[A-Z]/).withMessage('Password must include an uppercase letter')
    .matches(/\d/).withMessage('Password must include a number')
    .matches(/[^A-Za-z0-9]/).withMessage('Password must include a symbol'),
];

const registrationRules = [
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Enter your full name'),
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
  body('phone').optional({ checkFalsy: true }).trim().isMobilePhone('any').withMessage('Enter a valid phone number'),
  ...passwordRules,
  body('confirmPassword').custom((value, { req }) => value === req.body.password).withMessage('Passwords do not match'),
  body('departmentId').optional({ checkFalsy: true }).isUUID().withMessage('Select a valid department'),
  body('campusId').optional({ checkFalsy: true }).isUUID().withMessage('Select a valid campus'),
  body('roleSpecific').optional().isObject().withMessage('Role-specific information is invalid'),
  body('role').optional().isIn([
    'super_admin',
    'campus_admin',
    'department_head',
    'resource_manager',
    'lecturer',
    'student',
    'maintenance_technician',
    'security_officer',
  ]).withMessage('Select a valid account type'),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 128 }).withMessage('Password is required and must be 128 characters or fewer'),
];

const forgotPasswordRules = [
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
];

const resetPasswordRules = [
  body('token').isString().isLength({ min: 64, max: 64 }).withMessage('Reset token is invalid'),
  ...passwordRules,
  body('confirmPassword').custom((value, { req }) => value === req.body.password).withMessage('Passwords do not match'),
];

module.exports = { registrationRules, loginRules, forgotPasswordRules, resetPasswordRules };