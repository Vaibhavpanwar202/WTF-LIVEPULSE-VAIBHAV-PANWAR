const request = require("supertest");
const { app } = require("../../src/app");
const pool = require("../../src/db/pool");

describe("health route", () => {
  afterAll(async () => {
    await pool.end();
  });

  test("health endpoint responds with HTTP 200 and connected database", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/json/);

    expect(response.body).toMatchObject({
      success: true,
      application: "WTF LIVEPULSE",
      status: "running",
      database: "connected"
    });

    expect(response.body.database_time).toBeTruthy();
  });
});