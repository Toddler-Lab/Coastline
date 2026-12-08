ALTER TABLE tour_routes ADD COLUMN attribution text NOT NULL DEFAULT 'Coastline fixture geometry (not a verified road route)';
UPDATE tour_routes SET attribution = '© OpenStreetMap contributors · Routing via OSRM'
WHERE geometry_source ILIKE '%OSRM%' OR geometry_source ILIKE '%OpenStreetMap%';
-- Rollback: retain stored source attribution when rolling back application code.
