const {Router}=require('express');
const {body,param,query}=require('express-validator');
const auth=require('../../middleware/authMiddleware');
const requireRole=require('../../middleware/roleMiddleware');
const validate=require('../../middleware/validateRequest');
const controller=require('./security.controller');
const router=Router();
const officer=[auth,requireRole('security_officer')];

router.get('/dashboard',...officer,controller.dashboard);
router.get('/reservations',...officer,query('status').optional().isIn(['PENDING','APPROVED','REJECTED','COMPLETED','CANCELLED']),query('search').optional().trim().isLength({max:100}),query('today').optional().isBoolean(),validate,controller.bookings);
router.post('/reservations/:id/check-in',...officer,param('id').isUUID(),validate,controller.checkIn);
router.post('/reservations/:id/check-out',...officer,param('id').isUUID(),validate,controller.checkOut);
router.get('/access-logs',...officer,query('search').optional().trim().isLength({max:100}),validate,controller.accessLogs);
router.get('/incidents',...officer,query('status').optional().isIn(['SUBMITTED','INVESTIGATING','RESOLVED','CLOSED']),validate,controller.incidents);
router.post('/incidents',...officer,body('roomId').optional({nullable:true}).isUUID(),body('incidentType').trim().isLength({min:3,max:50}),body('location').trim().isLength({min:3,max:500}),body('incidentAt').optional().isISO8601(),body('description').trim().isLength({min:5,max:2000}),body('evidencePath').optional({nullable:true}).isLength({max:500}),validate,controller.createIncident);
module.exports=router;
