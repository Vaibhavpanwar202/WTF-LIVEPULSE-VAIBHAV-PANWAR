
const express = require("express");
const pool = require("../db/pool");
const stats = require("../services/statsService");
const anomalies = require("../services/anomalyService");
const simulator = require("../services/simulatorService");

const router = express.Router();

// Validate PostgreSQL UUID format before database queries.
function isValidUuid(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Check whether a gym exists.
async function gymExists(id) {
  const result = await pool.query(
    "SELECT 1 FROM gyms WHERE id = $1",
    [id]
  );

  return result.rowCount > 0;
}

// Get all gyms with today's revenue and occupancy.
router.get("/gyms", async (req, res, next) => {
  try {
    res.json({
      data: await stats.listGyms()
    });
  } catch (e) {
    next(e);
  }
});

// Get live details for one gym.
router.get("/gyms/:id/live", async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidUuid(id)) {
      return res.status(400).json({
        error: "Invalid gym ID"
      });
    }

    const data = await stats.gymLive(id);

    if (!data) {
      return res.status(404).json({
        error: "Gym not found"
      });
    }

    res.json({ data });
  } catch (e) {
    next(e);
  }
});

// Get analytics for one gym.
router.get("/gyms/:id/analytics", async (req, res, next) => {
  try {
    const { id } = req.params;
    const range = req.query.dateRange || "7d";

    if (!isValidUuid(id)) {
      return res.status(400).json({
        error: "Invalid gym ID"
      });
    }

    if (!["7d", "30d", "90d"].includes(range)) {
      return res.status(400).json({
        error: "dateRange must be 7d, 30d, or 90d"
      });
    }

    if (!(await gymExists(id))) {
      return res.status(404).json({
        error: "Gym not found"
      });
    }

    const data = await stats.gymAnalytics(id, range);

    res.json({ data });
  } catch (e) {
    next(e);
  }
});

// Get active, non-dismissed anomalies.
router.get("/anomalies", async (req, res, next) => {
  try {
    const values = [];
    const where = [
      "a.resolved = false",
      "a.dismissed = false"
    ];

    if (req.query.gym_id) {
      if (!isValidUuid(req.query.gym_id)) {
        return res.status(400).json({
          error: "Invalid gym ID"
        });
      }

      values.push(req.query.gym_id);
      where.push(`a.gym_id = $${values.length}`);
    }

    if (req.query.severity) {
      values.push(req.query.severity);
      where.push(`a.severity = $${values.length}`);
    }

    const result = await pool.query(
      `SELECT a.*, g.name AS gym_name
       FROM anomalies a
       JOIN gyms g ON g.id = a.gym_id
       WHERE ${where.join(" AND ")}
       ORDER BY a.detected_at DESC`,
      values
    );

    res.json({
      data: result.rows
    });
  } catch (e) {
    next(e);
  }
});

// Dismiss an anomaly.
router.patch("/anomalies/:id/dismiss", async (req, res, next) => {
  try {
    const result = await anomalies.dismissAnomaly(req.params.id);

    if (result.status === "not_found") {
      return res.status(404).json({
        error: "Anomaly not found"
      });
    }

    if (result.status === "forbidden") {
      return res.status(403).json({
        error: "Critical anomalies cannot be dismissed"
      });
    }

    res.json({
      data: result.anomaly
    });
  } catch (e) {
    next(e);
  }
});

// Get 30-day revenue comparison across gyms.
router.get("/analytics/cross-gym", async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        g.id AS gym_id,
        g.name AS gym_name,
        COALESCE(SUM(p.amount), 0)::numeric AS total_revenue
      FROM gyms g
      LEFT JOIN payments p
        ON p.gym_id = g.id
        AND p.paid_at >= NOW() - INTERVAL '30 days'
      GROUP BY g.id
      ORDER BY total_revenue DESC
    `);

    res.json({
      data: result.rows.map((r, i) => ({
        ...r,
        rank: i + 1
      }))
    });
  } catch (e) {
    next(e);
  }
});

// Generate a controlled membership payment.
router.post("/simulator/payment", async (req, res) => {
  try {
    const { gym_id } = req.body || {};

    if (!gym_id) {
      return res.status(400).json({
        error: "gym_id is required"
      });
    }

    if (!isValidUuid(gym_id)) {
      return res.status(400).json({
        error: "Invalid gym ID"
      });
    }

    const payment = await simulator.simulatePayment(gym_id);

    res.status(201).json({
      status: "success",
      data: payment
    });
  } catch (e) {
    res.status(400).json({
      error: e.message
    });
  }
});

// Generate the initial demo payment batch.
router.post("/simulator/payment/demo-batch", async (req, res) => {
  try {
    const targetAmount =
      Number(req.body?.targetAmount) || 200000;

    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return res.status(400).json({
        error: "targetAmount must be a positive number"
      });
    }

    const result = await simulator.generateDemoRevenue(targetAmount);

    res.status(201).json({
      status: "success",
      message: "Demo payment batch generated",
      data: result
    });
  } catch (e) {
    res.status(400).json({
      error: e.message
    });
  }
});

// Start automatic demo payment simulation.
router.post("/simulator/payment/start", async (req, res) => {
  try {
    const intervalMs =
      Number(req.body?.intervalMs) || 30000;

    if (!Number.isFinite(intervalMs) || intervalMs < 5000) {
      return res.status(400).json({
        error: "intervalMs must be at least 5000"
      });
    }

    const result = simulator.startPaymentSimulation(intervalMs);

    res.json({
      status: "success",
      message: "Automatic demo payment simulation started",
      data: result
    });
  } catch (e) {
    res.status(400).json({
      error: e.message
    });
  }
});

// Stop automatic payment simulation.
router.post("/simulator/payment/stop", async (req, res, next) => {
  try {
    const result = simulator.stopPaymentSimulation();

    res.json({
      status: "success",
      data: result
    });
  } catch (e) {
    next(e);
  }
});

// Get automatic payment simulation status.
router.get("/simulator/payment/status", async (req, res, next) => {
  try {
    const result = simulator.getPaymentSimulationStatus();

    res.json({
      status: "success",
      data: result
    });
  } catch (e) {
    next(e);
  }
});

// Start the check-in/check-out simulator.
router.post("/simulator/start", async (req, res) => {
  try {
    const result = await simulator.start(req.body?.speed || 1);

    res.json(result);
  } catch (e) {
    res.status(400).json({
      error: e.message
    });
  }
});

// Stop the check-in/check-out simulator.
router.post("/simulator/stop", async (req, res, next) => {
  try {
    res.json(await simulator.stop());
  } catch (e) {
    next(e);
  }
});

// Reset the check-in/check-out simulator.
router.post("/simulator/reset", async (req, res, next) => {
  try {
    res.json(await simulator.reset());
  } catch (e) {
    next(e);
  }
});

module.exports = router;
