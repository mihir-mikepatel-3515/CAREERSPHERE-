import { portals } from "./gujarat.mjs";

export const PORTAL_DIRECTORY = [
  {
    group: "Gujarat Government",
    links: [
      { name: "OJAS Gujarat", authorizationRequired: true, url: portals.OJAS },
      { name: "GPSC", url: portals.GPSC },
      { name: "GSSSB", url: "https://gsssb.gujarat.gov.in/" },
      { name: "GPSSB", url: "https://gpssb.gujarat.gov.in/" },
      { name: "Anubandham Gujarat", provider: "anubandham", url: "https://anubandham.gujarat.gov.in/" },
      { name: "Gujarat High Court", url: "https://hc-ojas.gujarat.gov.in/" },
      { name: "Gujarat Police", url: "https://police.gujarat.gov.in/" },
    ],
  },
  {
    group: "Private Sector",
    links: [
      { name: "Naukri.com", provider: "naukri", url: "https://www.naukri.com/jobs-in-gujarat" },
      { name: "Indeed India", url: "https://in.indeed.com/jobs?l=Gujarat" },
      { name: "LinkedIn Jobs", url: "https://www.linkedin.com/jobs/search/?location=Gujarat%2C%20India" },
      { name: "Foundit", url: "https://www.foundit.in/srp/results?locations=Gujarat" },
      { name: "Apna", url: "https://apna.co/jobs" },
      { name: "Shine", url: "https://www.shine.com/job-search/jobs-in-gujarat" },
      { name: "WorkIndia", url: "https://www.workindia.in/" },
      { name: "National Career Service", provider: "ncs", url: "https://www.ncs.gov.in/" },
    ],
  },
  {
    group: "India Government",
    links: [
      { name: "UPSC", url: "https://upsc.gov.in/" },
      { name: "SSC", url: "https://ssc.gov.in/" },
      { name: "Railway Recruitment (RRB)", url: "https://www.rrbcdg.gov.in/" },
      { name: "IBPS", url: "https://www.ibps.in/" },
      { name: "SBI Careers", url: "https://sbi.co.in/web/careers" },
      { name: "India Post", url: "https://indiapostgdsonline.gov.in/" },
    ],
  },
  {
    group: "International",
    links: [
      { name: "Remote OK", provider: "remoteok", url: "https://remoteok.com/" },
      { name: "We Work Remotely", provider: "weworkremotely", url: "https://weworkremotely.com/" },
    ],
  },
  {
    group: "Freelance and Internships",
    links: [
      { name: "Upwork", provider: "upwork", url: "https://www.upwork.com/" },
      { name: "Freelancer", provider: "freelancer", url: "https://www.freelancer.com/" },
      { name: "Internshala", url: "https://internshala.com/" },
    ],
  },
];
