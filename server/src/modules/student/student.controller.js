const { sendSuccess } = require('../../utils/responseHandler');
const service = require('./student.service');

module.exports = {
  dashboard: async (req, res) => sendSuccess(res, 200, { statistics: await service.dashboard(req.user) }, 'Student dashboard loaded'),
  resources: async (req, res) => { const result = await service.resources(req.user, req.query); sendSuccess(res, 200, { resources: result.rows, pagination: result.pagination }, 'Resources loaded'); },
  facilities: async (req, res) => { const result = await service.facilities(req.user, req.query); sendSuccess(res, 200, { facilities: result.rows, pagination: result.pagination }, 'Facilities loaded'); },
  rooms: async (req, res) => { const result = await service.rooms(req.user, req.query); sendSuccess(res, 200, { rooms: result.rows, pagination: result.pagination }, 'Rooms loaded'); },
  bookings: async (req, res) => { const result = await service.bookings(req.user, req.query); sendSuccess(res, 200, { bookings: result.rows, pagination: result.pagination }, 'Bookings loaded'); },
  createBooking: async (req, res) => sendSuccess(res, 201, { booking: await service.createBooking(req.user, req.body) }, 'Booking request submitted'),
  cancelBooking: async (req, res) => { await service.cancelBooking(req.user, req.params.id); sendSuccess(res, 200, {}, 'Booking cancelled'); },
  assignments: async (req, res) => sendSuccess(res, 200, { assignments: await service.assignments(req.user) }, 'Assigned resources loaded'),
  notifications: async (req, res) => sendSuccess(res, 200, { notifications: await service.notifications(req.user, req.query) }, 'Notifications loaded'),
  categories: async (req, res) => sendSuccess(res, 200, { categories: await service.resourceCategories(req.user) }, 'Resource categories loaded'),
};
