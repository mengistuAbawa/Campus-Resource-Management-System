ALTER TABLE buildings
  ADD COLUMN IF NOT EXISTS image_url varchar(500),
  ADD COLUMN IF NOT EXISTS image_alt varchar(200);

DO $$
DECLARE
  v_campus_id uuid;
  v_department_id uuid;
  v_building_id uuid;
  v_floor_id uuid;
  department_names text[] := ARRAY[
    'Computer Science','Information Systems','Software Engineering','Electrical Engineering','Civil Engineering',
    'Accounting and Finance','Management','Economics','Natural Science','Social Science'
  ];
  department_codes text[] := ARRAY[
    'CS','IS','SE','EE','CE','ACFN','MGMT','ECON','NATS','SOCS'
  ];
  building_names text[] := ARRAY[
    'Science and Technology Building','Information Systems Building','Engineering Block','Electrical Engineering Block','Civil Engineering Block',
    'Business and Economics Building','Management Building','Natural Science Building','Social Science Building','Central Administration Building'
  ];
  i integer;
  r integer;
BEGIN
  INSERT INTO campuses (
    name, campus_code, description, address, city, region, country, latitude, longitude, status
  ) VALUES (
    'Injibara University','INU','Injibara University main campus','Injibara, Awi Zone','Injibara','Amhara Region','Ethiopia',
    10.959227,36.934070,'ACTIVE'
  )
  ON CONFLICT ((lower(campus_code))) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    address = EXCLUDED.address,
    city = EXCLUDED.city,
    region = EXCLUDED.region,
    country = EXCLUDED.country,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    status = EXCLUDED.status,
    updated_at = now()
  RETURNING id INTO v_campus_id;

  FOR i IN 1..10 LOOP
    INSERT INTO departments (name, code, description, campus_id, is_active)
    VALUES (
      department_names[i],
      'INU-' || department_codes[i],
      department_names[i] || ' department at Injibara University',
      v_campus_id,
      true
    )
    ON CONFLICT (campus_id, lower(code)) WHERE campus_id IS NOT NULL DO UPDATE SET
      name = EXCLUDED.name,
      description = EXCLUDED.description,
      is_active = EXCLUDED.is_active,
      updated_at = now()
    RETURNING id INTO v_department_id;

    INSERT INTO buildings (
      campus_id, department_id, building_name, building_code, description, building_type,
      address, latitude, longitude, total_floors, status
    ) VALUES (
      v_campus_id,
      v_department_id,
      building_names[i],
      'INU-B' || lpad(i::text, 2, '0'),
      building_names[i] || ' at Injibara University',
      'academic',
      'Injibara University, Injibara',
      10.959227,
      36.934070,
      1,
      'ACTIVE'
    )
    ON CONFLICT (campus_id, lower(building_code)) DO UPDATE SET
      building_name = EXCLUDED.building_name,
      department_id = EXCLUDED.department_id,
      description = EXCLUDED.description,
      building_type = EXCLUDED.building_type,
      address = EXCLUDED.address,
      latitude = EXCLUDED.latitude,
      longitude = EXCLUDED.longitude,
      total_floors = EXCLUDED.total_floors,
      status = EXCLUDED.status,
      updated_at = now()
    RETURNING id INTO v_building_id;

    INSERT INTO floors (building_id, floor_number, floor_name, description, status)
    VALUES (
      v_building_id,
      1,
      'Ground Floor',
      'Main floor for ' || building_names[i],
      'ACTIVE'
    )
    ON CONFLICT (building_id, floor_number) DO UPDATE SET
      floor_name = EXCLUDED.floor_name,
      description = EXCLUDED.description,
      status = EXCLUDED.status,
      updated_at = now()
    RETURNING id INTO v_floor_id;

    FOR r IN 1..20 LOOP
      INSERT INTO rooms (
        floor_id, department_id, room_number, room_name, room_type,
        capacity, area, description, availability_status, status
      ) VALUES (
        v_floor_id,
        v_department_id,
        lpad(i::text, 2, '0') || '-' || lpad(r::text, 2, '0'),
        department_names[i] || ' Room ' || r::text,
        CASE WHEN r % 5 = 0 THEN 'laboratory' WHEN r % 5 = 4 THEN 'office' ELSE 'classroom' END,
        CASE WHEN r % 5 = 0 THEN 30 ELSE 40 END,
        CASE WHEN r % 5 = 0 THEN 75.00 ELSE 60.00 END,
        'Seeded room for ' || department_names[i] || ' at Injibara University',
        'AVAILABLE',
        'ACTIVE'
      )
      ON CONFLICT (floor_id, lower(room_number)) DO UPDATE SET
        department_id = EXCLUDED.department_id,
        room_name = EXCLUDED.room_name,
        room_type = EXCLUDED.room_type,
        capacity = EXCLUDED.capacity,
        area = EXCLUDED.area,
        description = EXCLUDED.description,
        availability_status = EXCLUDED.availability_status,
        status = EXCLUDED.status,
        updated_at = now();
    END LOOP;
  END LOOP;
END $$;
