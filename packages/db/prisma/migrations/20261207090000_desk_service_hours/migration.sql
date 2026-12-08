-- Forward-only: preserve any operator-configured values. Existing complaint targets are snapshots.
INSERT INTO settings (key, value, description, updated_at)
VALUES ('desk_open_hour', '9'::jsonb, 'Daily desk opening hour in Asia/Dhaka (0–23)', NOW()),
       ('desk_close_hour', '17'::jsonb, 'Daily desk closing hour in Asia/Dhaka (0–24); earlier means overnight', NOW())
ON CONFLICT (key) DO NOTHING;
-- Rollback: configure 0–24 to recover elapsed-hour targets. Retain historical targets and settings.
