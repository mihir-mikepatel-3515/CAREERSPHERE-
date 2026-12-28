import test from "node:test";
import assert from "node:assert/strict";
import { findLocationMatch, haversineKm } from "../src/lib/jobs/gujarat-locations.mjs";
import { toDatabaseJob } from "../src/lib/jobs/sync-core.mjs";
import { fetchJobs } from "../src/lib/jobs/providers/smartrecruiters.mjs";

test("locality, district and distance stay distinct in Gujarat",()=>{
  const city=findLocationMatch("Ahmedabad, Gujarat");
  const town=findLocationMatch("Sanand, Gujarat");
  assert.equal(town.city,"Sanand");
  assert.equal(town.district,city.city);
  const distance=haversineKm(city.lat,city.lon,town.lat,town.lon,true);
  assert.ok(distance>20&&distance<25);
  assert.equal(findLocationMatch("Gandhidham, Gujarat").city,"Gandhidham");
  assert.equal(findLocationMatch("Khavda, Gujarat").district,"Kachchh");
  assert.equal(findLocationMatch("Jhagadia, Gujarat").district,"Bharuch");
});

test("distance filtering must not round a job outside 5km into range",()=>{
  const distance=haversineKm(23,72,23.047,72,true);
  assert.ok(distance>5&&distance<5.5);
});

test("the sync preview stays bounded while details remain available",()=>{
  const row=toDatabaseJob({location:"Sanand, Gujarat, India",source:"smartrecruiters",postedAt:new Date(),description:"x".repeat(900),listingDetails:"x".repeat(900)});
  assert.equal(row.city,"Sanand");
  assert.equal(row.snippet.length,600);
  assert.equal(row.listing_details.length,900);
});

test("queue parameters cannot supply another employer hostname",async()=>{
  await assert.rejects(fetchJobs({params:{board:"https://example.com"}}),/Unknown company/);
  await assert.rejects(fetchJobs({params:{board:"AccorHotel"},cursor:{offset:-1}}),/Invalid page/);
});
