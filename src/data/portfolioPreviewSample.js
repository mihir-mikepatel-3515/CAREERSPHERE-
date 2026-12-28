/**
 * Neutral preview dataset for logged-out visitors and template previews.
 * Never saved into a real candidate's profile or published portfolio.
 */
export const NEUTRAL_PORTFOLIO_PREVIEW_PROFILE = {
  personalInfo: {
    fullName: "Your Name",
    email: "hello@example.com",
    location: "Your City, Country",
  },
  professionalHeadline: "Your Role",
  professionalSummary:
    "Concise overview of your craft, domain expertise, and the measurable outcomes you deliver across projects.",
  workExperience: [
    {
      id: "preview-exp-1",
      jobTitle: "Senior Specialist",
      company: "Studio & Co.",
      startDate: "2022",
      isCurrent: true,
      responsibilities:
        "Led cross-functional product initiatives, shaped design systems, and improved core user workflows.",
    },
    {
      id: "preview-exp-2",
      jobTitle: "Product Contributor",
      company: "Northwind Lab",
      startDate: "2020",
      endDate: "2022",
      responsibilities:
        "Delivered end-to-end web experiences and collaborated closely with engineering and research teams.",
    },
  ],
  education: [
    {
      id: "preview-edu-1",
      degree: "B.Des / B.S. in Design & Technology",
      institution: "University Institute",
      endDate: "2020",
    },
  ],
  projects: [
    {
      id: "preview-proj-1",
      projectName: "Featured Project",
      role: "Lead Creator",
      technologies: "Strategy, Design Systems, Web",
      description:
        "A flagship case study highlighting problem framing, structured execution, and measurable results.",
    },
    {
      id: "preview-proj-2",
      projectName: "Editorial Platform",
      role: "Architect",
      technologies: "Next.js, Typography, UX",
      description:
        "Responsive publishing workflow built for clarity, fast reading speed, and accessible navigation.",
    },
    {
      id: "preview-proj-3",
      projectName: "Interactive Showcase",
      role: "Developer",
      technologies: "TypeScript, Motion, UI",
      description:
        "Modular visual index and interactive component library designed for multi-device consistency.",
    },
  ],
  technicalSkills: [
    { skillName: "Design Systems" },
    { skillName: "Product Strategy" },
    { skillName: "Frontend Architecture" },
    { skillName: "User Research" },
    { skillName: "Typography" },
    { skillName: "Prototyping" },
  ],
  certifications: [
    {
      id: "preview-cert-1",
      certificateName: "Professional Certification",
      issuingOrganization: "Accredited Institute",
      issueDate: "2023",
    },
  ],
};
