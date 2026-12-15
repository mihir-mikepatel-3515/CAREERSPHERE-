export const RESUME_TEMPLATES = [
  { id: "classic", name: "Professional Classic", category: "Corporate", description: "Traditional professional layout", twoColumn: false, atsFriendly: true },
  { id: "minimal", name: "Modern Minimal", category: "Modern", description: "Clean typography and spacing", twoColumn: false, atsFriendly: true },
  { id: "executive", name: "Executive", category: "Leadership", description: "Designed for senior professionals", twoColumn: true, atsFriendly: true },
  { id: "creative", name: "Creative", category: "Creative", description: "Distinctive visual presentation", twoColumn: true, atsFriendly: false },
  { id: "technical", name: "Technical", category: "Technology", description: "Skills and technical experience", twoColumn: false, atsFriendly: true },
  { id: "ats", name: "ATS Friendly", category: "ATS", description: "Simple, readable structure", twoColumn: false, atsFriendly: true },
  { id: "contemporary", name: "Contemporary", category: "Modern", description: "Modern business styling", twoColumn: false, atsFriendly: true },
  { id: "academic", name: "Academic", category: "Academic", description: "Education and research focused", twoColumn: false, atsFriendly: true },
  { id: "international", name: "International", category: "Global", description: "International career profile", twoColumn: false, atsFriendly: true },
  { id: "canadian", name: "Canadian Standard", category: "Regional", description: "Canadian-style resume layout", twoColumn: false, atsFriendly: true },
  { id: "european", name: "European", category: "Regional", description: "European professional styling", twoColumn: false, atsFriendly: true },
  { id: "compact", name: "Compact", category: "Compact", description: "Space-efficient layout", twoColumn: false, atsFriendly: true },
  { id: "twocolumn", name: "Two Column", category: "Modern", description: "Balanced two-column design", twoColumn: true, atsFriendly: true },
  { id: "elegant", name: "Elegant", category: "Premium", description: "Refined serif typography", twoColumn: false, atsFriendly: true },
  { id: "bold", name: "Bold", category: "Modern", description: "Strong visual hierarchy", twoColumn: false, atsFriendly: false },
  { id: "entry", name: "Entry Level", category: "Career Starter", description: "For early-career professionals", twoColumn: false, atsFriendly: true },
  { id: "experienced", name: "Experienced", category: "Professional", description: "Highlights career progression", twoColumn: false, atsFriendly: true },
  { id: "project", name: "Project Focused", category: "Technology", description: "Project and achievement focused", twoColumn: false, atsFriendly: true },
  { id: "skills", name: "Skills Focused", category: "Professional", description: "Skills-first presentation", twoColumn: true, atsFriendly: true },
  { id: "premium", name: "Premium", category: "Premium", description: "Polished premium layout", twoColumn: false, atsFriendly: true },
  { id: "hospitality", name: "Hospitality Professional", category: "Professional", description: "Service leadership with a refined editorial layout", twoColumn: true, atsFriendly: false },
  { id: "data", name: "Data & Analytics", category: "Technology", description: "Structured metrics and analytical strengths", twoColumn: true, atsFriendly: true },
  { id: "engineering", name: "Engineering Grid", category: "Professional", description: "Technical detail in a precise modular grid", twoColumn: true, atsFriendly: true },
  { id: "sales", name: "Sales Impact", category: "Modern", description: "Achievement-led layout with bold impact hierarchy", twoColumn: true, atsFriendly: false },
  { id: "healthcare", name: "Healthcare Professional", category: "Professional", description: "Calm, readable clinical and care-focused design", twoColumn: true, atsFriendly: true },
];

export const RESUME_TEMPLATE_FILTERS = [
  "All",
  "ATS",
  "Corporate",
  "Modern",
  "Technology",
  "Professional",
  "Premium",
  "Regional",
  "Leadership",
  "Creative",
  "Academic",
  "Global",
  "Compact",
  "Career Starter",
];

export const TWO_COLUMN_TEMPLATE_IDS = RESUME_TEMPLATES
  .filter((template) => template.twoColumn)
  .map((template) => template.id);
