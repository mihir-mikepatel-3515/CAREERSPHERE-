import test from "node:test";
import assert from "node:assert/strict";

import {
  buildKeywordSuggestionGroups,
  buildLocationSuggestionGroups,
  normalizeLocationAlias,
} from "../src/lib/jobs/suggestion-taxonomy.mjs";
import {
  buildCandidateJobSearchUrl,
  createPendingJobSearch,
  parsePendingJobSearch,
  PENDING_JOB_SEARCH_MAX_AGE_MS,
} from "../src/lib/jobs/pending-search.mjs";
import { getApplicationProfileEligibility } from "../src/lib/jobs/application-eligibility.mjs";
import {
  buildExternalPortalLinks,
  getSafeHttpUrl,
} from "../src/lib/jobs/external-links.mjs";
import {
  createPendingApplicationIntent,
  parsePendingApplicationIntent,
  PENDING_APPLICATION_MAX_AGE_MS,
} from "../src/lib/jobs/pending-application.mjs";

test("keyword suggestions group titles, skills, and only supplied real companies", () => {
  const groups = buildKeywordSuggestionGroups("react", ["React Labs", "Northstar"]);
  assert.deepEqual(groups.map((group) => group.id), ["titles", "skills", "companies"]);
  assert.ok(groups[0].suggestions.some((item) => item.label === "React Developer"));
  assert.ok(groups[1].suggestions.some((item) => item.label === "React"));
  assert.deepEqual(groups[2].suggestions.map((item) => item.label), ["React Labs"]);
});

test("suggestions stay within the requested total across all groups", () => {
  const keywords = buildKeywordSuggestionGroups("engineer", [], 12);
  const locations = buildLocationSuggestionGroups("", 12);
  assert.ok(keywords.reduce((count, group) => count + group.suggestions.length, 0) <= 12);
  assert.ok(locations.reduce((count, group) => count + group.suggestions.length, 0) <= 12);
  assert.deepEqual(locations[0].suggestions.map((item) => item.label), ["Remote", "Work from Home"]);
});

test("keyword suggestions match multi-word searches with a one-character typo", () => {
  const groups = buildKeywordSuggestionGroups("Reac developer");
  assert.ok(groups.some((group) => group.suggestions.some((item) => item.label === "React Developer")));
  assert.ok(buildKeywordSuggestionGroups("software eng").some((group) =>
    group.suggestions.some((item) => item.label === "Software Engineer")
  ));
});

test("location suggestions prioritize flexible work and normalize common aliases", () => {
  const groups = buildLocationSuggestionGroups("Bangalore");
  assert.deepEqual(groups[0].suggestions.map((item) => item.label), ["Remote", "Work from Home"]);
  assert.equal(normalizeLocationAlias("Baroda"), "Vadodara, Gujarat");
  assert.ok(groups.some((group) => group.suggestions.some((item) => item.label === "Bengaluru, India")));
  assert.ok(buildLocationSuggestionGroups("Surat").some((group) => group.label === "Gujarat"));
});

test("pending job searches validate shape and expire after 24 hours", () => {
  const createdAt = 1_800_000_000_000;
  const search = createPendingJobSearch("  React Developer  ", " Surat ", createdAt);
  assert.deepEqual(parsePendingJobSearch(JSON.stringify(search), createdAt + 1), search);
  assert.equal(parsePendingJobSearch("{malformed", createdAt), null);
  assert.equal(
    parsePendingJobSearch(search, createdAt + PENDING_JOB_SEARCH_MAX_AGE_MS + 1),
    null
  );
  assert.equal(buildCandidateJobSearchUrl(search), "/candidate/jobs?q=React+Developer&location=Surat");
});

test("application eligibility requires core profile data without requiring work experience", () => {
  const profile = {
    personalInfo: {
      fullName: "Taylor Morgan",
      email: "taylor@example.test",
      mobile: "+1 415 555 0134",
      location: "Ahmedabad, Gujarat",
    },
    professionalHeadline: "Junior Product Designer",
    professionalSummary: "Design graduate focused on accessible digital products.",
    education: [{ degree: "B.Des", institution: "Gujarat University" }],
    technicalSkills: [{ skillName: "Figma" }, { skillName: "Accessibility" }, { skillName: "Prototyping" }],
  };
  assert.equal(getApplicationProfileEligibility(profile, 60).eligible, true);
  assert.equal(getApplicationProfileEligibility({ ...profile, technicalSkills: [] }, 60).eligible, false);
  assert.ok(getApplicationProfileEligibility({ ...profile, technicalSkills: [] }, 60).missingSections.includes("Skills"));
});

test("pending application intents expire, are account-bound, and reject open redirects", () => {
  const timestamp = 1_800_000_000_000;
  const intent = createPendingApplicationIntent({
    jobId: "LIVE-abc",
    source: "Example Provider",
    returnTo: "/candidate/jobs/LIVE-abc?q=React&apply=1",
    accountId: "member-1",
    timestamp,
  });
  assert.deepEqual(parsePendingApplicationIntent(JSON.stringify(intent), { now: timestamp + 1, accountId: "member-1" }), intent);
  assert.equal(parsePendingApplicationIntent(intent, { now: timestamp + 1, accountId: "member-2" }), null);
  assert.equal(parsePendingApplicationIntent({ ...intent, returnTo: "https://evil.example" }, { now: timestamp }), null);
  assert.equal(parsePendingApplicationIntent(intent, { now: timestamp + PENDING_APPLICATION_MAX_AGE_MS + 1 }), null);
});

test("external portal search links preserve user terms and use safe HTTPS URLs", () => {
  const portals = buildExternalPortalLinks({ query: "React Developer", location: "Surat, Gujarat" });
  assert.equal(portals.length, 3);
  assert.match(portals[0].href, /^https:\/\/www\.naukri\.com\//);
  assert.match(portals[1].href, /React%20Developer%20Surat%2C%20Gujarat/);
  assert.match(portals[2].href, /job-search|search\/projects/);
  assert.equal(getSafeHttpUrl("javascript:alert(1)"), "");
  assert.equal(getSafeHttpUrl("https://user:pass@example.com"), "");
  assert.equal(getSafeHttpUrl("https://example.com/jobs"), "https://example.com/jobs");
});
