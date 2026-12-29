import test from "node:test";
import assert from "node:assert/strict";
import { assessJobStaleness } from "../src/lib/jobs/staleness.mjs";

test("assessJobStaleness handles Insufficient Data, Low, Moderate, and High ghost-job risks", () => {
  const missingDate = assessJobStaleness({ title: "Engineer", company: "Acme" });
  assert.equal(missingDate.level, "Insufficient Data");

  const fresh = assessJobStaleness({
    title: "Frontend Engineer",
    company: "TechNova",
    postedDaysAgo: 3,
    description: "Build React and Next.js interfaces for our analytics platform with TypeScript and REST APIs.",
  });
  assert.equal(fresh.level, "Low");

  const aging = assessJobStaleness({
    title: "Backend Engineer",
    company: "TechNova",
    postedDaysAgo: 25,
    description: "Build Node.js microservices and PostgreSQL pipelines for high-volume enterprise workloads.",
  });
  assert.equal(aging.level, "Moderate");

  const stale = assessJobStaleness({
    title: "Full Stack Developer",
    company: "TechNova",
    postedDaysAgo: 60,
    description: "Long running listing.",
  });
  assert.equal(stale.level, "High");
  assert.ok(stale.reasons.some((r) => r.includes("60 days")));
});
