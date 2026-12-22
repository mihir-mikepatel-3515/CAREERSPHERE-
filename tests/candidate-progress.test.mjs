import test from "node:test";
import assert from "node:assert/strict";
import { completedCount, confirmedDate } from "../src/lib/jobs/completion.mjs";
import { stripHtml } from "../src/lib/sanitizeText.js";

test("prepared documents and visits do not count as submissions", () => {
  const prepared = {jobId: 1, status: "Documents prepared", appliedAt: "legacy"};
  const opened = {jobId: 2, status: "Application website opened"};
  const confirmed = {...prepared, timeline: [{status:"Applied — user confirmed", date:"first"}], status:"Interview — user updated"};
  assert.equal(completedCount([prepared, opened]), 0);
  assert.equal(confirmedDate(confirmed), "first");
  assert.equal(completedCount([confirmed, {...confirmed, jobId:"1"}, opened]), 1);
});

test("job descriptions handle double escaped markup and preserve comparisons", () => {
  assert.equal(stripHtml("&amp;lt;p&amp;gt;Pay &amp;amp; benefits&amp;lt;/p&amp;gt;"), "Pay & benefits");
  assert.equal(stripHtml("<script>bad()</script><p>2 < 3 and 4 > 1</p>"), "2 < 3 and 4 > 1");
});
