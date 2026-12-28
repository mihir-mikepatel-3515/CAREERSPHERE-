import {test} from "node:test";
import assert from "node:assert/strict";
import {syncWindow} from "../src/lib/jobs/gujarat.mjs";
import {parseNotices} from "../src/lib/jobs/providers/gujarat-government.mjs";

test("IST refresh windows, including midnight",()=>{
  const date=hour=>Date.parse("2026-12-28T"+hour+":00+05:30");
  assert.equal(syncWindow(date("07:59")).next,date("08:00"));
  assert.equal(syncWindow(date("08:00")).next,date("13:00"));
  assert.equal(syncWindow(date("13:01")).next,date("18:00"));
  assert.equal(syncWindow(date("18:00")).next,date("08:00")+86400000);
  assert.equal(syncWindow(date("00:01")).start,date("18:00")-86400000);
});

const table='<table><thead><tr><th>Advt. No.</th><th>Description</th><th>Total Posts</th><th>Last Apply Date</th><th>Apply Online</th></tr></thead><tbody>';
test("verified notices use official links and expire at the Indian deadline",()=>{
  const html=table+'<tr><td><a href="/test.pdf">1/26</a></td><td>Fixture</td><td>5</td><td>28/12/2026</td><td><a href="https://untrusted.example/">Apply</a></td></tr></tbody></table>';
  const close=Date.parse("2026-12-28T18:29:59Z");
  const [job]=parseNotices("GPSC",html,close-1);
  assert.equal(job.sourceUrl,"https://gpsc.gujarat.gov.in/test.pdf");
  assert.equal(job.recruitment.apply,"https://gpsc.gujarat.gov.in/RecruitmentOpen");
  assert.equal(job.recruitment.vacancies,"5");
  assert.deepEqual(parseNotices("GPSC",html,close),[]);
  assert.throws(()=>parseNotices("GPSC",html.replace("28/12","31/02")));
});
test("empty official tables and inaccessible pages stay distinct",()=>{
  assert.deepEqual(parseNotices("GPSC",table+"</tbody></table>"),[]);
  assert.throws(()=>parseNotices("OJAS","<title>Captcha</title>"));
});
