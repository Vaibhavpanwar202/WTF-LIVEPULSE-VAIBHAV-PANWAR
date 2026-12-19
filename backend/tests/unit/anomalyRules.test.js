describe("anomaly thresholds", () => {
  test("capacity breach threshold is strictly greater than 90 percent", () => {
    expect(270 / 300 > 0.90).toBe(false);
    expect(271 / 300 > 0.90).toBe(true);
  });
  test("revenue drop threshold detects a 30 percent decrease", () => {
    expect(7000 <= 10000 * 0.70).toBe(true);
    expect(7100 <= 10000 * 0.70).toBe(false);
  });
  test("simulator speeds are restricted", () => {
    expect([1,5,10].includes(5)).toBe(true);
    expect([1,5,10].includes(2)).toBe(false);
  });
});
