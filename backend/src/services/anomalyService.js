const pool = require("../db/pool");
const { broadcast } = require("../websocket/hub");

async function upsertActiveAnomaly(gymId, type, severity, message) {
  const existing = await pool.query(
    "SELECT id FROM anomalies WHERE gym_id=$1 AND type=$2 AND resolved=false LIMIT 1",
    [gymId, type]
  );
  if (existing.rowCount) return null;
  const result = await pool.query(
    `INSERT INTO anomalies (gym_id,type,severity,message)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [gymId, type, severity, message]
  );
  broadcast("ANOMALY_DETECTED", { anomaly: result.rows[0] });
  return result.rows[0];
}

async function runAnomalyChecks() {
  // Zero-checkin alert: operational hours are read from each gym.
  const zero = await pool.query(`
    SELECT g.id,g.name,g.opens_at,g.closes_at
    FROM gyms g
    WHERE g.status='active'
      AND LOCALTIME >= g.opens_at AND LOCALTIME < g.closes_at
      AND NOT EXISTS (
        SELECT 1 FROM checkins c
        WHERE c.gym_id=g.id AND c.checked_in >= NOW() - INTERVAL '2 hours'
      )
  `);
  for (const gym of zero.rows) {
    await upsertActiveAnomaly(gym.id, "zero_checkins", "warning",
      `${gym.name}: no check-ins recorded in the last two hours during operating hours.`);
  }

  // Capacity alert at 90%; resolve only after falling below 85%.
  const occupancy = await pool.query(`
    SELECT g.id,g.name,g.capacity,COUNT(c.id)::int AS current_occupancy
    FROM gyms g LEFT JOIN checkins c
      ON c.gym_id=g.id AND c.checked_out IS NULL
    WHERE g.status='active'
    GROUP BY g.id
  `);
  for (const gym of occupancy.rows) {
    const ratio = gym.current_occupancy / gym.capacity;
    if (ratio > 0.90) {
      await upsertActiveAnomaly(gym.id, "capacity_breach", "critical",
        `${gym.name}: occupancy ${gym.current_occupancy}/${gym.capacity} exceeds 90% capacity.`);
    } else if (ratio < 0.85) {
      const resolved = await pool.query(
        `UPDATE anomalies SET resolved=true,resolved_at=NOW()
         WHERE gym_id=$1 AND type='capacity_breach' AND resolved=false RETURNING *`,
        [gym.id]
      );
      resolved.rows.forEach(anomaly => broadcast("ANOMALY_RESOLVED", { anomaly }));
    }
  }

  // Compare revenue today with the same weekday last week.
  const revenue = await pool.query(`
    SELECT g.id,g.name,
      COALESCE((SELECT SUM(p.amount) FROM payments p
        WHERE p.gym_id=g.id AND p.paid_at >= CURRENT_DATE),0) AS today_revenue,
      COALESCE((SELECT SUM(p.amount) FROM payments p
        WHERE p.gym_id=g.id
          AND p.paid_at >= CURRENT_DATE - INTERVAL '7 days'
          AND p.paid_at < CURRENT_DATE - INTERVAL '6 days'),0) AS last_week_revenue
    FROM gyms g WHERE g.status='active'
  `);
  for (const gym of revenue.rows) {
    const today = Number(gym.today_revenue);
    const last = Number(gym.last_week_revenue);
    if (last >= 15000 && today <= last * 0.70) {
      await upsertActiveAnomaly(gym.id, "revenue_drop", "warning",
        `${gym.name}: revenue is at least 30% below the same weekday last week.`);
    } else if (last > 0 && today >= last * 0.80) {
      const resolved = await pool.query(
        `UPDATE anomalies SET resolved=true,resolved_at=NOW()
         WHERE gym_id=$1 AND type='revenue_drop' AND resolved=false RETURNING *`,
        [gym.id]
      );
      resolved.rows.forEach(anomaly => broadcast("ANOMALY_RESOLVED", { anomaly }));
    }
  }
}

async function dismissAnomaly(id) {
  const result = await pool.query("SELECT * FROM anomalies WHERE id=$1", [id]);
  if (!result.rowCount) return { status: "not_found" };
  if (result.rows[0].severity === "critical") return { status: "forbidden" };
  const updated = await pool.query(
    "UPDATE anomalies SET dismissed=true WHERE id=$1 RETURNING *", [id]
  );
  return { status: "ok", anomaly: updated.rows[0] };
}

module.exports = { runAnomalyChecks, dismissAnomaly };
