import test from "node:test";
import assert from "node:assert/strict";
import { upsertProviderJobs } from "../src/lib/jobs/sync-core.mjs";

test("long provider IDs are queried in bounded groups without splitting the write", async () => {
  const jobs = Array.from({length: 300}, (_, i) => ({
    source: "test", externalId: i + "/city name".repeat(12), postedAt: "2026-01-01"
  }));
  let reads = 0;
  let writes = 0;
  const table = {
    select() { return this; },
    eq() { return this; },
    in(column, ids) {
      assert.equal(column, "external_id");
      assert.ok(encodeURIComponent(ids.join(",")).length <= 4800);
      reads++;
      return { data: ids.filter(id => id === jobs[0].externalId).map(external_id => ({external_id})) };
    },
    upsert(rows) {
      assert.equal(rows.length, jobs.length);
      writes++;
      return {};
    }
  };
  const result = await upsertProviderJobs({from: () => table}, jobs);
  assert.ok(reads > 1);
  assert.equal(writes, 1);
  assert.deepEqual(result, { inserted: 299, updated: 1 });
});
