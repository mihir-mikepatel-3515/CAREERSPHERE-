import test from "node:test";
import assert from "node:assert/strict";
import {
  hydrateSupabaseUserData, confirmDocumentSave, commitProfile, deactivateSupabaseUserData,
} from "../src/lib/supabase/userDataSync.js";

test("sync retains newer failed saves without auto-approving failed profile changes", async t => {
  class Storage extends Map {
    getItem(key) { return this.get(key) ?? null; }
    setItem(key, value) { this.set(key, value); }
    removeItem(key) { this.delete(key); }
  }
  const storage = new Storage();
  const previousWindow = globalThis.window;
  globalThis.window = Object.assign(new EventTarget(), { localStorage: storage });
  t.after(() => {
    deactivateSupabaseUserData();
    if (previousWindow) globalThis.window = previousWindow;
    else delete globalThis.window;
  });
  const writes = [];
  let online = false;
  let conflict = false;
  const revision = "2026-12-31T00:00:00Z";
  t.mock.method(globalThis, "fetch", async (_, options) => {
    if (!options?.body) return Response.json({ rows: [] });
    writes.push(JSON.parse(options.body));
    return Response.json({ revision }, { status: conflict ? 409 : online || writes.length === 1 ? 200 : 503 });
  });
  await hydrateSupabaseUserData("candidate");
  const key = "careersphere-resumes-candidate";
  storage.setItem(key, '"first"');
  storage.setItem(key, '"second"');
  assert.equal(await confirmDocumentSave("candidate"), false);
  const outbox = () => JSON.parse(storage.getItem("cs_supabase_data_outbox_candidate"));
  assert.equal(outbox()[0].value, "second");
  online = true;
  window.dispatchEvent(new Event("online"));
  assert.equal(await confirmDocumentSave("candidate"), true);
  assert.equal(writes.at(-1).value, "second");
  online = false;
  const profile = "careersphere-profile-candidate";
  await assert.rejects(commitProfile(profile, { fullName: "Unconfirmed" }));
  assert.equal(storage.getItem(profile), null);
  assert.deepEqual(outbox(), []);
  online = true;
  await commitProfile(profile, { fullName: "Confirmed" });
  assert.equal(writes.at(-1).expectedRevision, null);
  assert.equal(JSON.parse(storage.getItem(profile)).fullName, "Confirmed");

  conflict = true;
  const announced = new Promise(resolve => window.addEventListener("careersphere-profile-conflict", resolve, { once: true }));
  storage.setItem(profile, '{"fullName":"Stale edit"}');
  await announced;
  assert.equal(writes.at(-1).expectedRevision, revision);
  assert.deepEqual(outbox(), [{ key: profile, value: { fullName: "Stale edit" }, deleted: false, expectedRevision: revision }]);
});
