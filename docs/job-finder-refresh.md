# Job Finder local refresh

Run one scheduler per project with Node 24 and local Supabase running.

```sh
node --env-file=.env.local scripts/daily-gujarat.mjs
```

The process runs at 08:00, 13:00 and 18:00 India time. It catches up a missed window on startup using the latest successful SmartRecruiters scan. Keep the process running. After a restart of the computer, start the scheduler again. Both development servers share the local database.

For a single refresh while the scheduler is idle, run `node --env-file=.env.local scripts/sync-gujarat.mjs`. Both entry points require the local Supabase URL. Each board writes a sync log. Check the console for the corresponding board name, record count and provider errors. An HTTP 404 or verification challenge does not establish that a board has closed its vacancies.

The scheduler checks public Greenhouse, Ashby and Lever employer boards, SmartRecruiters Gujarat postings and the OJAS and GPSC notice pages. It does not update every source in the historical index. It marks elapsed deadlines expired and reconciles missing IDs after successful employer scans. Government notices require a readable table with an advertisement number, description and closing date. Empty government tables preserve earlier notices until their deadlines. A date without a time is treated as the end of the day in India. Users should verify the exact deadline on the official portal.

## Application handoff

The application review URL identifies a private application and a job. The page loads that member’s profile and references their selected documents. Private uploads require consent. The official application link opens without sending a referrer. Users must attach files and complete the employer form on the destination site. Opening the form leaves the submission unconfirmed.
