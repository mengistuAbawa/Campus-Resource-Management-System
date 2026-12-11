const {sendSuccess}=require('../../utils/responseHandler');
const service=require('./security.service');
module.exports={
 dashboard:async(req,res)=>sendSuccess(res,200,{statistics:await service.dashboard(req.user)},'Security dashboard loaded'),
 bookings:async(req,res)=>{const r=await service.bookings(req.user,req.query);sendSuccess(res,200,{bookings:r.rows,pagination:r.pagination},'Reservations loaded');},
 checkIn:async(req,res)=>{await service.checkIn(req.user,req.params.id);sendSuccess(res,200,{},'Reservation checked in');},
 checkOut:async(req,res)=>{await service.checkOut(req.user,req.params.id);sendSuccess(res,200,{},'Reservation checked out');},
 accessLogs:async(req,res)=>sendSuccess(res,200,{logs:await service.accessLogs(req.user,req.query)},'Access logs loaded'),
 incidents:async(req,res)=>sendSuccess(res,200,{incidents:await service.incidents(req.user,req.query)},'Incidents loaded'),
 createIncident:async(req,res)=>sendSuccess(res,201,{incident:await service.createIncident(req.user,req.body)},'Incident reported'),
};
