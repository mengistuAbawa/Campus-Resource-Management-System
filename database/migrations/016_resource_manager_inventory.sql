ALTER TABLE inventory_stock
  ADD COLUMN IF NOT EXISTS minimum_stock_level numeric(12, 2) NOT NULL DEFAULT 0
  CHECK (minimum_stock_level >= 0);

CREATE TABLE IF NOT EXISTS maintenance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid REFERENCES departments(id) ON DELETE RESTRICT,
  requested_by uuid REFERENCES users(id) ON DELETE SET NULL,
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

CREATE INDEX IF NOT EXISTS maintenance_resource_idx ON maintenance_requests(resource_id, status);
