/**
 * Centralized CareerSphere Online Portfolio Template Registry
 * Exactly 12 distinct, editorial-grade portfolio templates.
 */

export const PORTFOLIO_TEMPLATES = [
  {
    id: "editorial",
    name: "Editorial",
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
    name: "Developer",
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
    name: "Minimal",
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
    name: "Executive",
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
    name: "Bento",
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
    name: "Dark Studio",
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
    id: "creative-studio",
    name: "Creative Studio",
    category: "Creative",
    architecture: "creative-studio",
    layoutStyle: "creative-studio",
    defaultTheme: "light",
    defaultAccent: "#4f46e5",
    fontFamily: "sans",
    badge: "Brand & Storytelling",
    bestFor: "Agencies, Freelancers, Brand Designers, Marketing Professionals",
    description:
      "Expressive visual storytelling with oversized display typography, filterable project tags, and bold contact CTA.",
    supportedSections: ["about", "projects", "skills", "experience", "testimonials", "contact"],
  },
  {
    id: "product-designer",
    name: "Product Designer",
    category: "Professional",
    architecture: "product-designer",
    layoutStyle: "product-designer",
    defaultTheme: "light",
    defaultAccent: "#0f766e",
    fontFamily: "sans",
    badge: "UX Case Studies",
    bestFor: "Product Designers, UX Designers, Product Managers",
    description:
      "UX case-study presentation highlighting project objectives, responsibilities, technologies, and measurable outcomes.",
    supportedSections: ["about", "projects", "experience", "skills", "education", "contact"],
  },
  {
    id: "swiss-grid",
    name: "Swiss Grid",
    category: "Minimal",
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
    id: "personal-brand",
    name: "Personal Brand",
    category: "Editorial",
    architecture: "personal-brand",
    layoutStyle: "personal-brand",
    defaultTheme: "light",
    defaultAccent: "#2563eb",
    fontFamily: "sans",
    badge: "Interactive Showcase",
    bestFor: "Digital Creatives, Consultants, Independent Makers",
    description:
      "Strong hero introduction, interactive featured-project carousel with keyboard/swipe controls, and contact CTA.",
    supportedSections: ["about", "projects", "skills", "experience", "education", "contact"],
  },
  {
    id: "timeline",
    name: "Timeline",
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
  {
    id: "academic",
    name: "Academic",
    category: "Editorial",
    architecture: "academic",
    layoutStyle: "academic",
    defaultTheme: "light",
    defaultAccent: "#1e3a8a",
    fontFamily: "serif",
    badge: "Research & Academia",
    bestFor: "Researchers, Professors, Lecturers, Scientists, PhD Candidates",
    description:
      "Scholarly personal website featuring biography, research interests, education, publications, teaching, and awards.",
    supportedSections: ["about", "education", "experience", "projects", "certifications", "contact"],
  },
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
  // Previous 12 IDs -> new 12 IDs
  "editorial-author": "editorial",
  "dark-mono": "developer",
  "bento-grid": "bento",
  "photo-led-index": "dark-studio",
  "brand-studio": "creative-studio",
  "visual-carousel": "personal-brand",
  "studio-timeline": "timeline",
  "executive-profile": "executive",
  "digital-resume": "minimal",
  "case-study-pro": "product-designer",
  "academic-scholar": "academic",
  // Legacy Wix-inspired IDs
  "wix-web-dev": "developer",
  "wix-ux-product": "product-designer",
  "wix-ai-engineer": "developer",
  "wix-saas-architect": "timeline",
  "wix-graphic-brand": "creative-studio",
  "wix-brand-identity": "swiss-grid",
  "wix-packaging-print": "swiss-grid",
  "wix-photography": "dark-studio",
  "wix-editorial-photo": "dark-studio",
  "wix-motion-animation": "personal-brand",
  "wix-film-director": "dark-studio",
  "wix-architecture": "timeline",
  "wix-fashion-modeling": "dark-studio",
  "wix-art-illustration": "creative-studio",
  "wix-copywriter-editorial": "editorial",
  "wix-marketing-director": "creative-studio",
  "wix-executive-resume": "executive",
  "wix-management-consultant": "executive",
  "wix-freelancer-agency": "creative-studio",
  "wix-minimalist-bio": "minimal",
  // Legacy folio-* & r2p-* IDs
  "folio-bento": "bento",
  "folio-aurora": "creative-studio",
  "folio-arcade": "developer",
  "r2p-creative-playful": "personal-brand",
  "r2p-classic-pro": "executive",
  "r2p-fresh-minimal": "minimal",
  "r2p-dark-elegance": "developer",
  // Generic legacy keys
  software: "developer",
  data: "developer",
  creative: "creative-studio",
  designer: "product-designer",
  photography: "dark-studio",
  bold: "creative-studio",
  premium: "executive",
  modern: "bento",
  elegant: "editorial",
  student: "minimal",
  consultant: "executive",
  freelancer: "creative-studio",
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
