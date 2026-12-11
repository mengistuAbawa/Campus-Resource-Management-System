const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

function requireOfficer(user) {
  if (user.role !== 'security_officer') throw new HttpError(403,'FORBIDDEN','Security Officer access is required');
  if (!user.campusId) throw new HttpError(403,'CAMPUS_NOT_ASSIGNED','No campus is assigned to this account');
  return user;
}

async function dashboard(user) {
  requireOfficer(user);
  const [today, upcoming, awaiting, checkedIn, checkedOut, incidents, alerts] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS count FROM bookings b LEFT JOIN rooms r ON r.id=b.room_id LEFT JOIN floors f ON f.id=r.floor_id LEFT JOIN buildings bd ON bd.id=f.building_id LEFT JOIN resources rs ON rs.id=b.resource_id WHERE b.status='APPROVED' AND b.start_at::date=now()::date AND (bd.campus_id=$1 OR rs.campus_id=$1)`,[user.campusId]),
    pool.query(`SELECT COUNT(*)::int AS count FROM bookings b LEFT JOIN rooms r ON r.id=b.room_id LEFT JOIN floors f ON f.id=r.floor_id LEFT JOIN buildings bd ON bd.id=f.building_id LEFT JOIN resources rs ON rs.id=b.resource_id WHERE b.status='APPROVED' AND b.start_at>now() AND (bd.campus_id=$1 OR rs.campus_id=$1)`,[user.campusId]),
    pool.query(`SELECT COUNT(*)::int AS count FROM bookings b LEFT JOIN rooms r ON r.id=b.room_id LEFT JOIN floors f ON f.id=r.floor_id LEFT JOIN buildings bd ON bd.id=f.building_id LEFT JOIN resources rs ON rs.id=b.resource_id WHERE b.status='APPROVED' AND b.start_at<=now()+interval '30 minutes' AND b.end_at>now() AND NOT EXISTS (SELECT 1 FROM facility_access_logs al WHERE al.booking_id=b.id) AND (bd.campus_id=$1 OR rs.campus_id=$1)`,[user.campusId]),
    pool.query(`SELECT COUNT(*)::int AS count FROM facility_access_logs al JOIN bookings b ON b.id=al.booking_id JOIN users u ON u.id=al.authorized_user_id WHERE al.verification_result='CHECKED_IN' AND u.campus_id=$1`,[user.campusId]),
    pool.query(`SELECT COUNT(*)::int AS count FROM facility_access_logs al JOIN bookings b ON b.id=al.booking_id JOIN users u ON u.id=al.authorized_user_id WHERE al.verification_result='CHECKED_OUT' AND u.campus_id=$1`,[user.campusId]),
    pool.query(`SELECT COUNT(*)::int AS count FROM security_incidents WHERE campus_id=$1 AND status='SUBMITTED'`,[user.campusId]),
    pool.query(`SELECT COUNT(*)::int AS count FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id WHERE b.campus_id=$1 AND r.availability_status IN ('UNAVAILABLE','MAINTENANCE','RESERVED')`,[user.campusId]),
  ]);
  return {
    todaysReservations:today.rows[0].count,
    upcomingReservations:upcoming.rows[0].count,
    awaitingVerification:awaiting.rows[0].count,
    verifiedCheckIns:checkedIn.rows[0].count,
    completedCheckOuts:checkedOut.rows[0].count,
    reportedIncidents:incidents.rows[0].count,
    activeFacilityAlerts:alerts.rows[0].count,
  };
}

function bookingScope(user) {
  return `AND (bd.campus_id=$${1} OR rs.campus_id=$${1})`;
}

async function bookings(user, query) {
  requireOfficer(user);
  const page=Number(query.page||1), limit=Math.min(Number(query.limit||20),100);
  const values=[user.campusId];
  const conditions=[`b.status=$2`];
  values.push(query.status||'APPROVED');
  if(String(query.today).toLowerCase()==='true'){
    conditions.push(`b.start_at::date=now()::date`);
  }
  if(query.search){
    values.push(`%${query.search}%`);
    conditions.push(`(room.room_name ILIKE $${values.length} OR room.room_number ILIKE $${values.length} OR u.full_name ILIKE $${values.length} OR b.id::text ILIKE $${values.length})`);
  }
  if(query.from){values.push(query.from);conditions.push(`b.start_at>=${'$'+values.length}`);}
  if(query.to){values.push(query.to);conditions.push(`b.start_at<${'$'+values.length}`);}
  const campusCondition=`(bd.campus_id=$1 OR rs.campus_id=$1)`;
  const where=`WHERE ${conditions.join(' AND ')} AND ${campusCondition}`;
  const count=await pool.query(
    `SELECT COUNT(*)::int AS total FROM bookings b
     LEFT JOIN rooms room ON room.id=b.room_id LEFT JOIN floors f ON f.id=room.floor_id LEFT JOIN buildings bd ON bd.id=f.building_id
     LEFT JOIN resources rs ON rs.id=b.resource_id LEFT JOIN users u ON u.id=b.requested_by ${where}`,values);
  const result=await pool.query(
    `SELECT b.id,b.title,b.start_at AS "startAt",b.end_at AS "endAt",b.status,
            u.id AS "authorizedUserId",u.full_name AS "authorizedUserName",
            room.id AS "roomId",room.room_name AS "roomName",room.room_number AS "roomNumber",
            rs.id AS "resourceId",rs.name AS "resourceName",bd.building_name AS "buildingName",
            EXISTS(SELECT 1 FROM facility_access_logs al WHERE al.booking_id=b.id AND al.verification_result='CHECKED_IN') AS "checkedIn",
            EXISTS(SELECT 1 FROM facility_access_logs al WHERE al.booking_id=b.id AND al.verification_result='CHECKED_OUT') AS "checkedOut"
     FROM bookings b LEFT JOIN rooms room ON room.id=b.room_id LEFT JOIN floors f ON f.id=room.floor_id LEFT JOIN buildings bd ON bd.id=f.building_id
     LEFT JOIN resources rs ON rs.id=b.resource_id LEFT JOIN users u ON u.id=b.requested_by
     ${where} ORDER BY b.start_at ASC LIMIT $${values.length+1} OFFSET $${values.length+2}`,
    [...values,limit,(page-1)*limit]);
  return {rows:result.rows,pagination:{page,limit,total:count.rows[0].total,pages:Math.ceil(count.rows[0].total/limit)}};
}

async function checkIn(user, bookingId) {
  requireOfficer(user);
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const result=await client.query(
      `SELECT b.id,b.requested_by AS "authorizedUserId",b.status,b.start_at AS "startAt",b.end_at AS "endAt",b.room_id AS "roomId",
              room.room_name AS "roomName",bd.campus_id AS "campusId",rs.campus_id AS "resourceCampusId"
       FROM bookings b LEFT JOIN rooms room ON room.id=b.room_id LEFT JOIN floors f ON f.id=room.floor_id LEFT JOIN buildings bd ON bd.id=f.building_id
       LEFT JOIN resources rs ON rs.id=b.resource_id WHERE b.id=$1 FOR UPDATE OF b`,
      [bookingId]);
    if(!result.rowCount) throw new HttpError(404,'BOOKING_NOT_FOUND','Booking not found');
    const booking=result.rows[0];
    if(booking.status!=='APPROVED') throw new HttpError(409,'BOOKING_NOT_APPROVED','Only approved bookings can be verified');
    if(booking.campusId!==user.campusId && booking.resourceCampusId!==user.campusId) throw new HttpError(404,'BOOKING_NOT_FOUND','Booking not found');
    if(new Date(booking.endAt)<=new Date()) throw new HttpError(409,'BOOKING_EXPIRED','This reservation has expired');
    if(new Date(booking.startAt)>new Date(Date.now()+30*60*1000)) throw new HttpError(409,'CHECK_IN_NOT_ELIGIBLE','Check-in is only eligible within 30 minutes of the start time');
    const existing=await client.query(`SELECT id FROM facility_access_logs WHERE booking_id=$1 AND verification_result='CHECKED_IN'`,[bookingId]);
    if(existing.rowCount) throw new HttpError(409,'ALREADY_CHECKED_IN','This reservation is already checked in');
    const log=await client.query(
      `INSERT INTO facility_access_logs
       (booking_id,authorized_user_id,facility_room_id,facility_name,verifying_officer_id,verification_result,check_in_at)
       VALUES ($1,$2,$3,$4,$5,'CHECKED_IN',now()) RETURNING id`,
      [bookingId,booking.authorizedUserId,booking.roomId,booking.roomName||'Campus facility',user.id]);
    await writeAudit(client,{actorId:user.id,action:'security.booking_checked_in',entityType:'facility_access_log',entityId:log.rows[0].id,metadata:{bookingId}});
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

async function checkOut(user, bookingId) {
  requireOfficer(user);
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const checkIn=await client.query(
      `SELECT al.id,al.authorized_user_id AS "authorizedUserId",b.status,bd.campus_id AS "campusId",rs.campus_id AS "resourceCampusId"
       FROM facility_access_logs al JOIN bookings b ON b.id=al.booking_id
       LEFT JOIN rooms room ON room.id=al.facility_room_id LEFT JOIN floors f ON f.id=room.floor_id LEFT JOIN buildings bd ON bd.id=f.building_id
       LEFT JOIN resources rs ON rs.id=b.resource_id
       WHERE al.booking_id=$1 AND al.verification_result='CHECKED_IN' FOR UPDATE OF al`,
      [bookingId]);
    if(!checkIn.rowCount) throw new HttpError(409,'NOT_CHECKED_IN','The reservation is not checked in');
    const row=checkIn.rows[0];
    if(row.campusId!==user.campusId && row.resourceCampusId!==user.campusId) throw new HttpError(404,'ACCESS_LOG_NOT_FOUND','Access log not found');
    await client.query(
      `UPDATE facility_access_logs SET verification_result='CHECKED_OUT',check_out_at=now(),updated_at=now() WHERE id=$1`,
      [checkIn.rows[0].id]);
    await client.query(`UPDATE bookings SET status='COMPLETED',updated_at=now() WHERE id=$1`,[bookingId]);
    await writeAudit(client,{actorId:user.id,action:'security.booking_checked_out',entityType:'facility_access_log',entityId:checkIn.rows[0].id,metadata:{bookingId}});
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

async function accessLogs(user, query) {
  requireOfficer(user);
  const values=[user.campusId];
  const conditions=[];
  if(query.search){values.push(`%${query.search}%`);conditions.push(`(u.full_name ILIKE $${values.length} OR al.facility_name ILIKE $${values.length} OR al.booking_id::text ILIKE $${values.length})`);}
  const where=conditions.length?`AND ${conditions.join(' AND ')}`:'';
  const result=await pool.query(
    `SELECT al.id,al.booking_id AS "bookingId",u.full_name AS "authorizedUserName",
            al.facility_name AS "facilityName",officer.full_name AS "officerName",
            al.verification_result AS "verificationResult",al.check_in_at AS "checkInAt",
            al.check_out_at AS "checkOutAt",al.notes,al.created_at AS "createdAt"
     FROM facility_access_logs al JOIN users u ON u.id=al.authorized_user_id
     JOIN users officer ON officer.id=al.verifying_officer_id
     WHERE u.campus_id=$1 ${where}
     ORDER BY al.created_at DESC LIMIT 100`,
    values);
  return result.rows;
}

async function incidents(user, query) {
  requireOfficer(user);
  const values=[user.campusId];
  const conditions=['si.campus_id=$1'];
  if(query.status){values.push(query.status);conditions.push(`si.status=$${values.length}`);}
  const result=await pool.query(
    `SELECT si.id,si.incident_type AS "incidentType",si.location,si.incident_at AS "incidentAt",
            si.description,si.status,si.evidence_path AS "evidencePath",si.created_at AS "createdAt",
            room.room_name AS "roomName",u.full_name AS "reportedByName"
     FROM security_incidents si LEFT JOIN rooms room ON room.id=si.room_id
     LEFT JOIN users u ON u.id=si.reported_by
     WHERE ${conditions.join(' AND ')} ORDER BY si.created_at DESC LIMIT 100`,
    values);
  return result.rows;
}

async function createIncident(user,body) {
  requireOfficer(user);
  if(body.roomId){
    const room=await pool.query(`SELECT r.id FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id WHERE r.id=$1 AND b.campus_id=$2`,[body.roomId,user.campusId]);
    if(!room.rowCount) throw new HttpError(404,'ROOM_NOT_FOUND','Room not found');
  }
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const result=await client.query(
      `INSERT INTO security_incidents
       (reported_by,campus_id,room_id,incident_type,location,incident_at,description,evidence_path)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [user.id,user.campusId,body.roomId||null,body.incidentType,body.location,body.incidentAt||new Date(),body.description,body.evidencePath||null]);
    await writeAudit(client,{actorId:user.id,action:'security.incident_reported',entityType:'security_incident',entityId:result.rows[0].id,metadata:{incidentType:body.incidentType}});
    await client.query('COMMIT');
    return result.rows[0];
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

module.exports={dashboard,bookings,checkIn,checkOut,accessLogs,incidents,createIncident};
