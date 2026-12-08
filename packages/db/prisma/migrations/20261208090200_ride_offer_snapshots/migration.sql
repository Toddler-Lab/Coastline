ALTER TABLE ride_vehicle_offers ADD COLUMN package_snapshot jsonb, ADD COLUMN job_id uuid;
CREATE UNIQUE INDEX ride_vehicle_offers_job_id_key ON ride_vehicle_offers(job_id);
ALTER TABLE ride_vehicle_offers ADD CONSTRAINT ride_vehicle_offers_job_id_fkey FOREIGN KEY(job_id) REFERENCES ride_jobs(id) ON DELETE RESTRICT ON UPDATE CASCADE;
-- Old open offers used client-supplied prices: retain history, withdraw from acceptance, and audit.
WITH declined AS (
 UPDATE ride_vehicle_offers SET status='DECLINED',updated_at=now() WHERE status IN ('PENDING','COUNTERED') RETURNING id
)
INSERT INTO audit_events(id,actor_user_id,action,entity_type,entity_id,details,created_at)
SELECT gen_random_uuid(),NULL,'ride.offer.legacy_declined','RideVehicleOffer',id::text,'{"reason":"Missing server package snapshot"}'::jsonb,now() FROM declined;
-- Rollback: retain snapshot/link columns and history; never restore untrusted legacy offers.
