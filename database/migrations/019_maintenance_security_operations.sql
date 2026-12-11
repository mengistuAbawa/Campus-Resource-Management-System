ALTER TABLE maintenance_requests
  ADD COLUMN IF NOT EXISTS task_number varchar(30),
  ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS due_at timestamptz,
  ADD COLUMN IF NOT EXISTS diagnosis text,
  ADD COLUMN IF NOT EXISTS repair_actions text,
  ADD COLUMN IF NOT EXISTS repair_notes text,
  ADD COLUMN IF NOT EXISTS repair_cost numeric(12,2),
  ADD COLUMN IF NOT EXISTS final_condition varchar(20),
  ADD COLUMN IF NOT EXISTS previous_resource_status varchar(30),
  ADD COLUMN IF NOT EXISTS work_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS maintenance_task_number_unique_idx
  ON maintenance_requests(task_number) WHERE task_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS maintenance_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maintenance_request_id uuid NOT NULL REFERENCES maintenance_requests(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE RESTRICT,
  technician_id uuid REFERENCES users(id) ON DELETE SET NULL,
  diagnosis text,
  repair_actions text,
  final_condition varchar(20),
  repair_cost numeric(12,2),
  performed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS facility_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  authorized_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  facility_room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  facility_name varchar(200),
  verifying_officer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  verification_result varchar(20) NOT NULL
    CHECK (verification_result IN ('CHECKED_IN','CHECKED_OUT','REJECTED')),
  check_in_at timestamptz,
  check_out_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE facility_access_logs ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS facility_access_booking_idx ON facility_access_logs(booking_id);
CREATE INDEX IF NOT EXISTS facility_access_officer_idx ON facility_access_logs(verifying_officer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS security_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reported_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  incident_type varchar(50) NOT NULL,
  location text NOT NULL,
  incident_at timestamptz NOT NULL,
  description text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'SUBMITTED',
  evidence_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS security_incidents_campus_idx ON security_incidents(campus_id, created_at DESC);

INSERT INTO permissions (code, name, description) VALUES
  ('maintenance.view', 'View maintenance tasks', 'View permitted maintenance tasks'),
  ('maintenance.operate', 'Operate maintenance tasks', 'Accept, update, and complete maintenance tasks'),
  ('security.verify', 'Verify reservations', 'Verify approved campus reservations'),
  ('security.access_log', 'Manage access logs', 'Record check-in and check-out access logs'),
  ('security.incident', 'Report security incidents', 'Create facility security incident reports')
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='maintenance_technician' AND p.code IN ('maintenance.view','maintenance.operate')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='security_officer' AND p.code IN ('security.verify','security.access_log','security.incident','room.view','campus.view','building.view')
ON CONFLICT DO NOTHING;
