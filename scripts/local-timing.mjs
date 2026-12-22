// Small read-only warm test. Never follow redirects off the local server.
import { expect } from "@playwright/test";

const origin = "http://localhost:3001";
const paths = ["/","/jobs","/templates","/api/job-board"];
async function sample(path) {
  const start = performance.now();
  const response = await fetch(origin + path, {
    redirect:"error",
    signal:AbortSignal.timeout(30000),
  });
  expect(response.status).toBe(200);
  const body = await response.arrayBuffer();
  expect(body.byteLength).toBeGreaterThan(0);
  return Math.round(performance.now()-start);
}

for (const path of paths) {
  await sample(path);
  for (const concurrency of [1,3]) {
    const times = [];
    for (let i=0;i<12;i+=concurrency) {
      times.push(...await Promise.all(Array.from({length:concurrency},()=>sample(path))));
    }
    times.sort((a,b)=>a-b);
    console.log(path,concurrency,"median",(times[5]+times[6])/2,"max",times[11]);
  }
}
