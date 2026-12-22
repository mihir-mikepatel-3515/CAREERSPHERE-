---
trigger: always_on
---
# CareerSphere Project Rules
1. **Single-Screen Layout:** Desktop workspace (`>= 768px`) strictly uses `height: 100dvh; overflow: hidden` with internal scroll panels—never add full-page vertical scrolling.
2. **Theme Variables:** Always use semantic CSS custom properties (`--bg-app`, `--bg-surface`, `--text-primary`, `--text-secondary`, `--border-subtle`, `--input-bg`, `--accent-primary`) from `globals.css`. Keep printable A4 sheets (`.resume-sheet`, `.cover-letter-sheet`) locked to white paper (`#ffffff`) with dark ink.
3. **File Boundaries:** Only modify files belonging to your assigned task. Never touch unrelated pages or reformat the whole codebase.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Codex workspace isolation

- Develop only in careersphere-codex on codex/testing. Check the working directory and branch before edits. Preserve other contributors' changes.
- The original checkout and localhost:3000 belong to manual testing. Never edit that checkout, change its branch, control the user's browser, or stop or restart its server.
- Run npm run dev -- --port 3001 in this worktree. Keep node_modules, .next and .env.local independent. Set NEXT_PUBLIC_APP_URL and CAREERSPHERE_BASE_URL to http://localhost:3001.
- Reproduce reports on http://localhost:3001 only. Use fresh Playwright contexts, isolated data and dedicated test accounts. Run E2E_BASE_URL=http://localhost:3001 npm run test:e2e and relevant lint, unit, integration and build checks.
- Keep credentials private. Preserve Supabase and Vercel integrations. Never enable demo OTP on production Supabase, perform destructive database operations or modify production settings.
- Commit verified changes on codex/testing. Report the results and exact merge command for the user to run from their original checkout. Wait for explicit approval before merging, pushing, applying production migrations or deploying. Never force-push, reset or delete branches.

### Database and browser isolation
- Reserve Safari and localhost:3000 for manual testing. Use isolated Playwright contexts or a dedicated Chrome profile on localhost:3001.
- For hosted tests, verify that the Supabase target is the non-default codex-testing branch of careersphere before connecting. If unavailable, leave hosted integration disconnected and report skipped checks.
- Use synthetic fixtures and dedicated member and administrator accounts only. Keep storage tests on the isolated target. Never copy production records or secrets. Limit deletion tests to disposable test accounts and their fixtures.
- Fixed demo OTP is restricted to a disposable local Supabase instance. Keep it disabled on every hosted branch.
- Prepare migrations in this worktree and test them independently. Report actual results and pending migrations. Obtain explicit approval before any code or database merge, paid provisioning or production change.

## Local-only testing (supersedes hosted testing instructions)

- Use only careersphere-codex on codex/testing, localhost:3001, independent Playwright sessions and local Supabase (Colima profile careersphere). Never interrupt localhost:3000 or use Safari.
- Test migrations locally with synthetic data. Never link to or modify hosted Supabase without explicit approval. No additional charges.
- Commit verified changes and report tests. Wait for explicit approval before pushing, merging code or databases, or deploying to production.

## Antigravity IDE Development Environment

- **Primary IDE:** Antigravity IDE (replaces Codex for active development).
- **Active worktree:** `/Users/mihirpatel/.codex/worktrees/testing/careersphere-codex` (`codex/testing`), using local disposable Supabase (`http://127.0.0.1:54321`).
- **Protected checkout:** `/Users/mihirpatel/codebiz/10december/careersphere_complete_build-1.48` (`careersphere-demo`) connects to hosted Supabase (`https://fxhyeyrorouhrlzlpbzg.supabase.co`) and must NOT be modified or used for automated write testing.
- **Browser separation:** Antigravity uses Google Chrome for automated testing; Mozilla Firefox is reserved for the user's personal manual testing (do not control, close, or refresh Firefox unless requested).
- **Port transition note:** Until the user approves stopping the existing `careersphere_complete_build-1.48` server on `localhost:3000`, `localhost:3001` is the active `codex/testing` local-Supabase server. See `docs/antigravity-dev-environment.md` for full setup details, safe dual-server commands, known issues, and changelog.
- **Autonomous execution (standing approval):** Proceed automatically with routine development, terminal commands, file edits, dependency installations, automated browser testing, debugging, error fixing, verification, and local Git commits within `codex/testing` (local Supabase). Do not pause between development stages for routine approvals. Require explicit user approval only for pushing to GitHub, merging into `CareerSphere Complete Build` / `main`, deploying to production, destructive operations, paid charges, or modifying production/hosted data. Never bypass mandatory security restrictions.
