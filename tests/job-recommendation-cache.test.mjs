import assert from "node:assert/strict";
import {test} from "node:test";
import {recommendationExpiry,recommendationKey} from "../src/lib/jobs/recommendation-cache.mjs";

const profile = {id:"owner-profile",data:{skills:["SQL"]},preferences:{locations:["Surat"]}};
const settings = {revision:1};

test("cache identity binds active profile, profile content, preferences, settings and query", () => {
  const key = recommendationKey(profile,settings,{page:1,q:"Developer"},"embeddings");
  assert.equal(key,recommendationKey(profile,settings,{page:2,cursor:"cursor",q:"Developer"},"embeddings"));
  assert.notEqual(key,recommendationKey({...profile,id:"other-profile"},settings,{q:"Developer"},"embeddings"));
  assert.notEqual(key,recommendationKey({...profile,data:{skills:[]}},settings,{q:"Developer"},"embeddings"));
  assert.notEqual(key,recommendationKey({...profile,preferences:{}},settings,{q:"Developer"},"embeddings"));
  assert.notEqual(key,recommendationKey(profile,{revision:2},{q:"Developer"},"embeddings"));
  assert.notEqual(key,recommendationKey(profile,settings,{q:"Nurse"},"embeddings"));
});

test("cache never outlives a vacancy deadline, age bracket transition or matching month", () => {
  const now = new Date("2026-12-28T07:00:00Z");
  const vacancy = {original_posted_at:"2026-12-14T07:00:06Z",last_verified_at:"2026-12-24T07:00:00Z"};
  assert.equal(recommendationExpiry([{job:vacancy}],30,now),now.getTime()+6000);
  assert.equal(recommendationExpiry([{job:{...vacancy,expires_at:"2026-12-28T07:00:03Z"}}],30,now),now.getTime()+3000);
  assert.equal(recommendationExpiry([],30,new Date("2026-12-31T23:59:58Z")),Date.UTC(2027,0));
});
