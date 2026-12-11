INSERT INTO permissions (code, name, description) VALUES
  ('users.read', 'Read users', 'View user records'),
  ('users.update', 'Update users', 'Update profile information'),
  ('users.manage_status', 'Manage account status', 'Approve, reject, or suspend user accounts'),
  ('approvals.read', 'Read pending approvals', 'View pending registration requests'),
  ('approvals.decide', 'Decide account approvals', 'Approve or reject registration requests'),
  ('audit.read', 'Read audit logs', 'View administrative audit history'),
  ('campus.view', 'View campuses', 'View permitted campus information'),
  ('campus.create', 'Create campuses', 'Create campus records'),
  ('campus.update', 'Update campuses', 'Update campus records and status'),
  ('campus.delete', 'Delete campuses', 'Delete unused campus records'),
  ('department.view', 'View departments', 'View permitted department information'),
  ('department.create', 'Create departments', 'Create department records'),
  ('department.update', 'Update departments', 'Update department records and status'),
  ('department.delete', 'Delete departments', 'Delete unused department records'),
  ('building.view', 'View buildings', 'View permitted building information'),
  ('building.create', 'Create buildings', 'Create building records'),
  ('building.update', 'Update buildings', 'Update building records and status'),
  ('building.delete', 'Delete buildings', 'Delete unused building records'),
  ('floor.view', 'View floors', 'View permitted floor information'),
  ('floor.create', 'Create floors', 'Create floor records'),
  ('floor.update', 'Update floors', 'Update floor records'),
  ('floor.delete', 'Delete floors', 'Delete unused floor records'),
  ('room.view', 'View rooms', 'View permitted room information'),
  ('room.create', 'Create rooms', 'Create room records'),
  ('room.update', 'Update rooms', 'Update room records and status'),
  ('room.delete', 'Delete rooms', 'Delete unused room records'),
  ('resource.view', 'View resources', 'View permitted resource records'),
  ('resource.create', 'Create resources', 'Register resource records'),
  ('resource.update', 'Update resources', 'Update resource records'),
  ('resource.delete', 'Delete resources', 'Archive or delete resource records'),
  ('resource.assign', 'Assign resources', 'Assign resources to users or departments'),
  ('resource.return', 'Return resources', 'Record resource returns'),
  ('resource.transfer', 'Transfer resources', 'Transfer resources between locations'),
  ('resource.archive', 'Archive resources', 'Archive retired resource records'),
  ('resource_category.manage', 'Manage resource categories', 'Create, update, and delete resource categories'),
  ('inventory.view', 'View inventory', 'View consumable stock and inventory transactions'),
  ('inventory.stock_in', 'Add inventory stock', 'Add stock to consumable resources'),
  ('inventory.stock_out', 'Remove inventory stock', 'Remove stock from consumable resources')
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name, description = EXCLUDED.description;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'super_admin'
ON CONFLICT DO NOTHING;

DELETE FROM role_permissions rp
USING roles r, permissions p
WHERE rp.role_id = r.id AND rp.permission_id = p.id
  AND r.code = 'campus_admin'
  AND p.code IN ('campus.create', 'campus.delete');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'campus_admin'
  AND p.code IN ('users.read', 'users.update', 'users.manage_status', 'approvals.read', 'approvals.decide')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'department_head' AND p.code = 'users.read'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'super_admin'
  AND p.code LIKE ANY (ARRAY['campus.%', 'department.%', 'building.%', 'floor.%', 'room.%'])
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'campus_admin'
  AND p.code IN (
    'campus.view', 'campus.update',
    'department.view', 'department.create', 'department.update', 'department.delete',
    'building.view', 'building.create', 'building.update', 'building.delete',
    'floor.view', 'floor.create', 'floor.update', 'floor.delete',
    'room.view', 'room.create', 'room.update', 'room.delete'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'department_head'
  AND p.code IN ('campus.view', 'department.view', 'building.view', 'floor.view', 'room.view')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'resource_manager'
  AND p.code IN (
    'campus.view', 'department.view', 'building.view', 'floor.view', 'room.view', 'room.create', 'room.update'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('lecturer', 'student', 'maintenance_technician')
  AND p.code IN ('campus.view', 'department.view', 'building.view', 'floor.view', 'room.view')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'security_officer'
  AND p.code IN ('campus.view', 'building.view')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'super_admin'
  AND (p.code LIKE 'resource.%'
       OR p.code IN ('resource_category.manage', 'inventory.view', 'inventory.stock_in', 'inventory.stock_out'))
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'campus_admin'
  AND p.code IN (
    'resource.view', 'resource.create', 'resource.update', 'resource.delete', 'resource.assign',
    'resource.return', 'resource.transfer', 'resource.archive', 'resource_category.manage',
    'inventory.view', 'inventory.stock_in', 'inventory.stock_out'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'resource_manager'
  AND p.code IN (
    'resource.view', 'resource.create', 'resource.update', 'resource.assign', 'resource.return',
    'resource.transfer', 'resource_category.manage', 'inventory.view', 'inventory.stock_in', 'inventory.stock_out'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('department_head', 'lecturer', 'student', 'maintenance_technician', 'security_officer')
  AND p.code = 'resource.view'
ON CONFLICT DO NOTHING;