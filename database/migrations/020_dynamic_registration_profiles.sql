CREATE TABLE IF NOT EXISTS student_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  student_id varchar(50) NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  faculty varchar(150),
  program varchar(150),
  study_level varchar(50),
  academic_year varchar(30),
  semester varchar(30),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS student_profiles_student_id_unique_idx
  ON student_profiles(lower(student_id));
CREATE INDEX IF NOT EXISTS student_profiles_campus_department_idx
  ON student_profiles(campus_id, department_id);

CREATE TABLE IF NOT EXISTS employee_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  employee_id varchar(50) NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  academic_position varchar(100),
  specialization varchar(150),
  qualification varchar(150),
  office_number varchar(50),
  technical_specialization varchar(100),
  years_of_experience integer CHECK (years_of_experience IS NULL OR years_of_experience >= 0),
  security_unit varchar(150),
  shift_preference varchar(50),
  supervisor varchar(150),
  resource_responsibility varchar(200),
  office_location varchar(150),
  administrative_office varchar(150),
  appointment_information text,
  appointment_start_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS employee_profiles_employee_id_unique_idx
  ON employee_profiles(lower(employee_id));
CREATE INDEX IF NOT EXISTS employee_profiles_campus_department_idx
  ON employee_profiles(campus_id, department_id);
