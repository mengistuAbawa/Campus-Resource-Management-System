CREATE TABLE IF NOT EXISTS resource_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(150) NOT NULL,
  code varchar(50) NOT NULL,
  description text,
  parent_id uuid REFERENCES resource_categories(id) ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS resource_categories_code_unique_idx ON resource_categories (lower(code));
CREATE INDEX IF NOT EXISTS resource_categories_parent_idx ON resource_categories (parent_id);

CREATE TABLE IF NOT EXISTS resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(150) NOT NULL,
  category_id uuid NOT NULL REFERENCES resource_categories(id) ON DELETE RESTRICT,
  resource_type varchar(30) NOT NULL DEFAULT 'INDIVIDUAL'
    CHECK (resource_type IN ('INDIVIDUAL', 'CONSUMABLE')),
  tracking_mode varchar(30) NOT NULL DEFAULT 'INDIVIDUAL'
    CHECK (tracking_mode IN ('INDIVIDUAL', 'CONSUMABLE')),
  asset_tag varchar(50),
  quantity numeric(12, 2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  description text,
  manufacturer varchar(150),
  model varchar(150),
  serial_number varchar(150),
  purchase_date date,
  purchase_price numeric(14, 2) CHECK (purchase_price IS NULL OR purchase_price >= 0),
  supplier varchar(150),
  warranty_expiration_date date,
  condition varchar(20) NOT NULL DEFAULT 'NEW'
    CHECK (condition IN ('NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED')),
  status varchar(30) NOT NULL DEFAULT 'AVAILABLE'
    CHECK (status IN ('AVAILABLE', 'ASSIGNED', 'RESERVED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED')),
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  floor_id uuid NOT NULL REFERENCES floors(id) ON DELETE RESTRICT,
  room_id uuid REFERENCES rooms(id) ON DELETE RESTRICT,
  department_id uuid REFERENCES departments(id) ON DELETE RESTRICT,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS resources_asset_tag_unique_idx ON resources (lower(asset_tag)) WHERE asset_tag IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS resources_serial_unique_idx ON resources (lower(serial_number)) WHERE serial_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS resources_category_idx ON resources (category_id);
CREATE INDEX IF NOT EXISTS resources_status_idx ON resources (status);
CREATE INDEX IF NOT EXISTS resources_campus_idx ON resources (campus_id);
CREATE INDEX IF NOT EXISTS resources_building_idx ON resources (building_id);
CREATE INDEX IF NOT EXISTS resources_room_idx ON resources (room_id);
CREATE INDEX IF NOT EXISTS resources_department_idx ON resources (department_id);
CREATE INDEX IF NOT EXISTS resources_search_idx ON resources (lower(name), lower(asset_tag));

CREATE TABLE IF NOT EXISTS equipment_details (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL UNIQUE REFERENCES resources(id) ON DELETE CASCADE,
  equipment_type varchar(100),
  specifications jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicle_details (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL UNIQUE REFERENCES resources(id) ON DELETE CASCADE,
  license_plate varchar(50),
  vin varchar(100),
  mileage numeric(12, 2),
  fuel_type varchar(50),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS vehicle_license_plate_unique_idx ON vehicle_details (lower(license_plate)) WHERE license_plate IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS vehicle_vin_unique_idx ON vehicle_details (lower(vin)) WHERE vin IS NOT NULL;

CREATE TABLE IF NOT EXISTS resource_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  file_name varchar(255) NOT NULL,
  file_path varchar(500) NOT NULL,
  mime_type varchar(100) NOT NULL,
  file_size integer NOT NULL CHECK (file_size > 0),
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS resource_images_resource_idx ON resource_images (resource_id);

CREATE TABLE IF NOT EXISTS resource_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE RESTRICT,
  assigned_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  department_id uuid REFERENCES departments(id) ON DELETE RESTRICT,
  assignment_date timestamptz NOT NULL DEFAULT now(),
  expected_return_date timestamptz,
  actual_return_date timestamptz,
  purpose text,
  notes text,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'RETURNED', 'OVERDUE', 'CANCELLED')),
  assigned_by uuid REFERENCES users(id) ON DELETE SET NULL,
  return_condition varchar(20) CHECK (return_condition IN ('NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS resource_assignments_active_unique_idx
  ON resource_assignments (resource_id) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS resource_assignments_user_idx ON resource_assignments (assigned_user_id);
CREATE INDEX IF NOT EXISTS resource_assignments_department_idx ON resource_assignments (department_id);

CREATE TABLE IF NOT EXISTS resource_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE RESTRICT,
  from_campus_id uuid REFERENCES campuses(id) ON DELETE SET NULL,
  to_campus_id uuid REFERENCES campuses(id) ON DELETE SET NULL,
  from_building_id uuid REFERENCES buildings(id) ON DELETE SET NULL,
  to_building_id uuid REFERENCES buildings(id) ON DELETE SET NULL,
  from_floor_id uuid REFERENCES floors(id) ON DELETE SET NULL,
  to_floor_id uuid REFERENCES floors(id) ON DELETE SET NULL,
  from_room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  to_room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  from_department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  to_department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  transfer_date timestamptz NOT NULL DEFAULT now(),
  requested_by uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reason varchar(500) NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS resource_movements_resource_idx ON resource_movements (resource_id, created_at DESC);

CREATE TABLE IF NOT EXISTS inventory_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL UNIQUE REFERENCES resources(id) ON DELETE CASCADE,
  quantity_on_hand numeric(12, 2) NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  quantity_reserved numeric(12, 2) NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
  unit varchar(30) NOT NULL DEFAULT 'units',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE RESTRICT,
  transaction_type varchar(20) NOT NULL CHECK (transaction_type IN ('STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT')),
  quantity numeric(12, 2) NOT NULL CHECK (quantity > 0),
  balance_after numeric(12, 2) NOT NULL CHECK (balance_after >= 0),
  reason varchar(500) NOT NULL,
  notes text,
  performed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inventory_transactions_resource_idx ON inventory_transactions (resource_id, created_at DESC);
