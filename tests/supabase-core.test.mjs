import test from "node:test";
import assert from "node:assert/strict";
import {
  getSupabasePublicConfig,
} from "../src/lib/supabase/config.mjs";
import { getSupabaseServerConfig } from "../src/lib/supabase/server-config.mjs";
import {
  buildDedupeKey,
  stableJson,
  toDatabaseJob,
  upsertProviderJobs,
} from "../src/lib/jobs/sync-core.mjs";
import {
  buildSearchRpcArgs,
  decodeCursor,
  encodeCursor,
  jobSearchQuerySchema,
} from "../src/lib/jobs/search-core.mjs";
import { applicationExportDetails, buildApplicationInsert } from "../src/lib/jobs/application-core.mjs";
import {
  createAccountExportPayload,
  normalizeImportBundle,
} from "../src/lib/server/data-transfer-core.mjs";
import { removeUserResumeFiles } from "../src/lib/server/storage-cleanup.mjs";
import { computeJobMatchScore } from "../src/lib/jobs/match-score.mjs";
import { createJobAlertUnsubscribeToken, verifyJobAlertUnsubscribeToken } from "../src/lib/jobs/alert-token.mjs";
import { createJobPostingJsonLd, serializeJsonLd } from "../src/lib/jobs/seo.mjs";

test("Supabase config validates public settings and accepts the legacy anon key name", () => {
  const original = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishable: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    assert.deepEqual(getSupabasePublicConfig(), {
      url: "https://project.supabase.co",
      key: "sb_publishable_test_key",
    });

    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY =
      "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.signature";
    assert.equal(getSupabasePublicConfig()?.key, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-url";
    assert.equal(getSupabasePublicConfig(), null);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "not-a-supabase-key";
    assert.equal(getSupabasePublicConfig(), null);
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY =
      "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.signature";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_secret_never_public";
    assert.equal(getSupabasePublicConfig(), null);
  } finally {
    if (original.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = original.url;
    if (original.publishable === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = original.publishable;
    if (original.anon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = original.anon;
  }
});

test("Supabase server config requires a server-only secret key and accepts the legacy key name", () => {
  const original = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    secret: process.env.SUPABASE_SECRET_KEY,
    serviceRole: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test_key";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.equal(getSupabaseServerConfig()?.key, "sb_secret_test_key");

    delete process.env.SUPABASE_SECRET_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY =
      "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.signature";
    assert.equal(getSupabaseServerConfig()?.key, process.env.SUPABASE_SERVICE_ROLE_KEY);

    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.equal(getSupabaseServerConfig(), null);
  } finally {
    if (original.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = original.url;
    if (original.secret === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = original.secret;
    if (original.serviceRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = original.serviceRole;
  }
});

function makeJob(externalId, overrides = {}) {
  return {
    source: "official-feed",
    sourceName: "Official Feed",
    externalId,
    title: "Frontend Engineer",
    company: "CareerSphere Test Co",
    location: "Surat, Gujarat, India",
    country: "India",
    remote: false,
    jobType: "full-time",
    category: "Engineering",
    skills: ["React", "JavaScript"],
    description: "A role description",
    postedAt: "2026-12-01T12:00:00.000Z",
    sourceUrl: "https://jobs.example.test/role",
    dedupeKey: buildDedupeKey("Frontend Engineer", "CareerSphere Test Co", "Surat, Gujarat, India"),
    ...overrides,
  };
}

test("provider upsert batches by 500 and uses source plus external ID", async () => {
  const batches = [];
  const supabase = {
    from(table) {
      assert.equal(table, "jobs");
      return {
        select() { return this; },
        eq() { return this; },
        in(_column, ids) { return Promise.resolve({ data: ids.includes("job-0") ? [{ external_id: "job-0" }] : [], error: null }); },
        upsert(rows, options) {
          batches.push({ rows, options });
          return Promise.resolve({ error: null });
        },
      };
    },
  };
  const jobs = Array.from({ length: 501 }, (_, index) => makeJob(`job-${index}`));
  const result = await upsertProviderJobs(supabase, jobs);
  assert.deepEqual(result, { inserted: 500, updated: 1 });
  assert.deepEqual(batches.map(({ rows }) => rows.length), [500, 1]);
  assert.equal(batches[0].options.onConflict, "source,external_id");
  assert.equal(batches[0].rows[0].status, "active");
  assert.equal(batches[0].rows[0].snippet.length, 18);
});

test("cross-provider duplicate identity is normalized and not source-specific", () => {
  const first = buildDedupeKey(" Senior   Engineer! ", "Example, Inc.", "New York, NY");
  const second = buildDedupeKey("senior engineer", "Example Inc", "new york, ny");
  assert.equal(first, second);
  assert.equal(stableJson({ b: 1, a: { y: 2, x: 1 } }), stableJson({ a: { x: 1, y: 2 }, b: 1 }));
  assert.equal(toDatabaseJob(makeJob("x"), new Date("2026-12-17T00:00:00.000Z")).dedupe_key, buildDedupeKey("Frontend Engineer", "CareerSphere Test Co", "Surat, Gujarat, India"));
});

test("job search validates filters and serializes stable keyset cursors", () => {
  const parsed = jobSearchQuerySchema.safeParse({
    q: "  react  ", location: "Surat", remote: "true", jobType: "contract",
    category: "Engineering", source: "official-feed", days: "14", skills: "React, SQL",
    salaryMin: "50000", salaryMax: "120000", sort: "salary",
  });
  assert.equal(parsed.success, true);
  const args = buildSearchRpcArgs(parsed.data, null);
  assert.equal(args.p_q, "react");
  assert.equal(args.p_remote, true);
  assert.deepEqual(args.p_skills, ["react", "sql"]);
  assert.equal(args.p_salary_min, 50000);
  assert.equal(args.p_limit, 20);
  assert.equal(jobSearchQuerySchema.safeParse({ jobType: "unknown" }).success, false);

  const cursor = { postedAt: "2026-12-17T00:00:00.000Z", id: "00000000-0000-4000-8000-000000000001", salary: "90000", relevance: "0.8" };
  assert.deepEqual(decodeCursor(encodeCursor(cursor)), cursor);
  assert.equal(decodeCursor("not-a-cursor"), undefined);
});

test("job match scoring compares listings with Master Profile skills and roles", () => {
  const profile = {
    technicalSkills: [{ skillName: "React" }, { skillName: "TypeScript" }],
    professionalHeadline: "Frontend Engineer",
    professionalSummary: "Build accessible web applications.",
  };
  const job = { title: "Frontend Engineer", category: "Engineering", skills: ["React", "TypeScript", "GraphQL"] };
  assert.equal(computeJobMatchScore(job, profile) > 60, true);
  assert.equal(computeJobMatchScore(job, {}), null);
});

test("unsubscribe links are signed and JobPosting JSON-LD is safe and complete", () => {
  const token = createJobAlertUnsubscribeToken("search-1", "user-1", "test-secret");
  assert.deepEqual(verifyJobAlertUnsubscribeToken(token, "test-secret"), { searchId: "search-1", userId: "user-1" });
  assert.equal(verifyJobAlertUnsubscribeToken(token, "wrong-secret"), null);

  const jsonLd = createJobPostingJsonLd({
    id: "job-1", title: "Engineer <script>", company: "Example", location: "Surat", country: "India",
    jobType: "full-time", postedAt: "2026-12-17T00:00:00.000Z", description: "Build useful software.",
  }, "https://careersphere.test");
  assert.equal(jsonLd["@type"], "JobPosting");
  assert.equal(jsonLd.employmentType, "FULL_TIME");
  assert.equal(serializeJsonLd(jsonLd).includes("<script>"), false);
});

test("applications keep snapshots for database and external listings", () => {
  const external = buildApplicationInsert("user-1", {
    jobId: "LIVE-123",
    jobSnapshot: { title: "Designer", company: "Studio", location: "Remote", sourceName: "Partner Feed", sourceUrl: "https://jobs.example.test/123" },
    resumeFile: "user-1/resume.pdf",
  }, null, new Date("2026-12-17T00:00:00.000Z"));
  assert.equal(external.job_id, null);
  assert.equal(external.job_snapshot.external_job_id, "LIVE-123");
  assert.equal(external.job_snapshot.source_url, "https://jobs.example.test/123");
  assert.equal(external.status, "started");
  assert.equal(external.started_at, "2026-12-17T00:00:00.000Z");
  assert.equal(external.applied_at, null);

  const manual = buildApplicationInsert("user-1", {
    manual: true,
    jobId: "MANUAL-1",
    jobSnapshot: { title: "Designer", company: "Studio", sourceUrl: "javascript:alert(1)" },
    status: "applied",
    appliedAt: "2026-12-17T00:00:00.000Z",
  }, null, new Date("2026-12-17T00:00:00.000Z"));
  assert.equal(manual.status, "applied");
  assert.equal(manual.applied_at, "2026-12-17T00:00:00.000Z");
  assert.equal(manual.job_snapshot.source_url, "");

  const manualStarted = buildApplicationInsert("user-1", {
    manual: true,
    jobId: "MANUAL-STARTED-1",
    jobSnapshot: { title: "Designer", company: "Studio" },
    status: "started",
  }, null, new Date("2026-12-17T00:00:00.000Z"));
  assert.equal(manualStarted.status, "started");
  assert.equal(manualStarted.applied_at, null);

  const database = buildApplicationInsert("user-1", { jobId: "job-id" }, {
    id: "00000000-0000-4000-8000-000000000002", title: "Engineer", company: "Acme", location_text: "Surat", source_name: "CareerSphere", source_url: "https://careersphere.test/jobs/2", job_type: "full-time",
  });
  assert.equal(database.job_id, "00000000-0000-4000-8000-000000000002");
  assert.equal(database.job_snapshot.title, "Engineer");
});

test("application exports use the saved job snapshot and preserve legacy field fallbacks", () => {
  const saved = buildApplicationInsert("user-1", {
    manual: true,
    jobId: "MANUAL-123",
    jobSnapshot: {
      title: "Quality Engineer",
      company: "Fixture Employer",
      location: "Surat",
      employmentType: "Full-time",
      sourceUrl: "https://jobs.example.test/123",
    },
    notes: "Application notes",
  }, null, new Date("2026-12-17T00:00:00.000Z"));
  assert.deepEqual(applicationExportDetails({ ...saved, id: "app-1" }), {
    id: "app-1",
    jobTitle: "Quality Engineer",
    company: "Fixture Employer",
    location: "Surat",
    employmentType: "Full-time",
    status: "applied",
    createdAt: "",
    appliedAt: "2026-12-17T00:00:00.000Z",
    updatedAt: "",
    jobUrl: "https://jobs.example.test/123",
    description: "",
    notes: "Application notes",
  });
  const legacy = applicationExportDetails({ jobTitle: "Analyst", company_name: "Legacy Employer", jobUrl: "https://jobs.example.test/legacy" });
  assert.equal(legacy.jobTitle, "Analyst");
  assert.equal(legacy.company, "Legacy Employer");
  assert.equal(legacy.jobUrl, "https://jobs.example.test/legacy");
});

test("account export and import remove secret fields and reject unknown sections", () => {
  const payload = createAccountExportPayload({ id: "u1", password: "never-export" }, (user) => ({ id: user.id }), new Date("2026-12-17T00:00:00.000Z"));
  assert.deepEqual(payload.account, { id: "u1" });
  const result = normalizeImportBundle({ version: 1, sections: { account: { name: "Candidate", email: "candidate@example.test", accessToken: "secret", mobile: "123" }, masterProfile: { apiKey: "private", headline: "Engineer" } } });
  assert.equal(result.success, true);
  assert.equal(result.bundle.sections.account.accessToken, undefined);
  assert.equal(result.bundle.sections.masterProfile.apiKey, undefined);
  assert.equal(normalizeImportBundle({ version: 1, sections: { unknown: {} } }).success, false);
});

test("account deletion cleanup removes each user's private resume files before returning", async () => {
  const calls = [];
  let listed = false;
  const bucket = {
    async list(path, options) {
      calls.push(["list", path, options]);
      if (listed) return { data: [], error: null };
      listed = true;
      return { data: [{ id: "file-1", name: "resume.pdf" }, { id: null, name: "folder" }], error: null };
    },
    async remove(paths) { calls.push(["remove", paths]); return { error: null }; },
  };
  assert.equal(await removeUserResumeFiles(bucket, "user-1"), 1);
  assert.deepEqual(calls[1], ["remove", ["user-1/resume.pdf"]]);
  assert.equal(calls.filter(([action]) => action === "list").length, 2);
  await assert.rejects(() => removeUserResumeFiles({ list: async () => ({ error: new Error("list failed") }) }, "user-1"), /list failed/);
});
