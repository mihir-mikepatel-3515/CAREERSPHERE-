import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";
if (new URL(baseURL).port === "3001") throw new Error("Port 3001 is reserved for manual testing.");
const headedChrome = baseURL === "http://localhost:3000" || process.env.PW_HEADED_CHROME === "1";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: !headedChrome,
  workers: headedChrome || process.env.CI ? 1 : undefined,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    channel: headedChrome ? "chrome" : undefined,
    headless: !headedChrome,
    launchOptions: headedChrome
      ? { slowMo: 300, args: ["--start-maximized"] }
      : undefined,
    viewport: headedChrome ? null : devices["Desktop Chrome"].viewport,
    screenshot: headedChrome ? "on" : "only-on-failure",
    video: headedChrome ? "on" : "off",
    trace: headedChrome ? "on" : "retain-on-failure",
    ...(headedChrome ? {} : devices["Desktop Chrome"]),
  },
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: "npm run dev -- --port 3000 --hostname localhost",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
