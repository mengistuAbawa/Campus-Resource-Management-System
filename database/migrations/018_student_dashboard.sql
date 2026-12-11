ALTER TABLE bookings ALTER COLUMN department_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS bookings_overlap_room_idx
  ON bookings(room_id, start_at, end_at)
  WHERE room_id IS NOT NULL AND status IN ('PENDING', 'APPROVED');

CREATE INDEX IF NOT EXISTS bookings_overlap_resource_idx
  ON bookings(resource_id, start_at, end_at)
  WHERE resource_id IS NOT NULL AND status IN ('PENDING', 'APPROVED');

CREATE INDEX IF NOT EXISTS bookings_requested_by_idx
  ON bookings(requested_by, start_at DESC);
