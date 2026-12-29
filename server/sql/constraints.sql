-- Full PostgreSQL only (requires btree_gist). Apply after runtime.sql.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Validates every referenced field sequentially before constructing tsrange.
-- Returns NULL on invalid/non-Confirmed payloads so GiST never raises cast errors.
CREATE OR REPLACE FUNCTION bazaar.appointment_slot(payload jsonb)
RETURNS tsrange
LANGUAGE plpgsql
IMMUTABLE
STRICT
AS $$
DECLARE
  v_date text;
  v_time text;
  v_dur_node jsonb;
  v_dur int;
  v_start timestamp;
BEGIN
  IF jsonb_typeof(payload) <> 'object' THEN
    RETURN NULL;
  END IF;

  IF payload->>'status' <> 'Confirmed'
     OR length(btrim(coalesce(payload->>'serviceId', ''))) = 0 THEN
    RETURN NULL;
  END IF;

  v_date := payload->>'eventDate';
  v_time := payload->>'timeSlot';
  IF NOT bazaar.is_valid_iso_date(v_date)
     OR coalesce(v_time, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' THEN
    RETURN NULL;
  END IF;

  v_dur_node := payload->'durationMinutes';
  IF v_dur_node IS NULL OR jsonb_typeof(v_dur_node) = 'null' THEN
    -- Preserve full-day blocking when Confirmed appointment has no approved duration.
    v_start := make_timestamp(
      split_part(v_date, '-', 1)::int,
      split_part(v_date, '-', 2)::int,
      split_part(v_date, '-', 3)::int,
      0, 0, 0
    );
    RETURN tsrange(v_start, v_start + interval '1 day', '[)');
  END IF;

  IF jsonb_typeof(v_dur_node) <> 'number'
     OR (payload->>'durationMinutes') !~ '^[1-9][0-9]{0,5}$' THEN
    RETURN NULL;
  END IF;

  v_dur := (payload->>'durationMinutes')::int;
  v_start := make_timestamp(
    split_part(v_date, '-', 1)::int,
    split_part(v_date, '-', 2)::int,
    split_part(v_date, '-', 3)::int,
    split_part(v_time, ':', 1)::int,
    split_part(v_time, ':', 2)::int,
    0
  );
  RETURN tsrange(v_start, v_start + make_interval(mins => v_dur), '[)');
END;
$$;

ALTER TABLE bazaar.appointments
  ADD CONSTRAINT appointments_no_confirmed_overlap
  EXCLUDE USING gist (
    service WITH =,
    bazaar.appointment_slot(data) WITH &&
  )
  WHERE (data->>'status' = 'Confirmed');
