/**
 * Centralized CareerSphere Online Portfolio Template Registry
 * Exactly 12 distinct, editorial-grade portfolio templates.
 */

export const PORTFOLIO_TEMPLATES = [
  {
    id: "editorial",
    name: "Editorial Magazine",
    category: "Editorial",
    architecture: "editorial",
    layoutStyle: "editorial",
    defaultTheme: "light",
    defaultAccent: "#9a3412",
    fontFamily: "serif",
    badge: "Magazine & Writing",
    bestFor: "Writers, Researchers, Strategists, Journalists, Academics",
    description:
      "Premium magazine-inspired serif typography on warm #FAF9F6 cream paper with large project & publication stories.",
    supportedSections: ["about", "projects", "experience", "education", "certifications", "testimonials", "contact"],
  },
  {
    id: "developer",
    name: "GitHub Developer",
    category: "Developer",
    architecture: "developer",
    layoutStyle: "developer",
    defaultTheme: "dark",
    defaultAccent: "#22d3ee",
    fontFamily: "mono",
    badge: "Engineering & GitHub",
    bestFor: "Software Engineers, Full Stack Developers, Cybersecurity Professionals",
    description:
      "Technical dark #0B0F19 portfolio with monospace accents, stack badges, GitHub links, and engineering timeline.",
    supportedSections: ["about", "projects", "experience", "skills", "certifications", "education", "contact"],
  },
  {
    id: "minimal",
    name: "Developer Minimal",
    category: "Minimal",
    architecture: "minimal",
    layoutStyle: "minimal",
    defaultTheme: "light",
    defaultAccent: "#18181b",
    fontFamily: "sans",
    badge: "Monochrome & Clean",
    bestFor: "Consultants, Designers, General Professionals",
    description:
      "Clean monochrome layout with generous whitespace, subtle hairlines, and crisp readable hierarchy.",
    supportedSections: ["about", "projects", "experience", "education", "skills", "contact"],
  },
  {
    id: "executive",
    name: "Corporate Executive",
    category: "Professional",
    architecture: "executive",
    layoutStyle: "executive",
    defaultTheme: "light",
    defaultAccent: "#1e3a5f",
    fontFamily: "serif",
    badge: "Leadership & Advisory",
    bestFor: "CEOs, Directors, Senior Managers, Business Leaders",
    description:
      "Sophisticated navy, ivory, and charcoal personal-brand website with split hero, career milestones, and impact.",
    supportedSections: ["about", "experience", "projects", "education", "certifications", "testimonials", "contact"],
  },
  {
    id: "bento",
    name: "Modern Bento Grid",
    category: "Developer",
    architecture: "bento",
    layoutStyle: "bento",
    defaultTheme: "light",
    defaultAccent: "#2563eb",
    fontFamily: "sans",
    badge: "Modular Bento Grid",
    bestFor: "Developers, Product Designers, Modern Tech Professionals",
    description:
      "Asymmetric modular Bento-box portfolio with profile intro, skills matrix, featured projects, and social links.",
    supportedSections: ["about", "projects", "skills", "experience", "education", "certifications", "contact"],
  },
  {
    id: "dark-studio",
    name: "Dark Premium",
    category: "Creative",
    architecture: "dark-studio",
    layoutStyle: "dark-studio",
    defaultTheme: "dark",
    defaultAccent: "#f5f5f5",
    fontFamily: "sans",
    badge: "Visual Gallery",
    bestFor: "Photographers, Visual Artists, Creative Directors",
    description:
      "High-contrast #111111 dark gallery with sticky split-screen navigation, bold headings, and typographic covers.",
    supportedSections: ["about", "projects", "experience", "skills", "education", "contact"],
  },
  {
    id: "swiss-grid",
    name: "Neo-Brutalist",
    category: "Creative",
    architecture: "swiss-grid",
    layoutStyle: "swiss-grid",
    defaultTheme: "light",
    defaultAccent: "#dc2626",
    fontFamily: "sans",
    badge: "Swiss Editorial",
    bestFor: "Art Directors, Graphic Designers, Design Consultants",
    description:
      "Structured Swiss editorial grid with precision typography, numbered project index (01, 02, 03), and red accents.",
    supportedSections: ["about", "projects", "experience", "education", "skills", "certifications", "contact"],
  },
  {
    id: "timeline",
    name: "Interactive Timeline",
    category: "Professional",
    architecture: "timeline",
    layoutStyle: "timeline",
    defaultTheme: "light",
    defaultAccent: "#b45309",
    fontFamily: "sans",
    badge: "Career Journey",
    bestFor: "Architects, Product Leads, Senior Consultants",
    description:
      "Career journey and experience-focused storytelling with structured vertical timeline and numbered case studies.",
    supportedSections: ["about", "experience", "projects", "education", "skills", "certifications", "contact"],
  },
  ...[
    ["creative-studio","Creative Agency","Creative","light","#c34218","sans","Asymmetric project grid"],
    ["glass","Glassmorphism","Creative","dark","#a4f3df","sans","Layered glass panels"],
    ["terminal","Terminal Developer","Developer","dark","#96ec93","mono","Keyboard accessible command navigation"],
    ["showcase","Designer Showcase","Creative","light","#82462e","serif","Visual portfolio and case studies"],
  ].map(([id,name,category,defaultTheme,defaultAccent,fontFamily,description])=>({
    id,name,category,defaultTheme,defaultAccent,fontFamily,description,badge:category,bestFor:description,
    architecture:id,layoutStyle:id,supportedSections:["about","projects","experience","education","skills","certifications","testimonials","contact"]
  })),
];

export const PORTFOLIO_TEMPLATE_IDS = PORTFOLIO_TEMPLATES.map((t) => t.id);

export const PORTFOLIO_TEMPLATE_FILTERS = [
  "All",
  "Professional",
  "Developer",
  "Minimal",
  "Creative",
  "Editorial",
];

export const PORTFOLIO_ACCENT_PRESETS = [
  { id: "cobalt", label: "Cobalt Blue", value: "#2563eb" },
  { id: "crimson", label: "Swiss Red", value: "#dc2626" },
  { id: "indigo", label: "Studio Indigo", value: "#4f46e5" },
  { id: "cyan", label: "Cyber Cyan", value: "#0891b2" },
  { id: "amber", label: "Warm Ochre", value: "#b45309" },
  { id: "slate", label: "Charcoal Ink", value: "#0f172a" },
];

export const PORTFOLIO_VISUAL_MODES = [
  {
    id: "default",
    label: "Template Default",
    themeMode: "default",
    accentColor: "",
  },
  {
    id: "swiss-minimal",
    label: "Editorial Light",
    themeMode: "light",
    accentColor: "#dc2626",
  },
  {
    id: "studio-bento",
    label: "Modern Studio",
    themeMode: "light",
    accentColor: "#2563eb",
  },
  {
    id: "obsidian-glass",
    label: "Dark Technical",
    themeMode: "dark",
    accentColor: "#22d3ee",
  },
];

const LEGACY_PORTFOLIO_MAP = {
  // Removed 4 -> mapped cleanly to the 8 core templates
  "creative-studio": "bento",
  "product-designer": "swiss-grid",
  "personal-brand": "editorial",
  "academic": "executive",
  // Previous IDs -> 8 core IDs
  "editorial-author": "editorial",
  "dark-mono": "developer",
  "bento-grid": "bento",
  "photo-led-index": "dark-studio",
  "brand-studio": "bento",
  "visual-carousel": "editorial",
  "studio-timeline": "timeline",
  "executive-profile": "executive",
  "digital-resume": "minimal",
  "case-study-pro": "swiss-grid",
  "academic-scholar": "executive",
  // Legacy Wix-inspired IDs
  "wix-web-dev": "developer",
  "wix-ux-product": "swiss-grid",
  "wix-ai-engineer": "developer",
  "wix-saas-architect": "timeline",
  "wix-graphic-brand": "bento",
  "wix-brand-identity": "swiss-grid",
  "wix-packaging-print": "swiss-grid",
  "wix-photography": "dark-studio",
  "wix-editorial-photo": "dark-studio",
  "wix-motion-animation": "editorial",
  "wix-film-director": "dark-studio",
  "wix-architecture": "timeline",
  "wix-fashion-modeling": "dark-studio",
  "wix-art-illustration": "bento",
  "wix-copywriter-editorial": "editorial",
  "wix-marketing-director": "bento",
  "wix-executive-resume": "executive",
  "wix-management-consultant": "executive",
  "wix-freelancer-agency": "bento",
  "wix-minimalist-bio": "minimal",
  // Legacy folio-* & r2p-* IDs
  "folio-bento": "bento",
  "folio-aurora": "bento",
  "folio-arcade": "developer",
  "r2p-creative-playful": "editorial",
  "r2p-classic-pro": "executive",
  "r2p-fresh-minimal": "minimal",
  "r2p-dark-elegance": "developer",
  // Generic legacy keys
  software: "developer",
  data: "developer",
  creative: "bento",
  designer: "swiss-grid",
  photography: "dark-studio",
  bold: "bento",
  premium: "executive",
  modern: "bento",
  elegant: "editorial",
  student: "minimal",
  consultant: "executive",
  freelancer: "bento",
  compact: "bento",
};

export function resolvePortfolioTemplateId(id) {
  if (PORTFOLIO_TEMPLATES.some((t) => t.id === id)) return id;
  if (id && LEGACY_PORTFOLIO_MAP[id]) return LEGACY_PORTFOLIO_MAP[id];
  return PORTFOLIO_TEMPLATES[0].id;
}

export function getPortfolioTemplateMeta(id) {
  const resolved = resolvePortfolioTemplateId(id);
  return PORTFOLIO_TEMPLATES.find((t) => t.id === resolved) || PORTFOLIO_TEMPLATES[0];
}
