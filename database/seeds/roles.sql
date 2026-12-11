INSERT INTO roles (code, name, description) VALUES
  ('super_admin', 'Super Admin', 'Full system administration access'),
  ('campus_admin', 'Campus Admin', 'Campus-wide administrative access'),
  ('department_head', 'Department Head', 'Department-level oversight'),
  ('resource_manager', 'Resource Manager', 'Resource operations management'),
  ('lecturer', 'Lecturer', 'Teaching staff access'),
  ('student', 'Student', 'Student access'),
  ('maintenance_technician', 'Maintenance Technician', 'Maintenance operations access'),
  ('security_officer', 'Security Officer', 'Campus security operations access')
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name, description = EXCLUDED.description, updated_at = now();