const { Router } = require('express');
const { param } = require('express-validator');
const authMiddleware = require('../../middleware/authMiddleware');
const validateRequest = require('../../middleware/validateRequest');
const controller = require('./notification.controller');

const router = Router();

router.use(authMiddleware);
router.get('/', controller.list);
router.patch('/:id/read', param('id').isUUID().withMessage('Invalid notification id'), validateRequest, controller.markRead);

module.exports = router;
