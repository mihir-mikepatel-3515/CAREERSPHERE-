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

export const JOB_PROVIDERS = [
  { id: "adzuna", name: "Adzuna", fetchJobs: adzuna.fetchJobs },
  { id: "jooble", name: "Jooble", fetchJobs: jooble.fetchJobs },
  { id: "remoteok", name: "RemoteOK", fetchJobs: remoteok.fetchJobs },
  { id: "remotive", name: "Remotive", fetchJobs: remotive.fetchJobs },
  { id: "arbeitnow", name: "Arbeitnow", fetchJobs: arbeitnow.fetchJobs },
  { id: "themuse", name: "The Muse", fetchJobs: themuse.fetchJobs },
  { id: "weworkremotely", name: "We Work Remotely", fetchJobs: weworkremotely.fetchJobs },
  { id: "freelancer", name: "Freelancer", fetchJobs: freelancer.fetchJobs },
  { id: "upwork", name: "Upwork", fetchJobs: upwork.fetchJobs },
  { id: "naukri", name: "Naukri partner feed", fetchJobs: naukri.fetchJobs },
  { id: "rss", name: "Configured RSS feeds", fetchJobs: rss.fetchJobs },
];
