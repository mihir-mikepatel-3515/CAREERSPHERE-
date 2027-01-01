import assert from "node:assert/strict";
import {test} from "node:test";
import {recommendationExpiry,recommendationQueryKey} from "../src/lib/jobs/recommendation-cache.mjs";

test("cache query identity changes with filters and model, independently of pagination", () => {
  const key = recommendationQueryKey({page:1,q:"Developer"},"embeddings");
  assert.equal(key,recommendationQueryKey({page:2,cursor:"cursor",q:"Developer"},"embeddings"));
  assert.notEqual(key,recommendationQueryKey({q:"Nurse"},"embeddings"));
  assert.notEqual(key,recommendationQueryKey({q:"Developer",minimumScore:90},"embeddings"));
  assert.notEqual(key,recommendationQueryKey({q:"Developer",postalRadius:10},"embeddings"));
  assert.notEqual(key,recommendationQueryKey({q:"Developer"},"new-embeddings"));
});

test("cache never outlives a vacancy deadline, age bracket transition or matching month", () => {
  const now = new Date("2026-12-28T07:00:00Z");
  const vacancy = {original_posted_at:"2026-12-14T07:00:06Z",last_verified_at:"2026-12-24T07:00:00Z"};
  assert.equal(recommendationExpiry([{job:vacancy}],30,now),now.getTime()+6000);
  assert.equal(recommendationExpiry([{job:{...vacancy,expires_at:"2026-12-28T07:00:03Z"}}],30,now),now.getTime()+3000);
  assert.equal(recommendationExpiry([],30,new Date("2026-12-31T23:59:58Z")),Date.UTC(2027,0));
});
