ALTER TABLE tour_routes ADD COLUMN expires_at timestamptz(6) NOT NULL DEFAULT (now() + interval '30 days');
UPDATE tour_routes SET expires_at = created_at + interval '30 days';
CREATE INDEX tour_routes_expires_at_idx ON tour_routes(expires_at);
-- Rollback: retain the expiry column and continue the privacy purge; never restore expired data.
