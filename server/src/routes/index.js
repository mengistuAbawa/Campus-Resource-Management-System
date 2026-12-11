const { Router } = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const userRoutes = require('../modules/users/user.routes');
const approvalRoutes = require('../modules/approvals/approval.routes');
const departmentRoutes = require('../modules/departments/department.routes');
const notificationRoutes = require('../modules/notifications/notification.routes');
const structureRoutes = require('../modules/structure/structure.routes');
const resourceRoutes = require('../modules/resources/resource.routes');
const adminRoutes = require('../modules/admin/admin.routes');
const departmentHeadRoutes = require('../modules/department-head/departmentHead.routes');
const studentRoutes = require('../modules/student/student.routes');
const maintenanceRoutes = require('../modules/maintenance/maintenance.routes');
const securityRoutes = require('../modules/security/security.routes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/approvals', approvalRoutes);
router.use('/departments', departmentRoutes);
router.use('/notifications', notificationRoutes);
router.use('/', resourceRoutes);
router.use('/', adminRoutes);
router.use('/', structureRoutes);
router.use('/department-head', departmentHeadRoutes);
router.use('/student', studentRoutes);
router.use('/maintenance', maintenanceRoutes);
router.use('/security', securityRoutes);

module.exports = router;