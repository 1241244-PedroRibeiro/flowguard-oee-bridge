CREATE TABLE bridge_events (
  id uuid PRIMARY KEY,
  payload_hash text NOT NULL CHECK (length(payload_hash) = 64),
  alert jsonb NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','RETRY','CORRELATED','BLOCKED')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  correlation jsonb,
  error text,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_token uuid,
  lease_until timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'PROCESSING') = (lease_token IS NOT NULL AND lease_until IS NOT NULL))
);
CREATE INDEX bridge_events_due ON bridge_events(next_attempt_at, received_at)
  WHERE status IN ('PENDING','RETRY','PROCESSING');
CREATE INDEX bridge_events_received ON bridge_events(received_at DESC, id DESC);
