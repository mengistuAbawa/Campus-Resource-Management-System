CREATE TABLE IF NOT EXISTS resource_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  requested_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  resource_id uuid REFERENCES resources(id) ON DELETE SET NULL,
  request_type varchar(30) NOT NULL DEFAULT 'ASSIGNMENT',
  quantity numeric(12,2) NOT NULL DEFAULT 1,
  purpose text,
  needed_from timestamptz,
  needed_until timestamptz,
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  decision_by uuid REFERENCES users(id) ON DELETE SET NULL,
  decision_at timestamptz,
  decision_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  requested_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  resource_id uuid REFERENCES resources(id) ON DELETE SET NULL,
  title varchar(150) NOT NULL,
  purpose text,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  approved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  decision_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_time_valid CHECK (end_at > start_at)
);

CREATE TABLE IF NOT EXISTS maintenance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  requested_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE RESTRICT,
  title varchar(150) NOT NULL,
  description text NOT NULL,
  priority varchar(20) NOT NULL DEFAULT 'MEDIUM',
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  assigned_to uuid REFERENCES users(id) ON DELETE SET NULL,
  resolution_notes text,
  attachment_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS resource_requests_department_idx ON resource_requests(department_id, status);
CREATE INDEX IF NOT EXISTS bookings_department_idx ON bookings(department_id, status);
CREATE INDEX IF NOT EXISTS maintenance_department_idx ON maintenance_requests(department_id, status);
