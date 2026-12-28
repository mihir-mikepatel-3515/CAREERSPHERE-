/**
 * Wix-Inspired Multi-Category Portfolio Website Templates
 * 28 Templates across 10 Categories & 8 Distinct Architectural Layouts
 */

export const PORTFOLIO_TEMPLATES = [
  // 1. Web & Software
  {
    id: "wix-web-dev",
    name: "Developer Terminal Bento",
    category: "Web & Software",
    architecture: "split-sidebar",
    layoutStyle: "terminal-bento",
    defaultTheme: "dark",
    defaultAccent: "#2563eb",
    badge: "Developer / Web",
    description:
      "Persistent left developer rail with $ whoami terminal prompt, interactive project cards, and stack matrix.",
  },
  {
    id: "wix-ux-product",
    name: "UX & Product Design",
    category: "Web & Software",
    architecture: "bento-dashboard",
    layoutStyle: "ux-split",
    defaultTheme: "light",
    defaultAccent: "#1d4ed8",
    badge: "UX / UI Case Studies",
    description:
      "Modular top bento mosaic pairing floating pill navigation with rounded product case-study cards.",
  },
  {
    id: "wix-ai-engineer",
    name: "AI & Data Science Lab",
    category: "Web & Software",
    architecture: "bento-dashboard",
    layoutStyle: "ai-obsidian",
    defaultTheme: "dark",
    defaultAccent: "#38bdf8",
    badge: "AI / ML Engineering",
    description:
      "Dark obsidian bento dashboard spotlighting model experiments, telemetry KPIs, and interactive stack tiles.",
  },
  {
    id: "wix-saas-architect",
    name: "Cloud & SaaS Architect",
    category: "Web & Software",
    architecture: "split-sidebar",
    layoutStyle: "architectural-split",
    defaultTheme: "dark",
    defaultAccent: "#0ea5e9",
    badge: "Systems & Cloud",
    description:
      "Pinned dark architecture rail paired with structured blueprint hairlines and engineering timeline.",
  },

  // 2. Graphic & Brand
  {
    id: "wix-graphic-brand",
    name: "Graphic Design Studio",
    category: "Graphic & Brand",
    architecture: "brutalist-poster",
    layoutStyle: "editorial-palette",
    defaultTheme: "light",
    defaultAccent: "#1d4ed8",
    badge: "Brand Identity",
    description:
      "Bold poster typography framed by editorial grid hairlines, color-palette strips, and lightbox cases.",
  },
  {
    id: "wix-brand-identity",
    name: "Brutalist Type & Identity",
    category: "Graphic & Brand",
    architecture: "brutalist-poster",
    layoutStyle: "brutalist-frame",
    defaultTheme: "light",
    defaultAccent: "#0f172a",
    badge: "Bold Brutalist",
    description:
      "High-contrast crisp structural lines, zero-radius blocks, and numbered Selected Work index table.",
  },
  {
    id: "wix-packaging-print",
    name: "Art Direction Atelier",
    category: "Graphic & Brand",
    architecture: "agency-showcase",
    layoutStyle: "atelier-ivory",
    defaultTheme: "light",
    defaultAccent: "#1e3a8a",
    badge: "Print & Packaging",
    description:
      "Warm ivory atelier studio showcasing service disciplines upfront and 1:1 visual packaging plates.",
  },

  // 3. Photography
  {
    id: "wix-photography",
    name: "Darkroom Visual Gallery",
    category: "Photography",
    architecture: "magazine-hero",
    layoutStyle: "masonry-gallery",
    defaultTheme: "dark",
    defaultAccent: "#0ea5e9",
    badge: "Photography Grid",
    description:
      "Centered gallery masthead flowing directly into a widescreen featured plate and dark 4:3 series mosaic.",
  },
  {
    id: "wix-editorial-photo",
    name: "Travel & Photojournalism",
    category: "Photography",
    architecture: "magazine-hero",
    layoutStyle: "photojournal-strip",
    defaultTheme: "light",
    defaultAccent: "#0284c7",
    badge: "Editorial Photo",
    description:
      "Centered exhibition typography above generous white-margin wide photojournalistic story plates.",
  },
  {
    id: "wix-commercial-studio",
    name: "Commercial & Portrait Lens",
    category: "Photography",
    architecture: "lookbook-split",
    layoutStyle: "lookbook-editorial",
    defaultTheme: "dark",
    defaultAccent: "#38bdf8",
    badge: "Studio Portrait",
    description:
      "50/50 split portrait cover entering a dark 3:4 studio lookbook series with instant booking access.",
  },

  // 4. Architecture & Interiors
  {
    id: "wix-architecture",
    name: "Architecture Spatial Grid",
    category: "Architecture",
    architecture: "brutalist-poster",
    layoutStyle: "architectural-split",
    defaultTheme: "light",
    defaultAccent: "#1e3a8a",
    badge: "Spatial Grid",
    description:
      "Technical Swiss drafting grid with structural borders, numbered project rows, and spatial elevation specs.",
  },
  {
    id: "wix-interior-design",
    name: "Interior & Spatial Curator",
    category: "Architecture",
    architecture: "agency-showcase",
    layoutStyle: "atelier-ivory",
    defaultTheme: "light",
    defaultAccent: "#0f172a",
    badge: "Interior Design",
    description:
      "Calm warm-stone agency layout putting design disciplines first alongside 1:1 material showcase plates.",
  },
  {
    id: "wix-3d-visualizer",
    name: "3D CAD & Industrial Design",
    category: "Architecture",
    architecture: "split-sidebar",
    layoutStyle: "ai-obsidian",
    defaultTheme: "dark",
    defaultAccent: "#2563eb",
    badge: "3D & Industrial",
    description:
      "Pinned dark engineering sidebar paired with high-contrast render cards and technical tool matrix.",
  },

  // 5. Art & Illustration
  {
    id: "wix-art-illustration",
    name: "Exhibition Fine Art Canvas",
    category: "Art & Illustration",
    architecture: "magazine-hero",
    layoutStyle: "exhibition-canvas",
    defaultTheme: "light",
    defaultAccent: "#2563eb",
    badge: "Fine Art Exhibition",
    description:
      "Centered serif exhibition header opening onto a curated gallery wall and full-width centerpiece canvas.",
  },
  {
    id: "wix-digital-illustrator",
    name: "Digital Illustration Showcase",
    category: "Art & Illustration",
    architecture: "bento-dashboard",
    layoutStyle: "ux-split",
    defaultTheme: "dark",
    defaultAccent: "#38bdf8",
    badge: "Character & Concept",
    description:
      "Dark bento studio canvas spotlighting artwork collections, tools matrix, and layered concept notes.",
  },
  {
    id: "wix-printmaker-ceramic",
    name: "Craft & Maker Portfolio",
    category: "Art & Illustration",
    architecture: "magazine-hero",
    layoutStyle: "atelier-ivory",
    defaultTheme: "light",
    defaultAccent: "#0284c7",
    badge: "Independent Maker",
    description:
      "Warm centered parchment gallery highlighting handcrafted square plates and direct studio commissions.",
  },

  // 6. Film, Motion & Audio
  {
    id: "wix-motion-animation",
    name: "Animation & Motion Reel",
    category: "Film & Motion",
    architecture: "cinema-stage",
    layoutStyle: "kinetic-reel",
    defaultTheme: "dark",
    defaultAccent: "#38bdf8",
    badge: "Motion & 3D Reel",
    description:
      "Widescreen dark theater stage led by a featured full-width 16:9 showreel and motion storyboard frames.",
  },
  {
    id: "wix-film-director",
    name: "Cinema & Video Director",
    category: "Film & Motion",
    architecture: "cinema-stage",
    layoutStyle: "kinetic-reel",
    defaultTheme: "dark",
    defaultAccent: "#2563eb",
    badge: "Film Production",
    description:
      "Letterbox cinema showcase presenting a main premiere screening block above widescreen director reels.",
  },
  {
    id: "wix-sound-music",
    name: "Sound & Music Producer",
    category: "Film & Motion",
    architecture: "cinema-stage",
    layoutStyle: "audio-square",
    defaultTheme: "dark",
    defaultAccent: "#0ea5e9",
    badge: "Audio & Mastering",
    description:
      "Midnight sound stage with square 1:1 release sleeve grid, credits breakdown, and studio booking form.",
  },

  // 7. Fashion & Lifestyle
  {
    id: "wix-fashion-modeling",
    name: "Fashion Editorial Lookbook",
    category: "Fashion",
    architecture: "lookbook-split",
    layoutStyle: "lookbook-editorial",
    defaultTheme: "light",
    defaultAccent: "#0f172a",
    badge: "Editorial Lookbook",
    description:
      "50/50 split portrait cover above tall 3:4 editorial lookbook cards and magazine serif typography.",
  },
  {
    id: "wix-stylist-beauty",
    name: "Stylist & Creative Wardrobe",
    category: "Fashion",
    architecture: "lookbook-split",
    layoutStyle: "editorial-palette",
    defaultTheme: "light",
    defaultAccent: "#1d4ed8",
    badge: "Styling & Runway",
    description:
      "Split-cover seasonal showcase pairing portrait editorial bio with color palette strips and 3:4 plates.",
  },

  // 8. Marketing & Content
  {
    id: "wix-marketing-director",
    name: "Marketing & Growth KPIs",
    category: "Marketing & Content",
    architecture: "timeline-executive",
    layoutStyle: "campaign-kpi",
    defaultTheme: "light",
    defaultAccent: "#1d4ed8",
    badge: "Campaigns & ROI",
    description:
      "Measurable KPI outcomes banner & leadership timeline first, followed by growth campaign case studies.",
  },
  {
    id: "wix-copywriter-editorial",
    name: "Writer & Editorial Bylines",
    category: "Marketing & Content",
    architecture: "timeline-executive",
    layoutStyle: "editorial-longform",
    defaultTheme: "light",
    defaultAccent: "#1e3a8a",
    badge: "Writing & Journalism",
    description:
      "Classic broadsheet editorial hierarchy leading with career bylines, published impact, and reading clips.",
  },
  {
    id: "wix-social-creator",
    name: "Creator & Media Kit",
    category: "Marketing & Content",
    architecture: "bento-dashboard",
    layoutStyle: "ux-split",
    defaultTheme: "light",
    defaultAccent: "#2563eb",
    badge: "Brand Partnerships",
    description:
      "Interactive media-kit bento mosaic placing audience reach metrics, skills, and brand collaborations upfront.",
  },

  // 9. Executive & Consulting
  {
    id: "wix-executive-resume",
    name: "Executive Personal Brand",
    category: "Executive & Consulting",
    architecture: "timeline-executive",
    layoutStyle: "executive-timeline",
    defaultTheme: "light",
    defaultAccent: "#1e3a8a",
    badge: "Leadership Flagship",
    description:
      "Navy executive spotlight banner leading with measurable board results, career timeline, and Resume link.",
  },
  {
    id: "wix-management-consultant",
    name: "Strategy & Advisory Partner",
    category: "Executive & Consulting",
    architecture: "brutalist-poster",
    layoutStyle: "brutalist-frame",
    defaultTheme: "light",
    defaultAccent: "#1e3a8a",
    badge: "Consulting Practice",
    description:
      "Structured Swiss advisory grid organizing strategic engagements into crisp ruled specification rows.",
  },

  // 10. Freelancer & Minimal
  {
    id: "wix-freelancer-agency",
    name: "Freelancer & Studio Hub",
    category: "Freelancer & Minimal",
    architecture: "agency-showcase",
    layoutStyle: "agency-studio",
    defaultTheme: "light",
    defaultAccent: "#2563eb",
    badge: "Agency & Services",
    description:
      "Conversion-oriented studio showcasing service capabilities upfront, testimonials, and client inquiry CTA.",
  },
  {
    id: "wix-minimalist-bio",
    name: "Minimalist Bento Bio",
    category: "Freelancer & Minimal",
    architecture: "bento-dashboard",
    layoutStyle: "bento-minimal",
    defaultTheme: "light",
    defaultAccent: "#0284c7",
    badge: "Clean Single-Page",
    description:
      "Clean distraction-free single-screen bento layout centered on bio, selected projects, and direct contact.",
  },
  {
    id:"folio-bento",name:"Bento Index",category:"Personal Branding",architecture:"folio-bento",layoutStyle:"folio-index",defaultTheme:"light",defaultAccent:"#2850a4",badge:"Index",description:"A compact index of work, skills and education in a modular grid."
  },
  {
    id:"folio-aurora",name:"Aurora",category:"Personal Branding",architecture:"folio-aurora",layoutStyle:"folio-glow",defaultTheme:"light",defaultAccent:"#6242c8",badge:"Editorial",description:"A broad editorial introduction and a sequence of project stories."
  },
  {
    id:"folio-arcade",name:"Terminal Arcade",category:"Personal Branding",architecture:"folio-arcade",layoutStyle:"folio-terminal",defaultTheme:"dark",defaultAccent:"#5ce7b0",badge:"Developer",description:"Monospace project log with a persistent command index."
  },
  {
    id: "r2p-creative-playful",
    name: "Creative & Playful",
    category: "Personal Branding",
    architecture: "bento-dashboard",
    layoutStyle: "ux-split",
    defaultTheme: "light",
    defaultAccent: "#2563eb",
    badge: "Interactive Showcase",
    description:
      "Expressive bento cards, pill navigation, and vibrant project highlights for creators and builders.",
  },
  {
    id: "r2p-classic-pro",
    name: "Classic Professional",
    category: "Personal Branding",
    architecture: "executive-timeline",
    layoutStyle: "executive-navy",
    defaultTheme: "light",
    defaultAccent: "#1e3a8a",
    badge: "Corporate & Senior",
    description:
      "Structured header, crisp timeline, and clear credentials for experienced professionals.",
  },
  {
    id: "r2p-fresh-minimal",
    name: "Fresh Minimal",
    category: "Personal Branding",
    architecture: "minimal-canvas",
    layoutStyle: "editorial-minimal",
    defaultTheme: "light",
    defaultAccent: "#0284c7",
    badge: "Students & Freshers",
    description:
      "Airy whitespace, clean typography, and focused project cards ideal for graduates and freshers.",
  },
  {
    id: "r2p-dark-elegance",
    name: "Dark Elegance",
    category: "Personal Branding",
    architecture: "split-sidebar",
    layoutStyle: "terminal-bento",
    defaultTheme: "dark",
    defaultAccent: "#38bdf8",
    badge: "Dark Mode Studio",
    description:
      "High-contrast dark surface with luminous accent highlights and persistent navigation rail.",
  },
];

export const PORTFOLIO_TEMPLATE_FILTERS = [
  "All",
  ...Array.from(new Set(PORTFOLIO_TEMPLATES.map((t) => t.category))),
];

export const PORTFOLIO_ACCENT_PRESETS = [
  { id: "cobalt", label: "Cobalt Blue", value: "#2563eb" },
  { id: "navy", label: "Royal Navy", value: "#1e3a8a" },
  { id: "sky", label: "Sky Cyan", value: "#0284c7" },
  { id: "indigo", label: "Deep Indigo", value: "#1d4ed8" },
  { id: "slate", label: "Graphite Slate", value: "#0f172a" },
];

export const PORTFOLIO_VISUAL_MODES = [
  {
    id: "obsidian-glass",
    label: "Dark Obsidian Glass",
    themeMode: "dark",
    accentColor: "#38bdf8",
  },
  {
    id: "swiss-minimal",
    label: "Editorial Swiss Minimal",
    themeMode: "light",
    accentColor: "#1e3a8a",
  },
  {
    id: "studio-bento",
    label: "Creative Studio Bento",
    themeMode: "light",
    accentColor: "#2563eb",
  },
  {
    id: "executive-spotlight",
    label: "Executive Spotlight",
    themeMode: "light",
    accentColor: "#1d4ed8",
  },
];

const LEGACY_PORTFOLIO_MAP = {
  developer: "wix-web-dev",
  software: "wix-web-dev",
  data: "wix-ai-engineer",
  creative: "wix-graphic-brand",
  designer: "wix-ux-product",
  photography: "wix-photography",
  bold: "wix-motion-animation",
  premium: "wix-film-director",
  modern: "wix-architecture",
  elegant: "wix-fashion-modeling",
  student: "wix-art-illustration",
  academic: "wix-copywriter-editorial",
  marketing: "wix-marketing-director",
  executive: "wix-executive-resume",
  professional: "wix-executive-resume",
  timeline: "wix-executive-resume",
  consultant: "wix-management-consultant",
  freelancer: "wix-freelancer-agency",
  minimal: "wix-minimalist-bio",
  compact: "wix-minimalist-bio",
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
