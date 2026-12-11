CREATE TABLE IF NOT EXISTS users (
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

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_idx ON users (lower(email));
CREATE INDEX IF NOT EXISTS users_role_status_idx ON users (role_id, account_status);
CREATE INDEX IF NOT EXISTS users_department_idx ON users (department_id);