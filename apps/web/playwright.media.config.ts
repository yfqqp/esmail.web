import { defineConfig, devices } from "@playwright/test";

const port = 4174;

export default defineConfig({
  testDir: "./e2e-media",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? "list" : "list",
  use: {
    baseURL: "http://127.0.0.1:" + port,
    acceptDownloads: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"]
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 -p " + port,
    url: "http://127.0.0.1:" + port + "/en/media-preview",
    // The SEO browser matrix verifies production metadata. Keep ordinary
    // development and preview indexing defaults fail-closed in the app.
    env: { ...process.env, QAMARIYA_INDEXING_ENABLED: "true" },
    reuseExistingServer: !process.env.CI && process.env.QAMARIYA_INDEXING_ENABLED === "true",
    timeout: 90_000
  }
});
