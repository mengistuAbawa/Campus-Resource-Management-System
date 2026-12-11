CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(50) NOT NULL UNIQUE,
  name varchar(100) NOT NULL UNIQUE,
  description text,
  is_system boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(100) NOT NULL UNIQUE,
  name varchar(150) NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(150) NOT NULL,
  code varchar(30) NOT NULL UNIQUE,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(120) NOT NULL,
  email varchar(254) NOT NULL,
  phone varchar(40),
  password_hash varchar(100) NOT NULL,
  role_id uuid NOT NULL REFERENCES roles(id),
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  account_status varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (account_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
  profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_lowercase CHECK (email = lower(email))
);

CREATE UNIQUE INDEX users_email_unique_idx ON users (lower(email));
CREATE INDEX users_role_status_idx ON users (role_id, account_status);
CREATE INDEX users_department_idx ON users (department_id);

CREATE TABLE account_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  decision varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (decision IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid REFERENCES users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  reason varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_approvals_decision_fields CHECK (
    (decision = 'PENDING' AND decided_at IS NULL)
    OR (decision <> 'PENDING' AND decided_at IS NOT NULL)
  )
);

CREATE INDEX account_approvals_pending_idx ON account_approvals (requested_at) WHERE decision = 'PENDING';

CREATE TABLE refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  replaced_by char(64),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_user_active_idx ON refresh_tokens (user_id, expires_at) WHERE revoked_at IS NULL;

CREATE TABLE password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_reset_tokens_user_active_idx ON password_reset_tokens (user_id, expires_at) WHERE used_at IS NULL;

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type varchar(50) NOT NULL,
  title varchar(150) NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_unread_idx ON notifications (user_id, created_at DESC) WHERE read_at IS NULL;

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action varchar(100) NOT NULL,
  entity_type varchar(100) NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_actor_created_idx ON audit_logs (actor_id, created_at DESC);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id);

CREATE TABLE campuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(150) NOT NULL,
  campus_code varchar(30) NOT NULL,
  description text,
  address varchar(250),
  city varchar(100),
  region varchar(100),
  country varchar(100),
  latitude numeric(9, 6) CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(9, 6) CHECK (longitude BETWEEN -180 AND 180),
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX campuses_code_unique_idx ON campuses (lower(campus_code));

ALTER TABLE users ADD COLUMN campus_id uuid REFERENCES campuses(id) ON DELETE SET NULL;
CREATE INDEX users_campus_idx ON users (campus_id);

ALTER TABLE departments ADD COLUMN campus_id uuid REFERENCES campuses(id) ON DELETE RESTRICT;
ALTER TABLE departments ADD COLUMN department_head_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE departments DROP CONSTRAINT departments_code_key;
CREATE UNIQUE INDEX departments_central_code_unique_idx ON departments (lower(code)) WHERE campus_id IS NULL;
CREATE UNIQUE INDEX departments_campus_code_unique_idx ON departments (campus_id, lower(code)) WHERE campus_id IS NOT NULL;
CREATE UNIQUE INDEX departments_head_unique_idx ON departments (department_head_id) WHERE department_head_id IS NOT NULL;
CREATE INDEX departments_campus_idx ON departments (campus_id);

CREATE TABLE buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  building_name varchar(150) NOT NULL,
  building_code varchar(30) NOT NULL,
  description text,
  building_type varchar(30) NOT NULL DEFAULT 'other'
    CHECK (building_type IN ('academic', 'administration', 'library', 'laboratory', 'student_services', 'sports', 'residential', 'other')),
  address varchar(250),
  latitude numeric(9, 6) CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(9, 6) CHECK (longitude BETWEEN -180 AND 180),
  total_floors integer NOT NULL DEFAULT 1 CHECK (total_floors > 0),
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX buildings_campus_code_unique_idx ON buildings (campus_id, lower(building_code));
CREATE INDEX buildings_campus_status_idx ON buildings (campus_id, status);
CREATE INDEX buildings_department_idx ON buildings (department_id);
CREATE INDEX buildings_name_search_idx ON buildings (lower(building_name));

CREATE TABLE floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  floor_number integer NOT NULL,
  floor_name varchar(100),
  description text,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (building_id, floor_number)
);
CREATE INDEX floors_building_status_idx ON floors (building_id, status);

CREATE TABLE rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id uuid NOT NULL REFERENCES floors(id) ON DELETE RESTRICT,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  room_number varchar(30) NOT NULL,
  room_name varchar(150),
  room_type varchar(30) NOT NULL DEFAULT 'other'
    CHECK (room_type IN ('classroom', 'laboratory', 'office', 'meeting_room', 'conference_room', 'library', 'storage', 'auditorium', 'other')),
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  area numeric(10, 2) CHECK (area IS NULL OR area > 0),
  description text,
  availability_status varchar(20) NOT NULL DEFAULT 'AVAILABLE'
    CHECK (availability_status IN ('AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE', 'RESERVED')),
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX rooms_floor_number_unique_idx ON rooms (floor_id, lower(room_number));
CREATE INDEX rooms_floor_status_idx ON rooms (floor_id, status);
CREATE INDEX rooms_department_idx ON rooms (department_id);
CREATE INDEX rooms_type_idx ON rooms (room_type);
CREATE INDEX rooms_name_search_idx ON rooms (lower(room_name));