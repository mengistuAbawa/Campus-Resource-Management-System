CREATE TABLE IF NOT EXISTS campuses (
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
CREATE UNIQUE INDEX IF NOT EXISTS campuses_code_unique_idx ON campuses (lower(campus_code));

ALTER TABLE users ADD COLUMN IF NOT EXISTS campus_id uuid REFERENCES campuses(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS users_campus_idx ON users (campus_id);

ALTER TABLE departments ADD COLUMN IF NOT EXISTS campus_id uuid REFERENCES campuses(id) ON DELETE RESTRICT;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS department_head_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE departments DROP CONSTRAINT IF EXISTS departments_code_key;
CREATE UNIQUE INDEX IF NOT EXISTS departments_central_code_unique_idx
  ON departments (lower(code)) WHERE campus_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS departments_campus_code_unique_idx
  ON departments (campus_id, lower(code)) WHERE campus_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS departments_head_unique_idx
  ON departments (department_head_id) WHERE department_head_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS departments_campus_idx ON departments (campus_id);

CREATE TABLE IF NOT EXISTS buildings (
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
CREATE UNIQUE INDEX IF NOT EXISTS buildings_campus_code_unique_idx
  ON buildings (campus_id, lower(building_code));
CREATE INDEX IF NOT EXISTS buildings_campus_status_idx ON buildings (campus_id, status);
CREATE INDEX IF NOT EXISTS buildings_department_idx ON buildings (department_id);
CREATE INDEX IF NOT EXISTS buildings_name_search_idx ON buildings (lower(building_name));

CREATE TABLE IF NOT EXISTS floors (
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
CREATE INDEX IF NOT EXISTS floors_building_status_idx ON floors (building_id, status);

CREATE TABLE IF NOT EXISTS rooms (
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
CREATE UNIQUE INDEX IF NOT EXISTS rooms_floor_number_unique_idx
  ON rooms (floor_id, lower(room_number));
CREATE INDEX IF NOT EXISTS rooms_floor_status_idx ON rooms (floor_id, status);
CREATE INDEX IF NOT EXISTS rooms_department_idx ON rooms (department_id);
CREATE INDEX IF NOT EXISTS rooms_type_idx ON rooms (room_type);
CREATE INDEX IF NOT EXISTS rooms_name_search_idx ON rooms (lower(room_name));
