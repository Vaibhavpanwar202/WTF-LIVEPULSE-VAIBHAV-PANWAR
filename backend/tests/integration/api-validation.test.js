
const request = require("supertest");
const { app } = require("../../src/app");
const pool = require("../../src/db/pool");

const BANDRA_GYM_ID = "8629fe44-d9b9-455b-8553-46e77c8b3d5c";

const NONEXISTENT_GYM_ID =
  "00000000-0000-4000-8000-000000000001";

describe("API validation and analytics", () => {
  afterAll(async () => {
    await pool.end();
  });

  test("rejects malformed gym UUID in live endpoint", async () => {
    const response = await request(app)
      .get("/api/gyms/not-a-valid-id/live");

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Invalid gym ID");
  });

  test("returns 404 for a valid but nonexistent gym UUID", async () => {
    const response = await request(app)
      .get(`/api/gyms/${NONEXISTENT_GYM_ID}/live`);

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Gym not found");
  });

  test("rejects malformed gym UUID in analytics endpoint", async () => {
    const response = await request(app)
      .get("/api/gyms/invalid-id/analytics");

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Invalid gym ID");
  });

  test("rejects unsupported analytics date range", async () => {
    const response = await request(app)
      .get(`/api/gyms/${BANDRA_GYM_ID}/analytics?dateRange=365d`);

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "dateRange must be 7d, 30d, or 90d"
    );
  });

  test("returns analytics for an existing gym and valid date range", async () => {
    const response = await request(app)
      .get(`/api/gyms/${BANDRA_GYM_ID}/analytics?dateRange=7d`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("data");
    expect(response.body.data).toBeTruthy();
  });

  test("rejects malformed gym filter in anomaly endpoint", async () => {
    const response = await request(app)
      .get("/api/anomalies?gym_id=invalid-id");

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Invalid gym ID");
  });

  test("returns only active, non-dismissed anomalies", async () => {
    const response = await request(app)
      .get("/api/anomalies");

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);

    for (const anomaly of response.body.data) {
      expect(anomaly.resolved).toBe(false);
      expect(anomaly.dismissed).toBe(false);
    }
  });
});
