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
  "swiss-grid",
  "timeline",
  "creative-studio","glass","terminal","showcase",
];

const EXPECTED_RESUME_IDS = [
  "single-column",
  "double-column",
  "ivy-league",
  "elegant",
  "crest",
  "timeline",
  "modern",
  "polished",
  "compact",
  "technical","research","clinical",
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

test("resume template registry contains exactly 12 distinct Resume templates and maps legacy IDs", () => {
  const resumes = RESUME_TEMPLATES.filter((t) => t.type === "resume");
  assert.deepEqual(resumes.map((t) => t.id), EXPECTED_RESUME_IDS);
  assert.equal(RESUME_TEMPLATES.length, 12);

  assert.equal(resolveEnhancvTemplateId("enhancv-classic-slate"), "single-column");
  assert.equal(resolveEnhancvTemplateId("enhancv-double-rule-serif"), "ivy-league");
  assert.equal(resolveEnhancvTemplateId("rirekisho"), "single-column");
  assert.equal(getResumeTemplateMeta("ivy-league").id, "ivy-league");
});

test("resolvePortfolioTemplateId preserves new IDs and maps legacy IDs cleanly", () => {
  for (const id of EXPECTED_PORTFOLIO_IDS) {
    assert.equal(resolvePortfolioTemplateId(id), id);
    assert.equal(getPortfolioTemplateMeta(id).id, id);
  }

  assert.equal(resolvePortfolioTemplateId("wix-web-dev"), "developer");
  assert.equal(resolvePortfolioTemplateId("wix-ux-product"), "swiss-grid");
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

test("resume gallery exposes structural filters and distinct page plans",()=>{
  const count=name=>RESUME_TEMPLATES.filter(t=>t.styleFilters.includes(name)).length;
  assert.equal(count("Single Column"),5);
  assert.equal(count("Two Column"),7);
  assert.equal(count("ATS-Friendly"),4);
  assert.equal(new Set(RESUME_TEMPLATES.map(t=>t.layoutFamily)).size,12);
  assert.equal(getResumeTemplateMeta("double-column").sidebarSide,"left");
  assert.equal(getResumeTemplateMeta("crest").sidebarSide,"right");
  assert.ok(getResumeTemplateMeta("research").priority.includes("publicationsResearch"));
});

test("published portfolio includes selected projects and only opted-in private details",async()=>{
  const {publication}=await import("../src/lib/publication.mjs");
  const p={personalInfo:{fullName:"QA",email:"qa@example.org",mobile:"123",city:"Test"},
    socialLinks:{github:"https://github.com/example"},projects:[
      {projectName:"Excluded",includeInPortfolio:false},{projectName:"Manual",privateNotes:"draft"}
    ]};
  const c={visibleSections:["projects","contact"],selectedProjects:[{projectName:"Repository",sourceUrl:"https://github.com/example/test",stars:5}]};
  const snap=publication(p,c);
  assert.deepEqual(snap.profile.personalInfo,{fullName:"QA"});
  assert.equal(snap.profile.socialLinks,undefined);
  assert.deepEqual(snap.profile.projects,[{projectName:"Manual"},...c.selectedProjects]);
  const opted=publication(p,{...c,showEmail:true,showSocial:true});
  assert.deepEqual(opted.profile.personalInfo,{fullName:"QA",email:"qa@example.org"});
  assert.deepEqual(opted.profile.socialLinks,p.socialLinks);
  const hidden=publication(p,{...c,visibleSections:[],showEmail:true,showSocial:true});
  assert.equal(hidden.profile.projects,undefined);
  assert.deepEqual(hidden.profile.personalInfo,{fullName:"QA"});
});
