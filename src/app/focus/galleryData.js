import { RESUME_TEMPLATES } from "@/data/resumeTemplates";

export const designs = RESUME_TEMPLATES.map((t) => ({
  ...t,
  type: t.type || "resume",
}));

export const sample = {
  personalInfo: {
    fullName: "Your Name",
    email: "yourname@example.org",
    location: "Ahmedabad, India",
  },
  professionalHeadline: "Product Designer",
  professionalSummary:
    "I design digital tools that make public services easier to use.",
  workExperience: [
    {
      jobTitle: "Product Designer",
      company: "Design Studio",
      startDate: "2022",
      isCurrent: true,
      responsibilities:
        "Led user research and prototyping for an accessible transit app.\nCreated a shared component library.",
    },
  ],
  education: [
    { degree: "BA Design", institution: "School of Design", endDate: "2021" },
  ],
  technicalSkills: ["Research", "Illustration", "Figma", "Prototyping"],
  projects: [
    {
      projectName: "City map",
      description: "Accessible wayfinding for local commuters.",
    },
  ],
};

export function url(d) {
  return (
    "/candidate/" +
    d.type +
    "?template=" +
    d.id +
    (d.accent ? "&accent=" + encodeURIComponent(d.accent) : "")
  );
}
