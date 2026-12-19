-- V1
SELECT COUNT(*) AS gyms FROM gyms;
-- V2
SELECT COUNT(*) AS members FROM members;
-- V3
SELECT COUNT(*) AS active_members FROM members WHERE status='active';
-- V4
SELECT COUNT(*) AS checkins FROM checkins;
-- V5
SELECT COUNT(*) AS open_checkins FROM checkins WHERE checked_out IS NULL;
-- V6
SELECT COUNT(*) AS payments FROM payments;
-- V7
SELECT COUNT(*) AS churn_risk FROM members WHERE last_checkin_at < NOW()-INTERVAL '45 days' AND status='active';
-- V8
SELECT COUNT(*) AS bandra_open FROM checkins WHERE gym_id=(SELECT id FROM gyms WHERE name ILIKE '%Bandra%') AND checked_out IS NULL;
-- V9
SELECT COUNT(*) AS velachery_open FROM checkins WHERE gym_id=(SELECT id FROM gyms WHERE name ILIKE '%Velachery%') AND checked_out IS NULL;
-- V10
SELECT SUM(amount) AS bandra_30d_revenue FROM payments WHERE gym_id=(SELECT id FROM gyms WHERE name ILIKE '%Bandra%') AND paid_at >= NOW()-INTERVAL '30 days';
