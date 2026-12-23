
jest.mock("../../src/db/pool", () => ({
  connect: jest.fn(),
  query: jest.fn()
}));

jest.mock("../../src/websocket/hub", () => ({
  broadcast: jest.fn()
}));

const pool = require("../../src/db/pool");
const { broadcast } = require("../../src/websocket/hub");

const simulator = require("../../src/services/simulatorService");

describe("payment simulator safety", () => {
  afterEach(() => {
    simulator.stopPaymentSimulation();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  test("starts automatic payment simulation with valid interval", async () => {
    jest.useFakeTimers();

    const result = await simulator.startPaymentSimulation(10000);

    expect(result).toMatchObject({
      status: "running",
      running: true,
      interval_ms: 10000,
      interval_seconds: 10
    });
  });

  test("rejects intervals shorter than 5 seconds", async () => {
    await expect(
      simulator.startPaymentSimulation(4000)
    ).rejects.toThrow(
      "Payment interval must be between 5 seconds and 60 minutes."
    );
  });

  test("rejects intervals longer than 60 minutes", async () => {
    await expect(
      simulator.startPaymentSimulation(3600001)
    ).rejects.toThrow(
      "Payment interval must be between 5 seconds and 60 minutes."
    );
  });

  test("stops automatic payment simulation", async () => {
    jest.useFakeTimers();

    await simulator.startPaymentSimulation(15000);

    const result = simulator.stopPaymentSimulation();

    expect(result).toMatchObject({
      status: "stopped",
      running: false,
      interval_ms: 15000,
      interval_seconds: 15
    });
  });

  test("rejects a payment when no active member exists and rolls back", async () => {
    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // Member lookup
        .mockResolvedValueOnce({}), // ROLLBACK
      release: jest.fn()
    };

    pool.connect.mockResolvedValueOnce(client);

    await expect(
      simulator.simulatePayment("8629fe44-d9b9-455b-8553-46e77c8b3d5c")
    ).rejects.toThrow(
      "No active member found in the selected gym."
    );

    expect(client.query).toHaveBeenCalledTimes(3);
    expect(client.query.mock.calls[2][0]).toBe("ROLLBACK");
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(broadcast).not.toHaveBeenCalled();
  });

  test("rejects an invalid membership plan and rolls back", async () => {
    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{
            id: "member-1",
            name: "Test Member",
            plan_type: "invalid-plan",
            member_type: "new",
            gym_id: "gym-1",
            gym_name: "Test Gym"
          }]
        })
        .mockResolvedValueOnce({}), // ROLLBACK
      release: jest.fn()
    };

    pool.connect.mockResolvedValueOnce(client);

    await expect(
      simulator.simulatePayment("gym-1")
    ).rejects.toThrow(
      "Invalid membership plan for selected member."
    );

    expect(client.query.mock.calls[2][0]).toBe("ROLLBACK");
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(broadcast).not.toHaveBeenCalled();
  });

  test("does not generate the initial demo batch twice", async () => {
    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({}) // Advisory transaction lock
        .mockResolvedValueOnce({
          rows: [{
            payment_count: 25,
            total_amount: "200000"
          }]
        }) // Existing batch marker
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn()
    };

    pool.connect.mockResolvedValueOnce(client);

    const result = await simulator.generateDemoRevenue(200000);

    expect(result).toMatchObject({
      status: "already_generated",
      payment_count: 25,
      total_amount: 200000
    });

    expect(client.query).toHaveBeenCalledTimes(4);
    expect(client.query.mock.calls[3][0]).toBe("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(broadcast).not.toHaveBeenCalled();
  });
});
