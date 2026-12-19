Background jobs are started from `src/app.js`: anomaly checks run immediately and then every ANOMALY_CHECK_INTERVAL_MS; the materialized view refreshes every 15 minutes.
