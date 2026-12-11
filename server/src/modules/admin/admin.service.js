const pool = require('../../config/database');
const HttpError = require('../../utils/httpError');
const { writeAudit } = require('../../services/auditService');

async function superAdminOverview() {
  const totals = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM campuses) AS "totalCampuses",
      (SELECT COUNT(*)::int FROM departments) AS "totalDepartments",
      (SELECT COUNT(*)::int FROM users) AS "totalUsers",
      (SELECT COUNT(*)::int FROM users WHERE account_status = 'APPROVED') AS "activeUsers",
      (SELECT COUNT(*)::int FROM users WHERE account_status = 'PENDING') AS "pendingApprovals"
  `);

  let resourceCounts = { totalResources: 0, availableResources: 0, resourceConditionStats: [] };
  if (await tableExists('resources')) {
    const result = await pool.query(`
      SELECT
        COUNT(*)::int AS "totalResources",
        COUNT(*) FILTER (WHERE status = 'AVAILABLE')::int AS "availableResources"
      FROM resources
    `);
    resourceCounts = { ...resourceCounts, ...result.rows[0] };
    const conditions = await pool.query(`
      SELECT condition AS name, COUNT(*)::int AS count
      FROM resources GROUP BY condition ORDER BY count DESC
    `);
    resourceCounts.resourceConditionStats = conditions.rows;
  }

  let activeBookings = 0;
  let pendingMaintenance = 0;
  if (await tableExists('bookings')) {
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM bookings WHERE status IN ('CONFIRMED','ACTIVE','PENDING')`);
    activeBookings = result.rows[0].count;
  }
  if (await tableExists('maintenance_requests')) {
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM maintenance_requests WHERE status IN ('PENDING','OPEN','SUBMITTED')`);
    pendingMaintenance = result.rows[0].count;
  }

  const [registrationTrends, campusDistribution, recentUsers, recentApprovals, recentAudit] = await Promise.all([
    pool.query(`
      SELECT to_char(date_trunc('month', created_at), 'Mon YYYY') AS name,
             COUNT(*)::int AS count
      FROM users
      WHERE created_at >= now() - interval '12 months'
      GROUP BY date_trunc('month', created_at)
      ORDER BY date_trunc('month', created_at)
    `),
    pool.query(`
      SELECT COALESCE(c.name, 'Unassigned') AS name, COUNT(u.id)::int AS count
      FROM users u LEFT JOIN campuses c ON c.id = u.campus_id
      GROUP BY c.name ORDER BY count DESC
    `),
    pool.query(`
      SELECT u.id, u.full_name AS "fullName", u.email,
             r.name AS "roleName", u.created_at AS "createdAt"
      FROM users u JOIN roles r ON r.id = u.role_id
      ORDER BY u.created_at DESC LIMIT 8
    `),
    pool.query(`
      SELECT aa.id, u.full_name AS "fullName", u.email, aa.requested_at AS "requestedAt"
      FROM account_approvals aa JOIN users u ON u.id = aa.user_id
      WHERE aa.decision = 'PENDING'
      ORDER BY aa.requested_at DESC LIMIT 8
    `),
    pool.query(`
      SELECT al.id, al.action, al.entity_type AS "entityType", al.entity_id AS "entityId",
             al.metadata, al.created_at AS "createdAt",
             u.full_name AS "actorName"
      FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id
      ORDER BY al.created_at DESC LIMIT 10
    `),
  ]);

  return {
    ...totals.rows[0],
    ...resourceCounts,
    activeBookings,
    pendingMaintenance,
    registrationTrends: registrationTrends.rows,
    campusUserDistribution: campusDistribution.rows,
    recentUsers: recentUsers.rows,
    pendingRegistrations: recentApprovals.rows,
    recentAudit: recentAudit.rows,
  };
}

async function tableExists(tableName) {
  const allowed = new Set(['resources', 'bookings', 'maintenance_requests']);
  if (!allowed.has(tableName)) return false;
  const result = await pool.query(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = $1
     ) AS exists`,
    [tableName],
  );
  return result.rows[0].exists;
}

async function listAuditLogs(query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 25);
  const values = [];
  const conditions = [];
  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(u.full_name ILIKE $${values.length} OR al.action ILIKE $${values.length} OR al.entity_type ILIKE $${values.length})`);
  }
  if (query.action) {
    values.push(`%${query.action}%`);
    conditions.push(`al.action ILIKE $${values.length}`);
  }
  if (query.entityType) {
    values.push(query.entityType);
    conditions.push(`al.entity_type = $${values.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id ${where}`,
    values,
  );
  const result = await pool.query(
    `SELECT al.id, al.action, al.entity_type AS "entityType", al.entity_id AS "entityId",
            al.metadata, al.created_at AS "createdAt",
            u.full_name AS "actorName", u.email AS "actorEmail"
     FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id
     ${where} ORDER BY al.created_at DESC
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit],
  );
  return { rows: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total / limit) } };
}

async function listRolesAndPermissions() {
  const [roles, permissions] = await Promise.all([
    pool.query(`SELECT id, code, name, description FROM roles ORDER BY name`),
    pool.query(`SELECT id, code, name, description FROM permissions ORDER BY code`),
  ]);
  const assignments = await pool.query(`
    SELECT r.code AS "roleCode", p.code AS "permissionCode"
    FROM role_permissions rp
    JOIN roles r ON r.id = rp.role_id
    JOIN permissions p ON p.id = rp.permission_id
  `);
  return {
    roles: roles.rows.map((role) => ({
      ...role,
      permissionCodes: assignments.rows.filter((item) => item.roleCode === role.code).map((item) => item.permissionCode),
    })),
    permissions: permissions.rows,
  };
}

async function updateRolePermissions(roleCode, permissionCodes, actor) {
  if (roleCode === 'super_admin') {
    throw new HttpError(403, 'SUPER_ADMIN_PROTECTED', 'Super Admin permissions cannot be modified');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const role = await client.query(`SELECT id, code, name FROM roles WHERE code=$1`, [roleCode]);
    if (!role.rowCount) throw new HttpError(404, 'ROLE_NOT_FOUND', 'Role not found');
    const permissions = await client.query(
      `SELECT id, code FROM permissions WHERE code = ANY($1::text[])`,
      [permissionCodes],
    );
    if (permissions.rowCount !== new Set(permissionCodes).size) {
      throw new HttpError(400, 'INVALID_PERMISSION', 'One or more permission codes do not exist');
    }
    await client.query(`DELETE FROM role_permissions WHERE role_id=$1`, [role.rows[0].id]);
    for (const permission of permissions.rows) {
      await client.query(`INSERT INTO role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [role.rows[0].id, permission.id]);
    }
    await writeAudit(client, {
      actorId: actor.id,
      action: 'role.permissions_updated',
      entityType: 'role',
      entityId: role.rows[0].id,
      metadata: { roleCode, permissionCodes },
    });
    await client.query('COMMIT');
    return { ...role.rows[0], permissionCodes };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { superAdminOverview, listAuditLogs, listRolesAndPermissions, updateRolePermissions };
