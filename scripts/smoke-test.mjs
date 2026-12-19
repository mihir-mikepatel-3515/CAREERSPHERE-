import assert from "node:assert/strict";
import test from "node:test";

const baseUrl = process.env.CAREERSPHERE_BASE_URL || "http://127.0.0.1:3000";

const publicPageRoutes = [
  "/", "/about", "/contact", "/privacy", "/terms", "/register", "/signin",
  "/forgot-password", "/reset-password", "/jobs", "/templates",
  "/resume-examples", "/cover-letter-examples", "/resources", "/admin/login",
];

const protectedPageRoutes = [
  "/admin/dashboard", "/admin/jobs", "/admin/jobs/new", "/admin/categories",
  "/admin/settings", "/admin/users", "/candidate/dashboard", "/candidate/jobs",
  "/candidate/jobs/CS002", "/candidate/resume", "/candidate/portfolio",
  "/candidate/profile", "/candidate/applications", "/candidate/applications/test-application",
  "/candidate/saved-jobs", "/candidate/cover-letters", "/candidate/ats",
  "/candidate/interview", "/candidate/career-development", "/candidate/notifications",
  "/candidate/settings",
];

async function skipWhenRateLimitSetupMissing(response, testContext) {
  if (response.status !== 503) return false;
  const payload = await response.clone().json().catch(() => ({}));
  if (!/Request protection is not configured/i.test(payload.message || "")) return false;
  testContext.skip("Requires the Supabase server key and applied API rate-limit migration.");
  return true;
}

test("indexed job details resolve when listings exist", async t => {
  const response = await fetch(new URL("/api/job-board", baseUrl));
  assert.equal(response.status, 200);
  const { jobs } = await response.json();
  if (!jobs.length) return t.skip("No indexed vacancies");
  const detail = await fetch(new URL("/jobs/" + encodeURIComponent(jobs[0].id), baseUrl));
  assert.equal(detail.status, 200);
});

test("public pages return successful responses", async () => {
  const failures = [];
  for (const route of publicPageRoutes) {
    const response = await fetch(new URL(route, baseUrl), { redirect: "manual" });
    if (!response.ok) failures.push(`${route}: HTTP ${response.status}`);
  }
  assert.deepEqual(failures, []);
});

test("candidate and admin pages redirect unauthenticated visitors to the correct login", async () => {
  for (const route of protectedPageRoutes) {
    const response = await fetch(new URL(route, baseUrl), { redirect: "manual" });
    assert.equal(response.status, 307, `${route} should be protected`);
    const destination = new URL(response.headers.get("location"), baseUrl);
    if (route.startsWith("/candidate")) {
      assert.equal(destination.pathname, "/login");
      assert.equal(destination.searchParams.get("next"), route);
    } else {
      assert.equal(destination.pathname, "/admin/login");
    }
  }
});

test("root shortcuts redirect to their intended dashboards", async () => {
  for (const [route, destination] of [["/admin", "/admin/dashboard"], ["/candidate", "/candidate/dashboard"]]) {
    const response = await fetch(new URL(route, baseUrl), { redirect: "manual" });
    assert.equal(response.status, 307, `${route} should issue a temporary redirect`);
    assert.equal(response.headers.get("location"), destination);
  }
});

test("homepage keeps CareerSphere tools and job markets in separate sections", async () => {
  const response = await fetch(new URL("/", baseUrl));
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const expected of [
    'id="home-templates"',
    'id="home-examples"',
    "CAREERSPHERE ALL-IN-ONE CAREER STUDIO",
    "Resume, Cover Letter &amp; Live Portfolio",
    "Get Inspired by Real CareerSphere Resume Examples",
    "Get Started Free",
    'id="home-job-search-query"',
  ]) {
    assert.ok(html.includes(expected), `homepage is missing ${expected}`);
  }
});

test("registration page exposes the Supabase sign-up form fields", async () => {
  const response = await fetch(new URL("/register", baseUrl));
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const expected of ['name="name"', 'name="email"', 'name="password"', 'name="confirmPassword"']) {
    assert.ok(html.includes(expected), `registration page is missing ${expected}`);
  }
});

test("auth and protected data APIs reject malformed or unauthenticated requests", async (t) => {
  const invalidRequests = [
    ["/api/auth/register", "POST", {}],
    ["/api/auth/login", "POST", {}],
  ];
  for (const [route, method, body] of invalidRequests) {
    const response = await fetch(new URL(route, baseUrl), {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (await skipWhenRateLimitSetupMissing(response, t)) return;
    assert.equal(response.status, 400, `${method} ${route} should validate input first`);
  }

  const protectedRequests = [
    ["/api/auth/me", "GET"],
    ["/api/auth/reset-password", "POST"],
    ["/api/admin/users", "GET"],
    ["/api/user-data", "GET"],
  ];
  for (const [route, method] of protectedRequests) {
    const response = await fetch(new URL(route, baseUrl), {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body: method === "POST" ? JSON.stringify({}) : undefined,
    });
    assert.equal(response.status, 401, `${method} ${route} should require a session`);
  }
});

test("live India jobs include application links and detail pages resolve", async (t) => {
  const response = await fetch(new URL("/api/jobs?country=in&location=Surat", baseUrl));
  if (await skipWhenRateLimitSetupMissing(response, t)) return;
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.ok(Array.isArray(payload.jobs));
  assert.ok(payload.jobs.length > 0, payload.error || "India feed returned no jobs");
  assert.ok(payload.jobs.every((job) => job.isLive && /^https:\/\//.test(job.applyUrl)));

  const detailResponse = await fetch(new URL(`/api/jobs/${encodeURIComponent(payload.jobs[0].id)}`, baseUrl));
  assert.equal(detailResponse.status, 200);
  const detail = await detailResponse.json();
  assert.equal(detail.job.id, payload.jobs[0].id);
  assert.match(detail.job.applyUrl, /^https:\/\//);
});

test("worldwide search returns remote jobs and rejects invalid cursors", async (t) => {
  const response = await fetch(new URL("/api/jobs?country=worldwide", baseUrl));
  if (await skipWhenRateLimitSetupMissing(response, t)) return;
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.ok(payload.jobs.length > 0, payload.error || "Worldwide feed returned no jobs");
  assert.ok(payload.jobs.every((job) => job.source === "Jobicy" && job.workMode === "Remote"));
  assert.ok(payload.jobs.every((job) => /^https:\/\//.test(job.applyUrl)));

  const invalidCursor = await fetch(new URL("/api/jobs?country=in&cursor=not-valid", baseUrl));
  assert.equal(invalidCursor.status, 400);
});

test("resume AI assistant validates empty requests without calling an AI provider", async (t) => {
  const response = await fetch(new URL("/api/resume/assist", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  if (await skipWhenRateLimitSetupMissing(response, t)) return;
  assert.equal(response.status, 400);
  const payload = await response.json();
  assert.match(payload.error, /Add a summary, skills, headline, or work experience/);
});
