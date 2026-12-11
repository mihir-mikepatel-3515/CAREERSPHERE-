import ModernTemplate from "./ModernTemplate";
import MinimalTemplate from "./MinimalTemplate";
import CorporateTemplate from "./CorporateTemplate";

export const resumeTemplateComponents = {
  modern: ModernTemplate,
  minimal: MinimalTemplate,
  corporate: CorporateTemplate,
};

export const resumeTemplateOptions = [
  { id: "modern", name: "Modern", description: "A clean layout with a strong visual hierarchy." },
  { id: "minimal", name: "Minimal", description: "A simple, spacious layout focused on content." },
  { id: "corporate", name: "Corporate", description: "A traditional format for formal applications." },
];

export { ModernTemplate, MinimalTemplate, CorporateTemplate };
