
import path from "node:path";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",

  // Keep test output outside the OneDrive project folder.
  outputDir: path.join(
    process.env.LOCALAPPDATA || process.cwd(),
    "wtf-livepulse-playwright-results"
  ),

  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true
  },

  reporter: "list"
});
