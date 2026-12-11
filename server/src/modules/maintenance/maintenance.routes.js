const { Router }=require('express');
const {body,param,query}=require('express-validator');
const auth=require('../../middleware/authMiddleware');
const requireRole=require('../../middleware/roleMiddleware');
const validate=require('../../middleware/validateRequest');
const controller=require('./maintenance.controller');
const router=Router();
const technician=[auth,requireRole('maintenance_technician')];

router.get('/dashboard',...technician,controller.dashboard);
router.get('/tasks',...technician,query('status').optional().isIn(['PENDING','ASSIGNED','IN_PROGRESS','COMPLETED','CANCELLED']),query('priority').optional().isIn(['LOW','MEDIUM','HIGH','URGENT']),validate,controller.tasks);
router.get('/requests',...technician,controller.requests);
router.post('/reports',...technician,body('resourceId').isUUID(),body('title').trim().isLength({min:3,max:150}),body('description').trim().isLength({min:5,max:2000}),body('priority').optional().isIn(['LOW','MEDIUM','HIGH','URGENT']),body('dueAt').optional({nullable:true}).isISO8601(),body('assignToMe').optional().isBoolean(),validate,controller.createReport);
router.patch('/tasks/:id',...technician,param('id').isUUID(),body('action').isIn(['ACCEPT','START','UPDATE','COMPLETE']),body('priority').optional().isIn(['LOW','MEDIUM','HIGH','URGENT']),body('finalCondition').optional().isIn(['NEW','GOOD','FAIR','POOR','DAMAGED']),validate,controller.updateTask);
router.get('/history',...technician,query('resourceId').optional().isUUID(),validate,controller.history);
module.exports=router;
