import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../e2e",
  workers: 1,
  timeout: 120000,
  use: { baseURL: "http://localhost:3000", headless: false, trace: "off", screenshot: "off" },
  projects: ["chromium", "firefox", "webkit"].map(browserName => ({
    name: browserName,
    use: { browserName, ...(browserName === "chromium" ? {channel: "chrome"} : {}) },
  })),
});
