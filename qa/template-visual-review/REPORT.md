# CareerSphere Template Visual Review Report

Last updated: 2026-12-25
Environment: `http://localhost:3001` (`codex/testing` worktree, visible Google Chrome)
Backup: `/Users/mihirpatel/.gemini/antigravity/brain/136e92f5-f305-4b4f-bb8c-0c865e8f6584/scratch/careersphere-codex-backup-20261225-2207.tar.gz`

---

## 1. Visual Differences Identified & Corrections Applied

1. **Resume & CV `data-design` Selector Mismatch (`studio.css` / `studio.mjs`):**
   - *Difference:* `studio.css` still targeted legacy `enhancv-*` suffixes (`classic-slate`, `google-tech-bar`, etc.), so the new 16 Resume + 6 CV templates rendered with nearly identical layouts.
   - *Correction:* Added explicit `[data-design=<id>]` structural rules in `src/app/focus/studio.css` and per-template section ordering/typography/header/sidebar rules in `src/app/focus/studio.mjs` for all 22 Resume & CV templates (right-aligned dates, centered Ivy League serif, colored sidebars, timeline tracks, split mastheads, academic double rules, and framed research borders).
2. **Portfolio Preview Cards (`PortfolioPreviewCard.js`):**
   - *Difference:* Previous miniature cards showed a giant zoomed-in `YN` square and clipped navigation.
   - *Correction:* Replaced with `PortfolioPreviewCard` (`16:10` browser-frame viewport, `1200px` desktop render scaled dynamically via `ResizeObserver`, `transform-origin: top left`, `overflow: hidden`, `pointer-events: none`, single bottom-right pill).
3. **12 Distinct Portfolio Architectures (`PortfolioPreview.js` & `portfolioWebsite.css`):**
   - *Correction:* Built 12 independent layout renderers (`swiss-grid`, `editorial-author`, `studio-timeline`, `photo-led-index`, `brand-studio`, `visual-carousel`, `bento-grid`, `dark-mono`, `executive-profile`, `digital-resume`, `case-study-pro`, `academic-scholar`) with zero shared hero/card-grid duplication.

---

## 2. Resume Templates Checklist (16/16)

| # | Template ID | Name | Primary Reference & URL | Reference Screenshot | Implementation Screenshot | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `harvard-classic` | Harvard Classic | Harvard / Rezi (`https://www.rezi.ai/resume-templates`) | `references/resume/rezi-gallery.png` | `implementation/resume/harvard-classic.png` | Verified |
| 2 | `technical-pro` | Technical Pro | Overleaf / Rezi (`https://www.overleaf.com/gallery/tagged/cv`) | `references/cv/overleaf-cv-gallery.png` | `implementation/resume/technical-pro.png` | Verified |
| 3 | `essential-ats` | Essential ATS | Jobscan / Rezi (`https://www.jobscan.co/resume-templates`) | `references/resume/jobscan-gallery.png` | `implementation/resume/essential-ats.png` | Verified |
| 4 | `modern-dual` | Modern Dual | Enhancv (`https://enhancv.com/resume-templates/`) | `references/resume/enhancv-gallery.png` | `implementation/resume/modern-dual.png` | Verified |
| 5 | `executive-elite` | Executive Elite | Novorésumé (`https://novoresume.com/resume-templates`) | `references/resume/novoresume-gallery.png` | `implementation/resume/executive-elite.png` | Verified |
| 6 | `pure-minimal` | Pure Minimal | Enhancv (`https://enhancv.com/resume-templates/`) | `references/resume/enhancv-gallery.png` | `implementation/resume/pure-minimal.png` | Verified |
| 7 | `corporate-pro` | Corporate Pro | Resume.io (`https://resume.io/resume-templates`) | `references/resume/resumeio-gallery.png` | `implementation/resume/corporate-pro.png` | Verified |
| 8 | `consultant` | Consultant | Harvard / Rezi (`https://www.rezi.ai/resume-templates`) | `references/resume/rezi-gallery.png` | `implementation/resume/consultant.png` | Verified |
| 9 | `professional-sidebar` | Professional Sidebar | Resume.io (`https://resume.io/resume-templates`) | `references/resume/resumeio-gallery.png` | `implementation/resume/professional-sidebar.png` | Verified |
| 10 | `career-timeline` | Career Timeline | Enhancv (`https://enhancv.com/resume-templates/`) | `references/resume/enhancv-gallery.png` | `implementation/resume/career-timeline.png` | Verified |
| 11 | `skills-first` | Skills First | Novorésumé (`https://novoresume.com/resume-templates`) | `references/resume/novoresume-gallery.png` | `implementation/resume/skills-first.png` | Verified |
| 12 | `hybrid-professional` | Hybrid Professional | Novorésumé (`https://novoresume.com/resume-templates`) | `references/resume/novoresume-gallery.png` | `implementation/resume/hybrid-professional.png` | Verified |
| 13 | `graduate-launch` | Graduate Launch | Harvard / Novorésumé (`https://novoresume.com/resume-templates`) | `references/resume/novoresume-gallery.png` | `implementation/resume/graduate-launch.png` | Verified |
| 14 | `creative-professional` | Creative Professional | Enhancv (`https://enhancv.com/resume-templates/`) | `references/resume/enhancv-gallery.png` | `implementation/resume/creative-professional.png` | Verified |
| 15 | `international` | International | Resume.io (`https://resume.io/resume-templates`) | `references/resume/resumeio-gallery.png` | `implementation/resume/international.png` | Verified |
| 16 | `compact-pro` | Compact Pro | Rezi (`https://www.rezi.ai/resume-templates`) | `references/resume/rezi-gallery.png` | `implementation/resume/compact-pro.png` | Verified |

---

## 3. CV Templates Checklist (6/6)

| # | Template ID | Name | Primary Reference & URL | Reference Screenshot | Implementation Screenshot | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `academic-scholar` | Academic Scholar | Overleaf (`https://www.overleaf.com/gallery/tagged/cv`) | `references/cv/overleaf-cv-gallery.png` | `implementation/cv/academic-scholar.png` | Verified |
| 2 | `research-professional` | Research Professional | Overleaf (`https://www.overleaf.com/gallery/tagged/cv`) | `references/cv/overleaf-cv-gallery.png` | `implementation/cv/research-professional.png` | Verified |
| 3 | `medical-professional` | Medical Professional | Overleaf (`https://www.overleaf.com/gallery/tagged/cv`) | `references/cv/overleaf-cv-gallery.png` | `implementation/cv/medical-professional.png` | Verified |
| 4 | `professional-career-cv` | Professional Career CV | Resume.io (`https://resume.io/resume-templates`) | `references/resume/resumeio-gallery.png` | `implementation/cv/professional-career-cv.png` | Verified |
| 5 | `international-cv` | International CV | Resume.io (`https://resume.io/resume-templates`) | `references/resume/resumeio-gallery.png` | `implementation/cv/international-cv.png` | Verified |
| 6 | `graduate-phd-cv` | Graduate & PhD CV | Overleaf (`https://www.overleaf.com/gallery/tagged/cv`) | `references/cv/overleaf-cv-gallery.png` | `implementation/cv/graduate-phd-cv.png` | Verified |

---

## 4. Online Portfolio Templates Checklist (12/12)

| # | Template ID | Name | Primary Reference & URL | Reference Screenshot | Implementation Screenshot | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `swiss-grid` | Swiss Grid | Google AI Studio (`https://aistudio.google.com/templates/portfolio`) | `references/portfolio/aistudio-portfolio.png` | `implementation/portfolio/swiss-grid.png` | Verified |
| 2 | `editorial-author` | Editorial Author | Google AI Studio (`https://aistudio.google.com/templates/portfolio`) | `references/portfolio/aistudio-portfolio.png` | `implementation/portfolio/editorial-author.png` | Verified |
| 3 | `studio-timeline` | Studio Timeline | Google AI Studio (`https://aistudio.google.com/templates/portfolio`) | `references/portfolio/aistudio-portfolio.png` | `implementation/portfolio/studio-timeline.png` | Verified |
| 4 | `photo-led-index` | Photo-Led Index | Google AI Studio (`https://aistudio.google.com/templates/portfolio`) | `references/portfolio/aistudio-portfolio.png` | `implementation/portfolio/photo-led-index.png` | Verified |
| 5 | `brand-studio` | Brand Studio | Google AI Studio (`https://aistudio.google.com/templates/portfolio`) | `references/portfolio/aistudio-portfolio.png` | `implementation/portfolio/brand-studio.png` | Verified |
| 6 | `visual-carousel` | Visual Carousel | Framer (`https://www.framer.com/marketplace/templates/categories/portfolio/`) | `references/portfolio/framer-portfolio.png` | `implementation/portfolio/visual-carousel.png` | Verified |
| 7 | `bento-grid` | Bento Grid | Google AI Studio (`https://aistudio.google.com/templates/portfolio`) | `references/portfolio/aistudio-portfolio.png` | `implementation/portfolio/bento-grid.png` | Verified |
| 8 | `dark-mono` | Dark Mono | Framer (`https://www.framer.com/marketplace/templates/categories/portfolio/`) | `references/portfolio/framer-portfolio.png` | `implementation/portfolio/dark-mono.png` | Verified |
| 9 | `executive-profile` | Executive Profile | Framer (`https://www.framer.com/marketplace/templates/categories/portfolio/`) | `references/portfolio/framer-portfolio.png` | `implementation/portfolio/executive-profile.png` | Verified |
| 10 | `digital-resume` | Digital Resume | DevFolio (`https://bootstrapmade.com/devfolio-bootstrap-portfolio-html-template/`) | `references/portfolio/devfolio.png` | `implementation/portfolio/digital-resume.png` | Verified |
| 11 | `case-study-pro` | Case Study Pro | FolioOne (`https://bootstrapmade.com/folioone-bootstrap-portfolio-website-template/`) | `references/portfolio/folioone.png` | `implementation/portfolio/case-study-pro.png` | Verified |
| 12 | `academic-scholar` | Academic Scholar | Overleaf / Academic (`https://www.overleaf.com/gallery/tagged/cv`) | `references/cv/overleaf-cv-gallery.png` | `implementation/portfolio/academic-scholar.png` | Verified |

---

## 5. Automated Validation Summary
- `npm test`: **39/39 passed**
- `npm run lint`: **Passed (0 errors)**
- `npm run build`: **Passed (122/122 static pages)**
- `E2E_BASE_URL=http://localhost:3001 npx playwright test e2e/workflow.spec.js -g "portfolio gallery"`: **Passed (1/1)**
- **Scope Limitation:** Authenticated Candidate PDF downloads and Candidate Portfolio publish/unpublish in-browser checks require `E2E_EMAIL`/`E2E_PASSWORD` credentials and were not executed in Chrome.
