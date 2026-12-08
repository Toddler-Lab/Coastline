CREATE INDEX ride_vehicle_offers_status_created_at_idx ON ride_vehicle_offers(status,created_at);
CREATE INDEX ride_jobs_status_auto_settle_at_idx ON ride_jobs(status,auto_settle_at);
-- Rollback: the additive indexes may be retained without changing application behavior.
