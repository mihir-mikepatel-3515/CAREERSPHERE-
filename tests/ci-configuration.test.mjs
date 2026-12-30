import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

function browserConfig(ci) {
  const config = new URL("../playwright.config.js", import.meta.url);
  const script = `import config from "${config.href}";
    const {headless, channel, baseURL} = config.use;
    console.log(JSON.stringify({headless, channel, baseURL, command:config.webServer.command}));`;
  return JSON.parse(execFileSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--input-type=module", "-e", script], {
    env: { PATH: process.env.PATH, CI: ci }, encoding: "utf8",
  }));
}

test("CI uses bundled headless Chromium and local tests use visible Chrome on the isolated port", () => {
  const runner = browserConfig("true");
  const local = browserConfig("");
  assert.equal(runner.headless, true);
  assert.equal(runner.channel, undefined);
  assert.equal(local.headless, false);
  assert.equal(local.channel, "chrome");
  for (const config of [runner, local]) {
    assert.equal(config.baseURL, "http://localhost:3001");
    assert.match(config.command, /--port 3001\b/);
  }
});

test("Vercel Hobby schedules stay daily and include job enqueue and alerts", () => {
  const { crons } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const paths = crons.map(cron => cron.path);
  assert.ok(paths.includes("/api/cron/sync-jobs?action=enqueue"));
  assert.ok(paths.includes("/api/cron/job-alerts"));
  for (const cron of crons) assert.match(cron.schedule, /^\d{1,2} \d{1,2} \* \* \*$/);
});
