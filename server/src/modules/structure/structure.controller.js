const { sendSuccess } = require('../../utils/responseHandler');
const service = require('./structure.service');

async function listCampuses(req, res) {
  const result = await service.listCampuses(req.user, req.query);
  return sendSuccess(res, 200, { campuses: result.rows, pagination: result.pagination }, 'Campuses loaded');
}

async function getCampus(req, res) {
  const campus = await service.getCampus(req.params.id, req.user);
  return sendSuccess(res, 200, { campus }, 'Campus loaded');
}

async function createCampus(req, res) {
  const campus = await service.createCampus(req.body, req.user);
  return sendSuccess(res, 201, { campus }, 'Campus created');
}

async function updateCampus(req, res) {
  const campus = await service.updateCampus(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { campus }, 'Campus updated');
}

async function updateCampusStatus(req, res) {
  const campus = await service.updateCampus(req.params.id, { status: req.body.status }, req.user, true);
  return sendSuccess(res, 200, { campus }, 'Campus status updated');
}

async function deleteCampus(req, res) {
  const campus = await service.deleteCampus(req.params.id, req.user);
  return sendSuccess(res, 200, { campus }, 'Campus deleted');
}

async function campusStructure(req, res) {
  const campus = await service.getCampusStructure(req.params.id, req.user);
  return sendSuccess(res, 200, { campus }, 'Campus structure loaded');
}

async function listBuildings(req, res) {
  const result = await service.listBuildings(req.user, req.query);
  return sendSuccess(res, 200, { buildings: result.rows, pagination: result.pagination }, 'Buildings loaded');
}

async function getBuilding(req, res) {
  const building = await service.getBuilding(req.params.id, req.user);
  return sendSuccess(res, 200, { building }, 'Building loaded');
}

async function createBuilding(req, res) {
  const building = await service.createBuilding(req.body, req.user);
  return sendSuccess(res, 201, { building }, 'Building created');
}

async function updateBuilding(req, res) {
  const building = await service.updateBuilding(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { building }, 'Building updated');
}

async function updateBuildingStatus(req, res) {
  const building = await service.updateBuilding(req.params.id, { status: req.body.status }, req.user, true);
  return sendSuccess(res, 200, { building }, 'Building status updated');
}

async function deleteBuilding(req, res) {
  const building = await service.deleteBuilding(req.params.id, req.user);
  return sendSuccess(res, 200, { building }, 'Building deleted');
}

async function buildingStructure(req, res) {
  const building = await service.getBuildingStructure(req.params.id, req.user);
  return sendSuccess(res, 200, { building }, 'Building structure loaded');
}

async function listFloors(req, res) {
  const result = await service.listFloors(req.params.buildingId, req.user, req.query);
  return sendSuccess(res, 200, { floors: result.rows, pagination: result.pagination }, 'Floors loaded');
}

async function getFloor(req, res) {
  const floor = await service.getFloor(req.params.id, req.user);
  return sendSuccess(res, 200, { floor }, 'Floor loaded');
}

async function createFloor(req, res) {
  const floor = await service.createFloor(req.params.buildingId, req.body, req.user);
  return sendSuccess(res, 201, { floor }, 'Floor created');
}

async function updateFloor(req, res) {
  const floor = await service.updateFloor(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { floor }, 'Floor updated');
}

async function deleteFloor(req, res) {
  const floor = await service.deleteFloor(req.params.id, req.user);
  return sendSuccess(res, 200, { floor }, 'Floor deleted');
}

async function listRooms(req, res) {
  const result = await service.listRooms(req.user, req.query);
  return sendSuccess(res, 200, { rooms: result.rows, pagination: result.pagination }, 'Rooms loaded');
}

async function getRoom(req, res) {
  const room = await service.getRoom(req.params.id, req.user);
  return sendSuccess(res, 200, { room }, 'Room loaded');
}

async function createRoom(req, res) {
  const room = await service.createRoom(req.params.floorId, req.body, req.user);
  return sendSuccess(res, 201, { room }, 'Room created');
}

async function updateRoom(req, res) {
  const room = await service.updateRoom(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, { room }, 'Room updated');
}

async function updateRoomStatus(req, res) {
  const room = await service.updateRoom(req.params.id, { status: req.body.status }, req.user, true);
  return sendSuccess(res, 200, { room }, 'Room status updated');
}

async function deleteRoom(req, res) {
  const room = await service.deleteRoom(req.params.id, req.user);
  return sendSuccess(res, 200, { room }, 'Room deleted');
}

async function campusOverview(req, res) {
  const overview = await service.getCampusOverview(req.user);
  return sendSuccess(res, 200, { overview }, 'Campus overview loaded');
}

module.exports = {
  listCampuses, getCampus, createCampus, updateCampus, updateCampusStatus, deleteCampus, campusStructure,
  listBuildings, getBuilding, createBuilding, updateBuilding, updateBuildingStatus, deleteBuilding, buildingStructure,
  listFloors, getFloor, createFloor, updateFloor, deleteFloor,
  listRooms, getRoom, createRoom, updateRoom, updateRoomStatus, deleteRoom, campusOverview,
};
