ALTER TABLE ride_jobs ADD COLUMN policy_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb;
-- Existing rides have no recorded policy; an empty snapshot preserves that fact.
-- New package jobs copy the canonical listing policy at booking time.
-- Rollback: retain historical snapshots rather than rewriting accepted booking terms.
