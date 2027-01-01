import * as smart from "./smartrecruiters.mjs";
import * as remotejobs from "./remotejobs";
import * as jobicy from "./jobicy";
import * as jobtech from "./jobtech";
import * as teaching from "./teaching-vacancies";
import * as himalayas from "./himalayas";
import { employer } from "./employer";
import * as adzuna from "./adzuna";
import * as jooble from "./jooble";
import * as remoteok from "./remoteok";
import * as remotive from "./remotive";
import * as arbeitnow from "./arbeitnow";
import * as themuse from "./themuse";
import * as weworkremotely from "./weworkremotely";
import * as rss from "./rss";
import * as freelancer from "./freelancer";
import * as upwork from "./upwork";
import * as naukri from "./naukri";
import * as ncs from "./ncs";
import * as anubandham from "./anubandham";
import * as government from "./government";

export const JOB_PROVIDERS = [
  { id: "smartrecruiters", name: "SmartRecruiters", buildUnits: smart.buildUnits, fetchJobs: smart.fetchJobs },
  { id: "remotejobs", name: "RemoteJobs.org", fetchJobs: remotejobs.fetchJobs, pageDelayMs: 40000 },
  { id: "jobicy", name: "Jobicy", fetchJobs: jobicy.fetchJobs },
  { id: "teaching-vacancies", name: "GOV.UK Teaching Vacancies", fetchJobs: teaching.fetchJobs, configured: teaching.configured },
  { id: "jobtech", name: "Arbetsförmedlingen", fetchJobs: jobtech.fetchJobs },
  employer("greenhouse", "Greenhouse"), employer("lever", "Lever"), employer("ashby", "Ashby"),
  { id: "adzuna", name: "Adzuna", fetchJobs: adzuna.fetchJobs, buildUnits: adzuna.buildUnits, configured: adzuna.configured },
  { id: "jooble", name: "Jooble", fetchJobs: jooble.fetchJobs, buildUnits: jooble.buildUnits, configured: jooble.configured },
  { id: "himalayas", name: "Himalayas", fetchJobs: himalayas.fetchJobs },
  { id: "remoteok", name: "RemoteOK", fetchJobs: remoteok.fetchJobs },
  { id: "remotive", name: "Remotive", fetchJobs: remotive.fetchJobs },
  { id: "arbeitnow", name: "Arbeitnow", fetchJobs: arbeitnow.fetchJobs },
  { id: "themuse", name: "The Muse", fetchJobs: themuse.fetchJobs },
  { id: "weworkremotely", name: "We Work Remotely", fetchJobs: weworkremotely.fetchJobs, buildUnits: weworkremotely.buildUnits },
  { id: "freelancer", name: "Freelancer", fetchJobs: freelancer.fetchJobs, configured: freelancer.configured },
  { id: "upwork", name: "Upwork", fetchJobs: upwork.fetchJobs, configured: upwork.configured },
  { id: "naukri", name: "Naukri partner feed", fetchJobs: naukri.fetchJobs, configured: naukri.configured },
  { id: "ncs", name: "National Career Service (NCS)", fetchJobs: ncs.fetchJobs, configured: ncs.configured },
  { id: "anubandham", name: "Anubandham Gujarat", fetchJobs: anubandham.fetchJobs, configured: anubandham.configured },
  { id: "government", name: "Government Employment Portals", fetchJobs: government.fetchJobs, configured: government.configured },
  { id: "rss", name: "Configured RSS feeds", fetchJobs: rss.fetchJobs, buildUnits: rss.buildUnits, configured: rss.configured },
];
