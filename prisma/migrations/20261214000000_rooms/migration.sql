-- Séjoura · M2 : chambres (types, tarifs, états).
SET search_path = sejoura, pg_temp;

CREATE TYPE room_type AS ENUM ('STANDARD', 'CONFORT', 'SUITE');
CREATE TYPE room_state AS ENUM ('LIBRE', 'OCCUPEE', 'A_NETTOYER', 'MAINTENANCE');

CREATE TABLE room (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE RESTRICT,
  number text NOT NULL CHECK (number ~ '^[A-Za-z0-9-]{1,10}$'),
  type room_type NOT NULL,
  floor integer NOT NULL CHECK (floor BETWEEN 0 AND 30),
  rate integer NOT NULL CHECK (rate > 0),
  state room_state NOT NULL DEFAULT 'LIBRE',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, number)
);
CREATE INDEX room_org_floor_number_idx ON room (organization_id, floor, number);
CREATE INDEX room_org_state_idx ON room (organization_id, state);
