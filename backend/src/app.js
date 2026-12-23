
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

app.get("/", (_req, res) => {
  res.json({
    name: "WTF LIVEPULSE API",
    version: "1.0.0"
  });
});

app.get("/api/health", async (_req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS database_time");

    res.json({
      success: true,
      application: "WTF LIVEPULSE",
      status: "running",
      database: "connected",
      database_time: result.rows[0].database_time
    });
  } catch (err) {
    console.error("Health check failed:", err.message);

    res.status(503).json({
      success: false,
      application: "WTF LIVEPULSE",
      status: "degraded",
      database: "unavailable"
    });
  }
});

app.use("/api", api);

app.use((err, _req, res, _next) => {
  console.error("API error:", err);

  res.status(500).json({
    success: false,
    error: "Internal server error"
  });
});

const server = http.createServer(app);

attachWebSocket(server);

// Wait before trying PostgreSQL again.
function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Retry database connection instead of exiting immediately.
async function waitForDatabase() {
  const maxAttempts = Number(
    process.env.DB_CONNECT_MAX_ATTEMPTS || 30
  );

  const retryDelay = Number(
    process.env.DB_CONNECT_RETRY_MS || 2000
  );

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await pool.query("SELECT 1");

      console.log("PostgreSQL connection established.");
      return;
    } catch (err) {
      console.error(
        `Database connection attempt ${attempt}/${maxAttempts} failed:`,
        err.message
      );

      if (attempt === maxAttempts) {
        throw new Error(
          `Unable to connect to PostgreSQL after ${maxAttempts} attempts`
        );
      }

      await wait(retryDelay);
    }
  }
}

async function start() {
  const port = Number(process.env.PORT || 3001);

  // Do not start the API or background jobs until DB is ready.
  await waitForDatabase();

  await new Promise((resolve, reject) => {
    server.once("error", reject);

    server.listen(port, "0.0.0.0", () => {
      server.removeListener("error", reject);

      console.log(`WTF LIVEPULSE API listening on ${port}`);
      resolve();
    });
  });

  // Start anomaly detection only after successful DB connection.
  const checkMs = Number(
    process.env.ANOMALY_CHECK_INTERVAL_MS || 30000
  );

  const detect = () => {
    runAnomalyChecks().catch(err => {
      console.error("Anomaly detector:", err.message);
    });
  };

  detect();
  setInterval(detect, checkMs);

  // Refresh analytics materialized view every 15 minutes.
  setInterval(() => {
    pool.query(
      "REFRESH MATERIALIZED VIEW CONCURRENTLY gym_hourly_stats"
    ).catch(err => {
      console.error("MV refresh:", err.message);
    });
  }, 15 * 60 * 1000);
}

if (require.main === module) {
  start().catch(err => {
    console.error("Backend startup failed:", err.message);
    process.exit(1);
  });
}

module.exports = {
  app,
  server,
  start,
  waitForDatabase
};
