const { Router } = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const userRoutes = require('../modules/users/user.routes');
const approvalRoutes = require('../modules/approvals/approval.routes');
const departmentRoutes = require('../modules/departments/department.routes');
const notificationRoutes = require('../modules/notifications/notification.routes');
const structureRoutes = require('../modules/structure/structure.routes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/approvals', approvalRoutes);
router.use('/departments', departmentRoutes);
router.use('/notifications', notificationRoutes);
router.use('/', structureRoutes);

module.exports = router;