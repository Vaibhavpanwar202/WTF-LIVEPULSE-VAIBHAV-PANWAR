import { test, expect } from "@playwright/test";
test("dashboard shell loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/WTF LIVEPULSE/);
  await expect(page.getByText("LIVEPULSE", { exact: true }).first()).toBeVisible();
});
