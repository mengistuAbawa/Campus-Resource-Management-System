const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

function requireTechnician(user) {
  if (user.role !== 'maintenance_technician') throw new HttpError(403, 'FORBIDDEN', 'Maintenance Technician access is required');
  if (!user.campusId) throw new HttpError(403, 'CAMPUS_NOT_ASSIGNED', 'No campus is assigned to this account');
  return user;
}

async function dashboard(user) {
  requireTechnician(user);
  const result = await pool.query(
    `SELECT
      COUNT(*)::int AS "totalAssigned",
      COUNT(*) FILTER (WHERE m.status='PENDING')::int AS "pendingTasks",
      COUNT(*) FILTER (WHERE m.status='IN_PROGRESS')::int AS "inProgressTasks",
      COUNT(*) FILTER (WHERE m.status='COMPLETED')::int AS "completedTasks",
      COUNT(*) FILTER (WHERE m.priority='HIGH' OR m.priority='URGENT')::int AS "highPriorityTasks",
      COUNT(*) FILTER (WHERE m.status<> 'COMPLETED' AND m.due_at IS NOT NULL AND m.due_at<now())::int AS "overdueTasks",
      COUNT(DISTINCT m.resource_id) FILTER (WHERE m.status<> 'COMPLETED')::int AS "resourcesAwaitingRepair"
     FROM maintenance_requests m
     JOIN resources r ON r.id=m.resource_id
     WHERE m.assigned_to=$1 AND r.campus_id=$2`,
    [user.id, user.campusId],
  );
  return result.rows[0];
}

async function tasks(user, query) {
  requireTechnician(user);
  const page = Number(query.page || 1);
  const limit = Math.min(Number(query.limit || 20), 100);
  const values = [user.id, user.campusId];
  const conditions = [`m.assigned_to=$1`, `r.campus_id=$2`];
  if (query.status) { values.push(query.status); conditions.push(`m.status=$${values.length}`); }
  if (query.priority) { values.push(query.priority); conditions.push(`m.priority=$${values.length}`); }
  if (query.search) { values.push(`%${query.search}%`); conditions.push(`(r.name ILIKE $${values.length} OR r.asset_tag ILIKE $${values.length} OR m.title ILIKE $${values.length})`); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM maintenance_requests m JOIN resources r ON r.id=m.resource_id ${where}`, values);
  const result = await pool.query(
    `SELECT m.id, COALESCE(m.task_number,'MT-'||substr(m.id::text,1,8)) AS "taskNumber",
            m.title, m.description, m.priority, m.status, m.diagnosis,
            m.repair_actions AS "repairActions", m.repair_notes AS "repairNotes",
            m.repair_cost AS "repairCost", m.due_at AS "dueAt",
            m.created_at AS "assignedDate", m.work_started_at AS "workStartedAt",
            m.completed_at AS "completedAt",
            r.id AS "resourceId", r.name AS "resourceName", r.asset_tag AS "assetTag",
            b.building_name AS "buildingName", room.room_name AS "roomName",
            CASE WHEN m.status<> 'COMPLETED' AND m.due_at IS NOT NULL AND m.due_at<now() THEN true ELSE false END AS "isOverdue"
     FROM maintenance_requests m JOIN resources r ON r.id=m.resource_id
     JOIN buildings b ON b.id=r.building_id LEFT JOIN rooms room ON room.id=r.room_id
     ${where} ORDER BY m.created_at DESC
     LIMIT $${values.length+1} OFFSET $${values.length+2}`,
    [...values, limit, (page-1)*limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total/limit) } };
}

async function requests(user, query) {
  requireTechnician(user);
  const values = [user.campusId];
  const conditions = [`r.campus_id=$1`];
  if (query.status) { values.push(query.status); conditions.push(`m.status=$${values.length}`); }
  const result = await pool.query(
    `SELECT m.id, COALESCE(m.task_number,'MT-'||substr(m.id::text,1,8)) AS "taskNumber",
            m.title, m.description, m.priority, m.status, m.assigned_to AS "assignedTo",
            m.created_at AS "requestedAt", r.name AS "resourceName", r.asset_tag AS "assetTag"
     FROM maintenance_requests m JOIN resources r ON r.id=m.resource_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY m.created_at DESC LIMIT 100`,
    values,
  );
  return result.rows;
}

async function createReport(user, body) {
  requireTechnician(user);
  const resource = await pool.query(
    `SELECT r.id, r.department_id AS "departmentId", r.campus_id AS "campusId", r.status
     FROM resources r WHERE r.id=$1`,
    [body.resourceId],
  );
  if (!resource.rowCount || resource.rows[0].campusId !== user.campusId) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'The requested resource was not found');
  }
  if (!resource.rows[0].departmentId) {
    throw new HttpError(400, 'DEPARTMENT_REQUIRED', 'The resource is not assigned to a department');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO maintenance_requests
       (department_id,requested_by,resource_id,title,description,priority,status,assigned_to,due_at,
        previous_resource_status)
       VALUES ($1,$2,$3,$4,$5,$6,'PENDING',$7,$8,$9) RETURNING id`,
      [resource.rows[0].departmentId, user.id, body.resourceId, body.title, body.description,
       body.priority || 'MEDIUM', body.assignToMe ? user.id : null, body.dueAt || null, resource.rows[0].status],
    );
    await client.query(
      `UPDATE maintenance_requests SET task_number=$1 WHERE id=$2`,
      [`MT-${String(result.rows[0].id).replaceAll('-','').slice(0,10).toUpperCase()}`, result.rows[0].id],
    );
    await writeAudit(client, { actorId: user.id, action: 'maintenance.report_created', entityType: 'maintenance_request', entityId: result.rows[0].id, metadata: { resourceId: body.resourceId } });
    await client.query('COMMIT');
    return { id: result.rows[0].id, taskNumber: `MT-${String(result.rows[0].id).replaceAll('-','').slice(0,10).toUpperCase()}` };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function assertOwnedTask(client, id, user) {
  const result = await client.query(
    `SELECT m.*, r.campus_id AS "campusId", r.status AS "resourceStatus"
     FROM maintenance_requests m JOIN resources r ON r.id=m.resource_id
     WHERE m.id=$1 FOR UPDATE`,
    [id],
  );
  if (!result.rowCount) throw new HttpError(404, 'TASK_NOT_FOUND', 'Maintenance task not found');
  if (result.rows[0].campusId !== user.campusId || (result.rows[0].assigned_to && result.rows[0].assigned_to !== user.id)) {
    throw new HttpError(403, 'TASK_NOT_ASSIGNED', 'This maintenance task is not assigned to you');
  }
  return result.rows[0];
}

async function updateTask(user, id, body) {
  requireTechnician(user);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const task = await assertOwnedTask(client, id, user);
    const action = body.action;
    if (!['ACCEPT','START','UPDATE','COMPLETE'].includes(action)) throw new HttpError(400, 'INVALID_MAINTENANCE_ACTION', 'Invalid maintenance action');

    if (action === 'ACCEPT') {
      await client.query(`UPDATE maintenance_requests SET assigned_to=$1,status='ASSIGNED',updated_at=now() WHERE id=$2`, [user.id, id]);
    } else if (action === 'START') {
      if (!['ASSIGNED','PENDING'].includes(task.status)) throw new HttpError(409, 'INVALID_TASK_TRANSITION', 'Task cannot be started');
      await client.query(
        `UPDATE maintenance_requests SET assigned_to=$1,status='IN_PROGRESS',work_started_at=COALESCE(work_started_at,now()),
         previous_resource_status=COALESCE(previous_resource_status,$2),updated_at=now() WHERE id=$3`,
        [user.id, task.resourceStatus, id],
      );
      await client.query(`UPDATE resources SET status='UNDER_MAINTENANCE',updated_by=$1,updated_at=now() WHERE id=$2`, [user.id, task.resource_id]);
    } else if (action === 'UPDATE') {
      await client.query(
        `UPDATE maintenance_requests SET diagnosis=COALESCE($1,diagnosis),
         repair_actions=COALESCE($2,repair_actions),repair_notes=COALESCE($3,repair_notes),
         repair_cost=COALESCE($4,repair_cost),final_condition=COALESCE($5,final_condition),
         priority=COALESCE($6,priority),due_at=COALESCE($7,due_at),updated_at=now() WHERE id=$8`,
        [body.diagnosis || null, body.repairActions || null, body.repairNotes || null,
         body.repairCost ?? null, body.finalCondition || null, body.priority || null,
         body.dueAt || null, id],
      );
    } else if (action === 'COMPLETE') {
      if (task.status !== 'IN_PROGRESS') throw new HttpError(409, 'INVALID_TASK_TRANSITION', 'Only in-progress tasks can be completed');
      if (!body.diagnosis || !body.repairActions) throw new HttpError(400, 'REPAIR_DETAILS_REQUIRED', 'Diagnosis and repair actions are required');
      await client.query(
        `UPDATE maintenance_requests SET status='COMPLETED',diagnosis=$1,repair_actions=$2,
         repair_notes=$3,repair_cost=$4,final_condition=$5,completed_at=now(),updated_at=now() WHERE id=$6`,
        [body.diagnosis, body.repairActions, body.repairNotes || null, body.repairCost ?? null, body.finalCondition || null, id],
      );
      const previous = task.previous_resource_status || task.resourceStatus;
      let restoredStatus = previous;
      if (previous === 'AVAILABLE') restoredStatus = body.finalCondition === 'DAMAGED' ? 'DAMAGED' : 'AVAILABLE';
      if (!['ASSIGNED','RESERVED','DAMAGED','LOST','RETIRED','AVAILABLE'].includes(restoredStatus)) restoredStatus = 'AVAILABLE';
      await client.query(
        `UPDATE resources SET status=$1,condition=COALESCE($2,condition),updated_by=$3,updated_at=now() WHERE id=$4`,
        [restoredStatus, body.finalCondition || null, user.id, task.resource_id],
      );
      await client.query(
        `INSERT INTO maintenance_history
         (maintenance_request_id,resource_id,technician_id,diagnosis,repair_actions,final_condition,repair_cost)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [id, task.resource_id, user.id, body.diagnosis, body.repairActions, body.finalCondition || null, body.repairCost ?? null],
      );
    }
    await writeAudit(client, { actorId: user.id, action: `maintenance.task_${action.toLowerCase()}`, entityType: 'maintenance_request', entityId: id, metadata: body });
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function history(user, query) {
  requireTechnician(user);
  const values = [user.campusId];
  const conditions = [`r.campus_id=$1`];
  if (query.resourceId) { values.push(query.resourceId); conditions.push(`mh.resource_id=$${values.length}`); }
  const result = await pool.query(
    `SELECT mh.id,mh.performed_at AS "repairDate",mh.diagnosis,mh.repair_actions AS "repairActions",
            mh.final_condition AS "finalCondition",mh.repair_cost AS "repairCost",
            r.name AS "resourceName",r.asset_tag AS "assetTag",u.full_name AS "technicianName",
            m.task_number AS "taskNumber"
     FROM maintenance_history mh JOIN resources r ON r.id=mh.resource_id
     LEFT JOIN users u ON u.id=mh.technician_id
     LEFT JOIN maintenance_requests m ON m.id=mh.maintenance_request_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY mh.performed_at DESC LIMIT 100`,
    values,
  );
  return result.rows;
}

module.exports = { dashboard, tasks, requests, createReport, updateTask, history };
