import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const baseUrl = process.env.CAREERSPHERE_BASE_URL || "http://127.0.0.1:3000";

const pageRoutes = [
  "/", "/about", "/contact", "/privacy", "/terms", "/register", "/signin",
  "/forgot-password", "/reset-password", "/jobs", "/jobs/CS002", "/templates",
  "/resume-examples", "/cover-letter-examples", "/resources", "/admin/dashboard",
  "/admin/login", "/admin/jobs", "/admin/jobs/new", "/admin/categories",
  "/admin/settings", "/admin/users", "/candidate/dashboard", "/candidate/jobs",
  "/candidate/jobs/CS002", "/candidate/resume", "/candidate/portfolio",
  "/candidate/profile", "/candidate/applications", "/candidate/applications/test-application",
  "/candidate/saved-jobs", "/candidate/cover-letters", "/candidate/ats",
  "/candidate/interview", "/candidate/career-development", "/candidate/notifications",
  "/candidate/settings",
];

test("public, admin, and candidate pages return successful responses", async () => {
  const failures = [];
  for (const route of pageRoutes) {
    const response = await fetch(new URL(route, baseUrl), { redirect: "manual" });
    if (!response.ok) failures.push(`${route}: HTTP ${response.status}`);
  }
  assert.deepEqual(failures, []);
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
    'id="home-overview"',
    'id="home-tools"',
    'id="home-templates"',
    'id="home-jobs"',
    'id="home-examples"',
    'id="home-workflow"',
    "AI Profile Builder",
    "Resume Studio",
    "Cover Letter Studio",
    "Portfolio Studio",
    "ATS Resume Check",
    "Interview Practice",
    "Career Development",
    "Application Tracker",
    "Worldwide remote",
    "Resumes",
    "Cover Letters",
    "AI Resume Builder",
    "Build a resume that",
    "SAMPLE RESUME PREVIEW",
  ]) {
    assert.ok(html.includes(expected), `homepage is missing ${expected}`);
  }
});

test("registration page exposes its demo code and required form fields", async () => {
  const response = await fetch(new URL("/register", baseUrl));
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const expected of ['name="name"', 'name="email"', 'name="mobile"', "123456", "browser"]) {
    assert.ok(html.includes(expected), `registration page is missing ${expected}`);
  }
});

test("demo registration creates a session, rejects duplicates, and rolls back on storage failure", async () => {
  const source = await readFile(new URL("../src/lib/memberAuth.js", import.meta.url), "utf8");
  const auth = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  const storage = new Map();
  const originalWindow = globalThis.window;
  const originalStorage = globalThis.localStorage;
  globalThis.window = {};
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => {
      if (key === "careersphere-member-session" && globalThis.failTestSessionSave) throw new Error("simulated storage failure");
      storage.set(key, String(value));
    },
    removeItem: (key) => storage.delete(key),
  };

  try {
    const member = { name: "Test Candidate", email: "test-candidate@example.test", mobile: "+91 98765 43210" };
    const created = auth.registerMemberAndCreateSession(member);
    assert.equal(created.success, true);
    assert.equal(auth.getCurrentMember().email, member.email);
    assert.equal(auth.registerMemberAndCreateSession({ ...member, mobile: "9876543210" }).success, false);

    storage.clear();
    globalThis.failTestSessionSave = true;
    const failed = auth.registerMemberAndCreateSession({ ...member, email: "second-candidate@example.test" });
    assert.equal(failed.success, false);
    assert.equal(auth.getMembers().length, 0);
  } finally {
    delete globalThis.failTestSessionSave;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
  }
});

test("live India jobs include application links and detail pages resolve", async () => {
  const response = await fetch(new URL("/api/jobs?country=in&location=Surat", baseUrl));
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

test("worldwide search returns remote jobs and rejects invalid cursors", async () => {
  const response = await fetch(new URL("/api/jobs?country=worldwide", baseUrl));
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.ok(payload.jobs.length > 0, payload.error || "Worldwide feed returned no jobs");
  assert.ok(payload.jobs.every((job) => job.source === "Jobicy" && job.workMode === "Remote"));
  assert.ok(payload.jobs.every((job) => /^https:\/\//.test(job.applyUrl)));

  const invalidCursor = await fetch(new URL("/api/jobs?country=in&cursor=not-valid", baseUrl));
  assert.equal(invalidCursor.status, 400);
});

test("resume AI assistant validates empty requests without calling an AI provider", async () => {
  const response = await fetch(new URL("/api/resume/assist", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 400);
  const payload = await response.json();
  assert.match(payload.error, /Add a summary, skills, headline, or work experience/);
});
