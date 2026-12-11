const { sendSuccess } = require('../../utils/responseHandler');
const service = require('./maintenance.service');
module.exports = {
  dashboard: async (req,res) => sendSuccess(res,200,{statistics:await service.dashboard(req.user)},'Maintenance dashboard loaded'),
  tasks: async (req,res) => { const r=await service.tasks(req.user,req.query); sendSuccess(res,200,{tasks:r.rows,pagination:r.pagination},'Maintenance tasks loaded'); },
  requests: async (req,res) => sendSuccess(res,200,{requests:await service.requests(req.user,req.query)},'Maintenance requests loaded'),
  createReport: async (req,res) => sendSuccess(res,201,{report:await service.createReport(req.user,req.body)},'Maintenance report created'),
  updateTask: async (req,res) => { await service.updateTask(req.user,req.params.id,req.body); sendSuccess(res,200,{},'Maintenance task updated'); },
  history: async (req,res) => sendSuccess(res,200,{history:await service.history(req.user,req.query)},'Maintenance history loaded'),
};
