const { sendSuccess } = require('../../utils/responseHandler');
const service = require('./departmentHead.service');

module.exports = {
  overview: async (req, res) => sendSuccess(res, 200, await service.overview(req.user), 'Department overview loaded'),
  members: async (req, res) => sendSuccess(res, 200, { members: await service.members(req.user, req.query) }, 'Department members loaded'),
  member: async (req, res) => sendSuccess(res, 200, { member: await service.memberProfile(req.user, req.params.id) }, 'Department member loaded'),
  resources: async (req, res) => sendSuccess(res, 200, { resources: await service.resources(req.user, req.query) }, 'Department resources loaded'),
  resourceHistory: async (req, res) => sendSuccess(res, 200, await service.resourceHistory(req.user, req.params.id), 'Resource history loaded'),
  resourceRequests: async (req, res) => sendSuccess(res, 200, { requests: await service.resourceRequests(req.user, req.query) }, 'Resource requests loaded'),
  createResourceRequest: async (req, res) => sendSuccess(res, 201, { request: await service.createResourceRequest(req.user, req.body) }, 'Resource request submitted'),
  cancelResourceRequest: async (req, res) => { await service.cancelResourceRequest(req.user, req.params.id); sendSuccess(res, 200, {}, 'Resource request cancelled'); },
  rooms: async (req, res) => sendSuccess(res, 200, { rooms: await service.rooms(req.user, req.query) }, 'Department rooms loaded'),
  bookings: async (req, res) => sendSuccess(res, 200, { bookings: await service.bookings(req.user, req.query) }, 'Bookings loaded'),
  createBooking: async (req, res) => sendSuccess(res, 201, { booking: await service.createBooking(req.user, req.body) }, 'Booking request submitted'),
  cancelBooking: async (req, res) => { await service.cancelBooking(req.user, req.params.id); sendSuccess(res, 200, {}, 'Booking cancelled'); },
  maintenance: async (req, res) => sendSuccess(res, 200, { maintenance: await service.maintenance(req.user, req.query) }, 'Maintenance requests loaded'),
  createMaintenance: async (req, res) => sendSuccess(res, 201, { request: await service.createMaintenance(req.user, req.body) }, 'Maintenance request submitted'),
  reports: async (req, res) => sendSuccess(res, 200, { reports: await service.reports(req.user) }, 'Department reports loaded'),
};
