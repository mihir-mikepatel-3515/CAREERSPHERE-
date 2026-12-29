import test from "node:test";
import assert from "node:assert/strict";
import {
  PORTFOLIO_TEMPLATES,
  PORTFOLIO_TEMPLATE_IDS,
  resolvePortfolioTemplateId,
  getPortfolioTemplateMeta,
} from "../src/data/portfolioTemplates.js";
import {
  RESUME_TEMPLATES,
  resolveEnhancvTemplateId,
  getResumeTemplateMeta,
} from "../src/data/resumeTemplates.js";
import { NEUTRAL_PORTFOLIO_PREVIEW_PROFILE } from "../src/data/portfolioPreviewSample.js";

const EXPECTED_PORTFOLIO_IDS = [
  "editorial",
  "developer",
  "minimal",
  "executive",
  "bento",
  "dark-studio",
  "creative-studio",
  "product-designer",
  "swiss-grid",
  "personal-brand",
  "timeline",
  "academic",
];

const EXPECTED_RESUME_IDS = [
  "classic-professional",
  "ats-essential",
  "modern-professional",
  "executive",
  "harvard-classic",
  "minimal",
  "technical",
  "corporate",
  "creative",
  "graduate",
  "contemporary",
  "elegant",
];

const EXPECTED_CV_IDS = [
  "academic-research-cv",
  "university-graduate-cv",
  "research-scientist-cv",
  "medical-healthcare-cv",
  "international-professional-cv",
  "teaching-education-cv",
];

test("portfolio template registry contains exactly 12 distinct templates", () => {
  assert.equal(PORTFOLIO_TEMPLATES.length, 12);
  assert.deepEqual(PORTFOLIO_TEMPLATE_IDS, EXPECTED_PORTFOLIO_IDS);

  const architectures = new Set(PORTFOLIO_TEMPLATES.map((t) => t.architecture));
  assert.equal(architectures.size, 12);

  for (const tpl of PORTFOLIO_TEMPLATES) {
    assert.ok(tpl.name.length > 0);
    assert.ok(["light", "dark"].includes(tpl.defaultTheme));
    assert.match(tpl.defaultAccent, /^#[0-9a-f]{6}$/i);
    assert.ok(Array.isArray(tpl.supportedSections) && tpl.supportedSections.length > 0);
  }
});

test("resume & CV template registry contains expanded Resume and 6 CV templates", () => {
  const resumes = RESUME_TEMPLATES.filter((t) => t.type === "resume");
  const cvs = RESUME_TEMPLATES.filter((t) => t.type === "cv");
  const resumeIds = new Set(resumes.map((t) => t.id));
  for (const legacyId of EXPECTED_RESUME_IDS) {
    assert.ok(resumeIds.has(legacyId), `Missing expected resume template ${legacyId}`);
  }
  assert.equal(resumes.length, 37);
  assert.deepEqual(cvs.map((t) => t.id), EXPECTED_CV_IDS);
  assert.equal(RESUME_TEMPLATES.length, 43);

  assert.equal(resolveEnhancvTemplateId("enhancv-classic-slate"), "classic-professional");
  assert.equal(resolveEnhancvTemplateId("enhancv-double-rule-serif"), "harvard-classic");
  assert.equal(getResumeTemplateMeta("harvard-classic").id, "harvard-classic");
  assert.equal(getResumeTemplateMeta("academic-research-cv").type, "cv");
});

test("resolvePortfolioTemplateId preserves new IDs and maps legacy IDs cleanly", () => {
  for (const id of EXPECTED_PORTFOLIO_IDS) {
    assert.equal(resolvePortfolioTemplateId(id), id);
    assert.equal(getPortfolioTemplateMeta(id).id, id);
  }

  assert.equal(resolvePortfolioTemplateId("wix-web-dev"), "developer");
  assert.equal(resolvePortfolioTemplateId("wix-ux-product"), "product-designer");
  assert.equal(resolvePortfolioTemplateId("folio-bento"), "bento");
  assert.equal(resolvePortfolioTemplateId("r2p-classic-pro"), "executive");
  assert.equal(resolvePortfolioTemplateId("editorial-author"), "editorial");
  assert.equal(resolvePortfolioTemplateId("non-existent-id"), "editorial");
});

test("neutral preview dataset uses neutral placeholders without candidate PII", () => {
  assert.equal(NEUTRAL_PORTFOLIO_PREVIEW_PROFILE.personalInfo.fullName, "Your Name");
  assert.equal(NEUTRAL_PORTFOLIO_PREVIEW_PROFILE.professionalHeadline, "Your Role");
  assert.equal(NEUTRAL_PORTFOLIO_PREVIEW_PROFILE.projects[0].projectName, "Featured Project");
});
