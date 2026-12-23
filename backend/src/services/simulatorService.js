
const pool = require("../db/pool");
const { broadcast } = require("../websocket/hub");

let timer = null;
let speed = 1;

// Independent automatic payment simulator.
let paymentTimer = null;
let paymentTickInProgress = false;
let paymentSimulationRunning = false;
let paymentIntervalMs = 30000;

const PLAN_PRICES = {
  monthly: 1499,
  quarterly: 3999,
  annual: 11999
};

// Permanent marker prevents accidental duplicate initial batches.
const DEMO_BATCH_MARKER = "WTF_LIVEPULSE_DEMO_INITIAL_BATCH_V1";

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

// Generate one simulated payment for an existing active member.
async function simulatePayment(gymId, source = "controlled") {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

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
    const amount = PLAN_PRICES[member.plan_type];

    if (!amount) {
      throw new Error("Invalid membership plan for selected member.");
    }

    const paymentType = ["new", "renewal"].includes(member.member_type)
      ? member.member_type
      : "new";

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
        paymentType,
        `DEMO SIMULATION: ${source} payment`
      ]
    );

    const payment = {
      ...paymentResult.rows[0],
      member_name: member.name,
      gym_name: member.gym_name
    };

    await client.query("COMMIT");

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

// Generate approximately the requested demo revenue across active gyms.
// Each gym receives an approximately equal revenue target.
// Existing payments and records are never deleted or modified.
async function generateDemoRevenue(targetAmount = 200000) {
  const target = Number(targetAmount);

  if (!Number.isFinite(target) || target < 1000 || target > 1000000) {
    throw new Error("Target must be between Rs. 1,000 and Rs. 10,00,000.");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent simultaneous or repeated initial batch generation.
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext($1))",
      [DEMO_BATCH_MARKER]
    );

    const existing = await client.query(
      `SELECT
         COUNT(*)::int AS payment_count,
         COALESCE(SUM(amount), 0)::numeric AS total_amount
       FROM payments
       WHERE notes = $1`,
      [DEMO_BATCH_MARKER]
    );

    if (existing.rows[0].payment_count > 0) {
      await client.query("COMMIT");

      return {
        status: "already_generated",
        message: "The initial demo revenue batch has already been generated.",
        payment_count: existing.rows[0].payment_count,
        total_amount: Number(existing.rows[0].total_amount)
      };
    }

    const gymsResult = await client.query(
      `SELECT id, name
       FROM gyms
       WHERE status = 'active'
       ORDER BY name`
    );

    if (!gymsResult.rowCount) {
      throw new Error("No active gyms found.");
    }

    const gyms = gymsResult.rows;
    const targetPerGym = target / gyms.length;

    let totalAmount = 0;
    let totalPayments = 0;
    const gymResults = [];

    for (const gym of gyms) {
      const membersResult = await client.query(
        `SELECT
           id,
           name,
           plan_type,
           member_type
         FROM members
         WHERE gym_id = $1
           AND status = 'active'
         ORDER BY random()`,
        [gym.id]
      );

      const members = membersResult.rows;

      if (!members.length) {
        throw new Error(`No active members found in ${gym.name}.`);
      }

      // Prefer lower-priced plans to keep the final target close.
      const eligibleMembers = members
        .map(member => ({
          ...member,
          amount: PLAN_PRICES[member.plan_type]
        }))
        .filter(member => member.amount > 0)
        .sort((a, b) => a.amount - b.amount);

      let gymRevenue = 0;
      let gymPaymentCount = 0;

      for (const member of eligibleMembers) {
        if (gymRevenue >= targetPerGym) break;

        const paymentType = ["new", "renewal"].includes(member.member_type)
          ? member.member_type
          : "new";

        await client.query(
          `INSERT INTO payments (
             member_id,
             gym_id,
             amount,
             plan_type,
             payment_type,
             paid_at,
             notes
           )
           VALUES ($1, $2, $3, $4, $5, NOW(), $6)`,
          [
            member.id,
            gym.id,
            member.amount,
            member.plan_type,
            paymentType,
            DEMO_BATCH_MARKER
          ]
        );

        gymRevenue += member.amount;
        gymPaymentCount++;
      }

      if (gymRevenue < targetPerGym) {
        throw new Error(
          `Insufficient eligible members in ${gym.name} to reach its demo target.`
        );
      }

      totalAmount += gymRevenue;
      totalPayments += gymPaymentCount;

      gymResults.push({
        gym_id: gym.id,
        gym_name: gym.name,
        payment_count: gymPaymentCount,
        demo_revenue: gymRevenue
      });
    }

    await client.query("COMMIT");

    // One event refreshes connected dashboards after the batch commits.
    broadcast("PAYMENT_BATCH_EVENT", {
      total_amount: totalAmount,
      payment_count: totalPayments,
      gym_count: gyms.length,
      gyms: gymResults,
      demo: true
    });

    return {
      status: "success",
      message: "Initial demo revenue batch generated successfully.",
      target_amount: target,
      total_amount: totalAmount,
      payment_count: totalPayments,
      gym_count: gyms.length,
      gyms: gymResults,
      demo: true
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Generate one automatic payment at each interval.
async function paymentTick() {
  if (paymentTickInProgress || !paymentSimulationRunning) {
    return;
  }

  paymentTickInProgress = true;

  try {
    const gyms = await pool.query(
      `SELECT id, name
       FROM gyms
       WHERE status = 'active'`
    );

    if (!gyms.rowCount) {
      throw new Error("No active gyms available.");
    }

    const gym = gyms.rows[
      Math.floor(Math.random() * gyms.rowCount)
    ];

    await simulatePayment(gym.id, "automatic");
  } catch (error) {
    console.error("Automatic payment simulation:", error.message);
  } finally {
    paymentTickInProgress = false;
  }
}

// Start automatic payment simulation independently.
async function startPaymentSimulation(intervalMs = 30000) {
  const interval = Number(intervalMs);

  if (!Number.isInteger(interval) || interval < 5000 || interval > 3600000) {
    throw new Error(
      "Payment interval must be between 5 seconds and 60 minutes."
    );
  }

  if (paymentTimer) {
    clearInterval(paymentTimer);
  }

  paymentIntervalMs = interval;
  paymentSimulationRunning = true;

  paymentTimer = setInterval(() => {
    paymentTick();
  }, paymentIntervalMs);

  return getPaymentSimulationStatus();
}

// Stop only automatic payment generation.
function stopPaymentSimulation() {
  if (paymentTimer) {
    clearInterval(paymentTimer);
  }

  paymentTimer = null;
  paymentSimulationRunning = false;

  return getPaymentSimulationStatus();
}

// Current in-memory payment simulator status.
function getPaymentSimulationStatus() {
  return {
    status: paymentSimulationRunning ? "running" : "stopped",
    running: paymentSimulationRunning,
    interval_ms: paymentIntervalMs,
    interval_seconds: paymentIntervalMs / 1000
  };
}

// Existing check-in/check-out simulator.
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
  simulatePayment,
  generateDemoRevenue,
  startPaymentSimulation,
  stopPaymentSimulation,
  getPaymentSimulationStatus
};
