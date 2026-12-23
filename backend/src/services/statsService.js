
const pool = require("../db/pool");

const TODAY_REVENUE_SQL = `
  COALESCE((
    SELECT SUM(p.amount)
    FROM payments p
    WHERE p.gym_id = g.id
      AND p.paid_at >= (
        (NOW() AT TIME ZONE 'Asia/Kolkata')::date::timestamp
        AT TIME ZONE 'Asia/Kolkata'
      )
      AND p.paid_at < (
        ((NOW() AT TIME ZONE 'Asia/Kolkata')::date + 1)::timestamp
        AT TIME ZONE 'Asia/Kolkata'
      )
  ), 0)::numeric AS today_revenue
`;

async function listGyms() {
  const { rows } = await pool.query(`
    SELECT
      g.id,
      g.name,
      g.city,
      g.capacity,
      g.status,
      COUNT(c.id)::int AS current_occupancy,
      ${TODAY_REVENUE_SQL}
    FROM gyms g
    LEFT JOIN checkins c
      ON c.gym_id = g.id
      AND c.checked_out IS NULL
    GROUP BY g.id
    ORDER BY g.name
  `);

  return rows;
}

async function gymLive(id) {
  const result = await pool.query(`
    SELECT
      g.id,
      g.name,
      g.city,
      g.capacity,
      g.status,
      COUNT(c.id)::int AS current_occupancy,
      ${TODAY_REVENUE_SQL}
    FROM gyms g
    LEFT JOIN checkins c
      ON c.gym_id = g.id
      AND c.checked_out IS NULL
    WHERE g.id = $1
    GROUP BY g.id
  `, [id]);

  if (!result.rowCount) {
    return null;
  }

  const [events, anomalies] = await Promise.all([
    pool.query(
      `SELECT id, member_id, checked_in
       FROM checkins
       WHERE gym_id = $1
       ORDER BY checked_in DESC
       LIMIT 10`,
      [id]
    ),
    pool.query(
      `SELECT *
       FROM anomalies
       WHERE gym_id = $1
         AND resolved = false
         AND dismissed = false
       ORDER BY detected_at DESC`,
      [id]
    )
  ]);

  return {
    ...result.rows[0],
    recent_events: events.rows,
    anomalies: anomalies.rows
  };
}

async function gymAnalytics(id, range = "7d") {
  if (!["7d", "30d", "90d"].includes(range)) {
    throw new Error("dateRange must be 7d, 30d, or 90d");
  }

  const days = Number.parseInt(range, 10);

  const [heatmap, plans, churn, ratio] = await Promise.all([

    // Heatmap: selected date range with explicit IST day/hour grouping.
    pool.query(
      `SELECT
         EXTRACT(
           DOW FROM (c.checked_in AT TIME ZONE 'Asia/Kolkata')
         )::int AS day_of_week,
         EXTRACT(
           HOUR FROM (c.checked_in AT TIME ZONE 'Asia/Kolkata')
         )::int AS hour_of_day,
         COUNT(*)::int AS checkin_count
       FROM checkins c
       WHERE c.gym_id = $1
         AND c.checked_in >= NOW() - ($2::int * INTERVAL '1 day')
       GROUP BY
         EXTRACT(DOW FROM (c.checked_in AT TIME ZONE 'Asia/Kolkata')),
         EXTRACT(HOUR FROM (c.checked_in AT TIME ZONE 'Asia/Kolkata'))
       ORDER BY day_of_week, hour_of_day`,
      [id, days]
    ),

    // Plan revenue: same selected rolling date range.
    pool.query(
      `SELECT
         plan_type,
         SUM(amount)::numeric AS revenue
       FROM payments
       WHERE gym_id = $1
         AND paid_at >= NOW() - ($2::int * INTERVAL '1 day')
       GROUP BY plan_type
       ORDER BY plan_type`,
      [id, days]
    ),

    // Churn risk: active members whose last visit was over 45 days ago.
    pool.query(
      `SELECT
         id,
         name,
         last_checkin_at,
         CASE
           WHEN last_checkin_at < NOW() - INTERVAL '60 days'
             THEN 'CRITICAL'
           ELSE 'HIGH'
         END AS risk
       FROM members
       WHERE gym_id = $1
         AND status = 'active'
         AND last_checkin_at < NOW() - INTERVAL '45 days'
       ORDER BY last_checkin_at ASC
       LIMIT 500`,
      [id]
    ),

    // Member mix.
    pool.query(
      `SELECT
         member_type,
         COUNT(*)::int AS count
       FROM members
       WHERE gym_id = $1
       GROUP BY member_type
       ORDER BY member_type`,
      [id]
    )
  ]);

  return {
    heatmap: heatmap.rows,
    revenue_by_plan: plans.rows,
    churn_risk: churn.rows,
    member_mix: ratio.rows
  };
}

module.exports = {
  listGyms,
  gymLive,
  gymAnalytics
};
