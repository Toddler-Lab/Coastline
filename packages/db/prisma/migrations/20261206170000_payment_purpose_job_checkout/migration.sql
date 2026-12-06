-- Forward-only. Rollback: disable new checkouts; retain payment purpose/history.
CREATE TYPE "PaymentPurpose" AS ENUM ('FULL', 'DEPOSIT', 'BALANCE');
ALTER TABLE payments ADD COLUMN purpose "PaymentPurpose" NOT NULL DEFAULT 'FULL';
UPDATE payments SET purpose = CASE
  WHEN external_ref ~ '-(DISP-|AUTO-)?BAL($|-)' THEN 'BALANCE'::"PaymentPurpose"
  WHEN reservation_id IS NOT NULL OR photo_job_id IS NOT NULL OR ride_job_id IS NOT NULL
    THEN 'DEPOSIT'::"PaymentPurpose"
  ELSE 'FULL'::"PaymentPurpose" END;
ALTER TABLE photo_jobs ADD COLUMN hold_expires_at timestamptz(6), ADD COLUMN checkout_purpose "PaymentPurpose";
ALTER TABLE ride_jobs ADD COLUMN hold_expires_at timestamptz(6), ADD COLUMN checkout_purpose "PaymentPurpose";
CREATE INDEX photo_jobs_checkout_due ON photo_jobs(hold_expires_at) WHERE hold_expires_at IS NOT NULL;
CREATE INDEX ride_jobs_checkout_due ON ride_jobs(hold_expires_at) WHERE hold_expires_at IS NOT NULL;
