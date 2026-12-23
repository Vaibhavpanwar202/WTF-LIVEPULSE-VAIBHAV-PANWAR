
import { test, expect } from "@playwright/test";

test.describe("WTF LIVEPULSE dashboard", () => {
  test("dashboard shell loads successfully", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/WTF LIVEPULSE/);

    await expect(
      page.getByText("LIVEPULSE", { exact: true }).first()
    ).toBeVisible();
  });

  test("Gym Network navigation and search work", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", {
      name: "Gym Network",
      exact: true
    }).click();

    const searchInput = page.getByPlaceholder("Search gym or city...");

    await expect(searchInput).toBeVisible();

    await searchInput.fill("Bandra");

    await expect(
      page.getByText("Bandra West").first()
    ).toBeVisible();
  });

  test("Analytics navigation and reporting ranges work", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", {
      name: "Analytics",
      exact: true
    }).click();

    await expect(
      page.getByText("ANALYTICS CONFIGURATION")
    ).toBeVisible();

    for (const range of ["7d", "30d", "90d"]) {
      const rangeButton = page.getByRole("button", {
        name: range,
        exact: true
      });

      await expect(rangeButton).toBeVisible();

      await rangeButton.click();

      await expect(rangeButton).toHaveClass(/active/);
    }
  });

  test("Anomaly Center navigation works", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", {
      name: "Anomaly Center",
      exact: true
    }).click();

    await expect(
      page.getByText("Anomaly center", { exact: true }).last()
    ).toBeVisible();
  });
});
