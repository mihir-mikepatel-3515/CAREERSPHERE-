import test from "node:test";
import assert from "node:assert/strict";
import {buildDedupeKey} from "../src/lib/jobs/sync-core.mjs";

const key = location => buildDedupeKey("Designer", "Studio", location);
test("provider labels for the same job market share one key", () => {
  assert.equal(key("United States · Time zones -5, -6"), key("USA"));
  assert.equal(key("Remote (US)"), key("United States"));
  assert.equal(key("UK Only"), key("United Kingdom"));
  assert.equal(key("Portugal · Time zones 0"), key("Portugal"));
  assert.equal(key("Worldwide"), key("Anywhere in the World"));
});
test("different localities and eligibility regions remain distinct", () => {
  assert.notEqual(key("UK"), key("USA"));
  assert.notEqual(key("India, USA"), key("USA"));
  assert.notEqual(key("Ahmedabad"), key("Surat"));
  assert.notEqual(key("Global"), key("Remote"));
  assert.notEqual(key("Time zones 1, 2"), key("Time zones 3, 4"));
});
