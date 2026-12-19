const express = require("express");
const cors = require("cors");
const http = require("http");
const pool = require("./db/pool");
const api = require("./routes/api");
const { attachWebSocket } = require("./websocket/hub");
const { runAnomalyChecks } = require("./services/anomalyService");

const app = express();
app.use(cors());
app.use(express.json());
app.get("/", (_req,res) => res.json({ name: "WTF LIVEPULSE API", version: "1.0.0" }));
app.get("/api/health", async (_req,res) => {
  try {
    const result = await pool.query("SELECT NOW() AS database_time");
    res.json({ success: true, application: "WTF LIVEPULSE", status: "running", database: "connected", database_time: result.rows[0].database_time });
  } catch (err) {
    res.status(503).json({ success: false, database: "unavailable", error: err.message });
  }
});
app.use("/api", api);
app.use((err,_req,res,_next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const server = http.createServer(app);
attachWebSocket(server);

async function start() {
  const port = Number(process.env.PORT || 3001);
  // Ensure PostgreSQL is ready before starting background jobs.
  await pool.query("SELECT 1");
  server.listen(port, "0.0.0.0", () => console.log(`WTF LIVEPULSE API listening on ${port}`));
  const checkMs = Number(process.env.ANOMALY_CHECK_INTERVAL_MS || 30000);
  const detect = () => runAnomalyChecks().catch(err => console.error("Anomaly detector:", err.message));
  detect();
  setInterval(detect, checkMs);
  setInterval(() => pool.query("REFRESH MATERIALIZED VIEW CONCURRENTLY gym_hourly_stats").catch(err => console.error("MV refresh:", err.message)), 15 * 60 * 1000);
}

if (require.main === module) {
  start().catch(err => { console.error("Backend startup failed:", err); process.exit(1); });
}
module.exports = { app, server, start };
