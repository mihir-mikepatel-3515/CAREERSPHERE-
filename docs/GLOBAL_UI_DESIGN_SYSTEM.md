# CareerSphere — Global UI & Design System Standard

**Branch:** `codex/testing` · **Primary Font:** `Plus Jakarta Sans` (loaded via `next/font/google`)

## 1. Semantic Theme Variables (Light & Dark Mode)
Always consume semantic custom properties from `src/app/globals.css`:
- `--bg-app` — page canvas background
- `--bg-surface` — elevated card/panel/modal surface
- `--text-primary` — high-contrast headings and body copy
- `--text-secondary` — muted labels, subtitles, and metadata
- `--border-subtle` — card/input/dropdown borders
- `--input-bg` — form input/textarea fills
- `--accent-primary` — CareerSphere royal blue accent

> Printable A4 sheets (`.resume-sheet`, `.cover-letter-sheet`) remain locked to white paper (`#ffffff`) with dark ink.

## 2. Typography Hierarchy
| Element | Size | Weight |
|---|---:|---:|
| Landing Hero Heading | `48–56px` desktop | `700` |
| Page Title | `28–30px` (`clamp(24px, 2.4vw, 30px)`) | `700` |
| Section Heading | `20–24px` | `600` |
| Card Title | `16–18px` | `600–700` |
| Body Text | `14px` | `400` |
| Buttons | `13–14px` | `600` |
| Form Labels | `13–14px` | `500–600` |
| Sidebar Navigation | `14px` | `500` |
| Secondary Metadata | `12–13px` | `400` |

## 3. Spacing, Layout & Components
- **Spacing scale:** `4px / 8px` increments (`gap: 8–12px` buttons, `16–24px` card grids, `24px` modal padding).
- **Buttons:** `height: 40px`, `border-radius: 10–12px`, `14–16px` Lucide icons, visible `:focus-visible` outline (`2px solid var(--accent-primary)`).
- **Cards:** `border-radius: 14–16px`, `padding: 20px`, equal-height grid rows, bottom-aligned action footers.
- **Responsive Breakpoints:** `320`, `375`, `390` (1-col), `768` (2-col), `1024`, `1280`, `1440`, `1920` (3–4 col).
- **Motion:** Lightweight CSS transforms & transitions (`150–320ms`), honoring `@media (prefers-reduced-motion: reduce)`.
