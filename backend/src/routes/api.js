
const express = require("express");
const pool = require("../db/pool");
const stats = require("../services/statsService");
const anomalies = require("../services/anomalyService");
const simulator = require("../services/simulatorService");

const router = express.Router();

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
    const data = await stats.gymLive(req.params.id);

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
router.get("/gyms/:id/analytics", async (req, res) => {
  try {
    const data = await stats.gymAnalytics(
      req.params.id,
      req.query.dateRange || "7d"
    );

    res.json({ data });
  } catch (e) {
    res.status(400).json({
      error: e.message
    });
  }
});

// Get active anomalies.
router.get("/anomalies", async (req, res, next) => {
  try {
    const values = [];
    const where = ["resolved = false"];

    if (req.query.gym_id) {
      values.push(req.query.gym_id);
      where.push(`gym_id = $${values.length}`);
    }

    if (req.query.severity) {
      values.push(req.query.severity);
      where.push(`severity = $${values.length}`);
    }

    const result = await pool.query(
      `SELECT a.*, g.name AS gym_name
       FROM anomalies a
       JOIN gyms g ON g.id = a.gym_id
       WHERE ${where.join(" AND ")}
       ORDER BY detected_at DESC`,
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

// NEW: Generate a controlled membership payment.
router.post("/simulator/payment", async (req, res) => {
  try {
    const { gym_id } = req.body;

    if (!gym_id) {
      return res.status(400).json({
        error: "gym_id is required"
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

// Start the check-in/check-out simulator.
router.post("/simulator/start", async (req, res) => {
  try {
    const result = await simulator.start(req.body.speed || 1);

    res.json(result);
  } catch (e) {
    res.status(400).json({
      error: e.message
    });
  }
});

// Stop the simulator.
router.post("/simulator/stop", async (req, res, next) => {
  try {
    res.json(await simulator.stop());
  } catch (e) {
    next(e);
  }
});

// Reset the simulator.
router.post("/simulator/reset", async (req, res, next) => {
  try {
    res.json(await simulator.reset());
  } catch (e) {
    next(e);
  }
});

// Export router LAST.
module.exports = router;
