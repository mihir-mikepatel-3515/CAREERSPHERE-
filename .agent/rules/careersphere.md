---
trigger: always_on
---
# CareerSphere Project Rules
1. **Single-Screen Layout:** Desktop workspace (`>= 768px`) strictly uses `height: 100dvh; overflow: hidden` with internal scroll panels—never add full-page vertical scrolling.
2. **Theme Variables:** Always use semantic CSS custom properties (`--bg-app`, `--bg-surface`, `--text-primary`, `--text-secondary`, `--border-subtle`, `--input-bg`, `--accent-primary`) from `globals.css`. Keep printable A4 sheets (`.resume-sheet`, `.cover-letter-sheet`) locked to white paper (`#ffffff`) with dark ink.
3. **File Boundaries:** Only modify files belonging to your assigned task. Never touch unrelated pages or reformat the whole codebase.

## Antigravity Development & Safety Rules
4. **Active Development Workspace:** Perform all active development in `/Users/mihirpatel/.codex/worktrees/testing/careersphere-codex` on branch `codex/testing`. Preserve all uncommitted and manual changes. Never edit `/Users/mihirpatel/codebiz/10december/careersphere_complete_build-1.48` (`careersphere-demo`) or push/merge to `main` without explicit approval.
5. **Protected Main & Remote Policy:** Never push, merge, force-push, delete branches, deploy, or apply production database migrations without explicit user approval.
6. **Database Safety:** Keep active development and automated testing strictly on local disposable Supabase (`http://127.0.0.1:54321`). Never run write-based automated tests against hosted Supabase (`https://fxhyeyrorouhrlzlpbzg.supabase.co`). Never print, expose, or commit `.env.local` secrets.
7. **Browser & Server Isolation:** Use Google Chrome (dedicated profile) for Antigravity automated testing and leave the user's personal Mozilla Firefox browser untouched unless explicitly requested. Never kill or restart an existing dev server from another checkout without user approval.
8. **Development Workflow:** Analyze → Plan → Implement → Lint/Unit Test → Browser Verify → Inspect Console/Network → Fix → Retest → Build → Report. Always distinguish completed, partial, untested, and blocked items. See `docs/antigravity-dev-environment.md` for current port assignments, Git layout, and changelog.
9. **Autonomous Execution (Standing Approval):** Within `CareerSphere Demo` (`codex/testing` / local Supabase), proceed automatically without pausing for permission on routine development, terminal commands, file edits, dependency installs, browser testing, debugging, fixing, verification, and local Git commits. Only pause for explicit approval before pushing to GitHub, merging into `CareerSphere Complete Build` / `main`, deploying to production, performing destructive operations, incurring charges, or modifying production/hosted data. Never bypass mandatory security restrictions.
