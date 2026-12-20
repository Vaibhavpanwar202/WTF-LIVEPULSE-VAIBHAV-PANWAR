
const pool = require("../db/pool");
const { broadcast } = require("../websocket/hub");

let timer = null;
let speed = 1;

// Existing check-in / check-out simulation.
async function tick() {
  const gyms = await pool.query(
    "SELECT id, name FROM gyms WHERE status = 'active'"
  );

  if (!gyms.rowCount) return;

  const gym = gyms.rows[Math.floor(Math.random() * gyms.rowCount)];

  const open = await pool.query(
    `SELECT id, member_id
     FROM checkins
     WHERE gym_id = $1 AND checked_out IS NULL
     ORDER BY random()
     LIMIT 1`,
    [gym.id]
  );

  if (open.rowCount && Math.random() < 0.55) {
    const session = open.rows[0];

    const result = await pool.query(
      "UPDATE checkins SET checked_out = NOW() WHERE id = $1 RETURNING *",
      [session.id]
    );

    broadcast("CHECKOUT_EVENT", {
      gym_id: gym.id,
      checkin: result.rows[0]
    });
  } else {
    const member = await pool.query(
      `SELECT id
       FROM members
       WHERE gym_id = $1 AND status = 'active'
       ORDER BY random()
       LIMIT 1`,
      [gym.id]
    );

    if (!member.rowCount) return;

    const result = await pool.query(
      `INSERT INTO checkins (member_id, gym_id, checked_in)
       VALUES ($1, $2, NOW())
       RETURNING *`,
      [member.rows[0].id, gym.id]
    );

    await pool.query(
      "UPDATE members SET last_checkin_at = NOW() WHERE id = $1",
      [member.rows[0].id]
    );

    broadcast("CHECKIN_EVENT", {
      gym_id: gym.id,
      checkin: result.rows[0]
    });
  }
}

// New controlled payment simulation.
async function simulatePayment(gymId) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Select a real active member from the selected active gym.
    const memberResult = await client.query(
      `SELECT
         m.id,
         m.name,
         m.plan_type,
         m.member_type,
         g.id AS gym_id,
         g.name AS gym_name
       FROM members m
       JOIN gyms g ON g.id = m.gym_id
       WHERE m.gym_id = $1
         AND m.status = 'active'
         AND g.status = 'active'
       ORDER BY random()
       LIMIT 1`,
      [gymId]
    );

    if (!memberResult.rowCount) {
      throw new Error("No active member found in the selected gym.");
    }

    const member = memberResult.rows[0];

    // Use the actual price for the member's existing plan.
    const prices = {
      monthly: 1499,
      quarterly: 3999,
      annual: 11999
    };

    const amount = prices[member.plan_type];

    if (!amount) {
      throw new Error("Invalid membership plan for selected member.");
    }

    const paymentResult = await client.query(
      `INSERT INTO payments (
         member_id,
         gym_id,
         amount,
         plan_type,
         payment_type,
         paid_at,
         notes
       )
       VALUES ($1, $2, $3, $4, $5, NOW(), $6)
       RETURNING
         id,
         member_id,
         gym_id,
         amount,
         plan_type,
         payment_type,
         paid_at,
         notes`,
      [
        member.id,
        member.gym_id,
        amount,
        member.plan_type,
        member.member_type,
        "Controlled payment simulation"
      ]
    );

    const payment = {
      ...paymentResult.rows[0],
      member_name: member.name,
      gym_name: member.gym_name
    };

    await client.query("COMMIT");

    // Broadcast only after the database transaction succeeds.
    broadcast("PAYMENT_EVENT", {
      gym_id: member.gym_id,
      payment,
      amount: Number(payment.amount)
    });

    return payment;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function start(requestedSpeed = 1) {
  const nextSpeed = Number(requestedSpeed);

  if (![1, 5, 10].includes(nextSpeed)) {
    throw new Error("Speed must be 1, 5, or 10");
  }

  speed = nextSpeed;

  if (timer) clearInterval(timer);

  await pool.query(
    "UPDATE simulator_state SET is_running = true, speed = $1, updated_at = NOW() WHERE id = 1",
    [speed]
  );

  timer = setInterval(() => {
    for (let i = 0; i < speed; i++) {
      tick().catch(err =>
        console.error("Simulator tick:", err.message)
      );
    }
  }, Number(process.env.SIMULATOR_INTERVAL_MS || 2000));

  return { status: "running", speed };
}

async function stop() {
  if (timer) clearInterval(timer);

  timer = null;

  await pool.query(
    "UPDATE simulator_state SET is_running = false, updated_at = NOW() WHERE id = 1"
  );

  return { status: "stopped" };
}

async function reset() {
  await stop();

  return { status: "reset", speed: 1 };
}

module.exports = {
  start,
  stop,
  reset,
  simulatePayment
};
