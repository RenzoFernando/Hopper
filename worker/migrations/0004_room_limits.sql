ALTER TABLE rooms ADD COLUMN inactivity_minutes INTEGER NOT NULL DEFAULT 5
  CHECK (inactivity_minutes BETWEEN 1 AND 60);

CREATE TABLE room_limits (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  max_rooms INTEGER NOT NULL CHECK (max_rooms BETWEEN 1 AND 12),
  lifetime_minutes INTEGER NOT NULL CHECK (lifetime_minutes BETWEEN 1 AND 60),
  inactivity_minutes INTEGER NOT NULL CHECK (inactivity_minutes BETWEEN 1 AND lifetime_minutes),
  max_file_bytes INTEGER NOT NULL CHECK (max_file_bytes BETWEEN 1 AND 536870912),
  max_bytes INTEGER NOT NULL CHECK (max_bytes BETWEEN max_file_bytes AND 1073741824),
  max_items INTEGER NOT NULL CHECK (max_items BETWEEN 1 AND 100)
);
