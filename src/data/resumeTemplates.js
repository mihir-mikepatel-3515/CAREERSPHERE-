// Keep stored IDs stable when a member switches layouts.
const designs = [
  // id, name, category, header, font, accent, sidebar width, side, priority, sidebar sections
  ["single-column","Minimal ATS","ATS-Friendly","Plain","Arial","#222222",0,null,["workExperience","education","technicalSkills"]],
  ["double-column","Modern Sidebar","Modern","Plain","Inter, Arial","#16465a",30,"Left",["workExperience","projects","education"]],
  ["ivy-league","Classic Executive","Executive","Rule","Georgia","#171717",0,null,["workExperience","education","achievements"]],
  ["elegant","Editorial Premium","Executive","Plain","Arial","#8c4328",28,"Left",["achievements","workExperience"],["education","languages","technicalSkills","certifications"]],
  ["crest","Premium Corporate","Executive","Band","Arial","#19354e",27,"Right",["workExperience","projects"],["education","technicalSkills","languages","certifications"]],
  ["timeline","Elegant Timeline","Modern","Split","Georgia","#386563",0,null,["workExperience","education"]],
  ["modern","Bold Contemporary","Creative","Stripe","Verdana","#393184",39,"Right",["workExperience","projects"],["professionalSummary","education","technicalSkills","languages"]],
  ["polished","Creative Designer","Creative","Plain","Arial","#aa344e",37,"Left",["technicalSkills","projects","workExperience"],["professionalSummary","technicalSkills","education","languages"]],
  ["compact","Compact Professional","Professional","Split","Arial","#0f6764",32,"Right",["technicalSkills","education","workExperience"],["technicalSkills","education","certifications","languages"]],
  ["technical","Technical Professional","Technical","Rule","Arial","#1e477e",0,null,["technicalSkills","projects","workExperience"]],
  ["research","Academic Research","Academic","Plain","Times New Roman","#422e40",0,null,["education","publicationsResearch","achievements","certifications"]],
  ["clinical","Healthcare Professional","Healthcare","Box","Verdana","#076b67",35,"Left",["certifications","education","workExperience"],["certifications","education","additionalInformation","languages"]],
];

export const RESUME_TEMPLATES = designs.map(([id,name,category,headerVariant,fontFamily,defaultAccent,width,sidebarSide,priority,rail]) => {
  const atsFriendly = ["single-column","technical","ivy-league","research"].includes(id);
  return {
    id,name,type:"resume",category,headerVariant,fontFamily,defaultAccent,priority,rail,
    width:width||32,sidebarSide:sidebarSide?.toLowerCase(),layoutFamily:id,twoColumn:!!width,atsFriendly,
    supportsPhoto:!!width && id!=="compact",monochrome:["single-column","ivy-league"].includes(id),
    styleFilters:["All",category,width?"Two Column":"Single Column",...(atsFriendly?["ATS-Friendly"]:[])],
    palette:[defaultAccent],sampleKey:"software-developer",exportFormats:["PDF","DOCX"]
  };
});

export const RESUME_PRIMARY_FILTERS = ["All", "ATS-Friendly", "Modern", "Minimal", "Executive", "Creative"];
export const RESUME_SECONDARY_FILTERS = [];
export const RESUME_TEMPLATE_FILTERS = ["All", "ATS-Friendly", "Modern", "Minimal", "Executive", "Creative"];

export const TWO_COLUMN_TEMPLATE_IDS = RESUME_TEMPLATES.filter((t) => t.twoColumn).map((t) => t.id);

const LEGACY_TEMPLATE_MAP = {
  "classic-professional": "single-column",
  "traditional": "ivy-league",
  "professional": "double-column",
  "prime-ats": "single-column",
  "ats-essential": "single-column",
  "specialist-ats": "single-column",
  "clean": "polished",
  "simple-ats": "single-column",
  "corporate": "crest",
  "clear": "polished",
  "precision-ats": "compact",
  "two-column-ats": "double-column",
  "balanced": "double-column",
  "header-ats": "single-column",
  "essential": "single-column",
  "vivid": "modern",
  "calligraphic": "elegant",
  "harmonized": "polished",
  "defined": "double-column",
  "minimal": "polished",
  "industrial": "compact",
  "creative": "modern",
  "bold": "crest",
  "authority": "crest",
  "half-tone": "double-column",
  "executive": "crest",
  "statement": "modern",
  "modern-professional": "modern",
  "pastel": "polished",
  "visionary": "modern",
  "color-splash": "modern",
  "harvard-classic": "ivy-league",
  "graduate": "timeline",
  "technical": "compact",
  "contemporary": "timeline",
  "academic-research-cv": "ivy-league",
  "university-graduate-cv": "timeline",
  "research-scientist-cv": "ivy-league",
  "medical-healthcare-cv": "double-column",
  "international-professional-cv": "crest",
  "teaching-education-cv": "elegant",
  "essential-ats": "single-column",
  "modern-dual": "double-column",
  "executive-elite": "crest",
  "pure-minimal": "polished",
  "corporate-pro": "crest",
  "consultant": "timeline",
  "professional-sidebar": "double-column",
  "career-timeline": "timeline",
  "skills-first": "compact",
  "hybrid-professional": "modern",
  "graduate-launch": "timeline",
  "creative-professional": "modern",
  "compact-pro": "compact",
  "technical-pro": "compact",
  "academic-scholar": "ivy-league",
  "research-professional": "ivy-league",
  "medical-professional": "double-column",
  "professional-career-cv": "crest",
  "international-cv": "crest",
  "graduate-phd-cv": "ivy-league",
  "enhancv-double-contour": "double-column",
  "enhancv-high-performer-photo": "crest",
  "enhancv-classic-slate": "single-column",
  "enhancv-executive-navy-sidebar": "crest",
  "enhancv-modern-cyan-banner": "modern",
  "enhancv-slate-sidebar-right": "crest",
  "enhancv-dark-sidebar-left": "double-column",
  "enhancv-navy-top-banner": "crest",
  "enhancv-sky-sidebar-left": "modern",
  "enhancv-botanical-editorial": "elegant",
  "enhancv-photo-split-geometric": "modern",
  "enhancv-photo-card-swiss": "polished",
  "enhancv-timeline-accent": "timeline",
  "enhancv-split-masthead": "timeline",
  "enhancv-monogram-header": "polished",
  "enhancv-pulse-sidebar": "double-column",
  "enhancv-swiss-rules": "single-column",
  "enhancv-double-rule-serif": "ivy-league",
  "enhancv-framed-serif-split": "elegant",
  "enhancv-google-tech-bar": "compact",
  "enhancv-google-college-stripe": "timeline",
  "enhancv-frame-box": "elegant",
  "enhancv-split-bicolor-name": "polished",
  "rirekisho": "single-column",
  "shokumukeirekisho": "single-column",
  "enhancv-editorial-quad": "elegant",
  classic: "single-column",
  ats: "single-column",
  academic: "ivy-league",
  international: "crest",
  freshgrad: "timeline",
  entry: "timeline",
  developer: "compact",
  management: "crest",
  healthcare: "double-column",
};

export function resolveEnhancvTemplateId(id, { strict = false } = {}) {
  if (RESUME_TEMPLATES.some((t) => t.id === id)) return id;
  if (id && Object.hasOwn(LEGACY_TEMPLATE_MAP, id)) return LEGACY_TEMPLATE_MAP[id];
  return strict ? null : RESUME_TEMPLATES[0].id;
}

export function getResumeTemplateMeta(id) {
  const resolved = resolveEnhancvTemplateId(id);
  return RESUME_TEMPLATES.find((t) => t.id === resolved) || RESUME_TEMPLATES[0];
}
