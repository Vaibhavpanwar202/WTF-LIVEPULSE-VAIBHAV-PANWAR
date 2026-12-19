const request = require("supertest");
const { app } = require("../../src/app");

describe("health route", () => {
  test("health endpoint responds with JSON", async () => {
    const response = await request(app).get("/api/health");
    expect([200,503]).toContain(response.status);
    expect(response.headers["content-type"]).toMatch(/json/);
  });
});
