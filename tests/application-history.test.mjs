import test from "node:test";
import assert from "node:assert/strict";
import { mergeApplications } from "../src/lib/jobs/application-history.mjs";

test("tracker and dashboard prefer the server record and keep unrelated local entries", () => {
  const server = { id: "a", jobId: "MANUAL-1", status: "interview" };
  const stale = { id: "b", jobId: "MANUAL-1", status: "started" };
  const legacy = { id: "c" };
  assert.deepEqual(mergeApplications([server], [stale, legacy, legacy]), [server, legacy]);
  assert.deepEqual(mergeApplications([], [stale]), [stale]);
});
