
export const MASTER_PROFILE_STEPS = [
  // =========================================
  // STAGE 1 — BASIC PROFILE
  // =========================================

  {
    id: "personal-information",
    title: "Personal Information",
    description: "Your basic personal and contact information",
    category: "Basic Profile",
    section: "personalInfo",
    component: "PersonalInformationForm",
    implemented: true,
    optional: false,
  },
  {
    id: "professional-headline",
    title: "Professional Headline",
    description: "Your professional identity in one clear line",
    category: "Basic Profile",
    section: "professionalHeadline",
    component: "ProfessionalHeadlineForm",
    implemented: true,
    optional: false,
  },
  {
    id: "professional-summary",
    title: "Professional Summary",
    description: "Your professional background, strengths and goals",
    category: "Basic Profile",
    section: "professionalSummary",
    component: "ProfessionalSummaryStep",
    implemented: true,
    optional: false,
  },

  // =========================================
  // STAGE 2 — CAREER HISTORY
  // =========================================

  {
    id: "work-experience",
    title: "Work Experience",
    description: "Your previous and current employment",
    category: "Career History",
    section: "workExperience",
    component: "WorkExperienceForm",
    implemented: true,
    optional: false,
  },
  {
    id: "education",
    title: "Education",
    description: "Your degrees, qualifications and academic history",
    category: "Career History",
    section: "education",
    component: "EducationForm",
    implemented: true,
    optional: false,
  },
  {
    id: "internships-training",
    title: "Internships and Training",
    description: "Your internships, professional training and courses",
    category: "Career History",
    section: "internshipsTraining",
    component: "InternshipsTrainingForm",
    implemented: true,
    optional: true,
  },
  {
    id: "career-gaps-transitions",
    title: "Career Gaps & Career Transitions",
    description: "Explain career breaks and professional transitions",
    category: "Career History",
    section: "careerGapsTransitions",
    component: "CareerGapsTransitionsForm",
    implemented: true,
    optional: true,
  },

  // =========================================
  // STAGE 3 — SKILLS & EXPERTISE
  // =========================================

  {
    id: "technical-skills",
    title: "Technical Skills",
    description: "Add your technical skills, tools and technologies",
    category: "Skills & Expertise",
    section: "technicalSkills",
    component: "TechnicalSkillsForm",
    implemented: true,
    optional: false,
  },
  {
    id: "soft-skills",
    title: "Soft Skills",
    description: "Your communication, teamwork and interpersonal skills",
    category: "Skills & Expertise",
    section: "softSkills",
    component: "SoftSkillsForm",
    implemented: true,
    optional: true,
  },
  {
    id: "industry-experience",
    title: "Industry-Specific Experience",
    description:
      "Add your industry experience, specialist skills, tools, responsibilities and achievements.",
    category: "Skills & Expertise",
    section: "industryExperience",
    component: "IndustryExperienceForm",
    implemented: true,
    optional: true,
  },
  {
    id: "management-leadership",
    title: "Management & Leadership",
    description:
      "Describe your leadership roles, team management, mentoring, decision-making and measurable outcomes.",
    category: "Skills & Expertise",
    section: "managementLeadership",
    component: "ManagementLeadershipForm",
    implemented: true,
    optional: true,
  },

  // =========================================
  // STAGE 4 — CAREER EVIDENCE
  // =========================================

  {
    id: "projects",
    title: "Projects",
    description: "Your professional, academic and personal projects",
    category: "Career Evidence",
    section: "projects",
    component: "ProjectsForm",
    implemented: true,
    optional: true,
  },
  {
    id: "certifications",
    title: "Certifications and Licenses",
    description: "Your professional certifications and licenses",
    category: "Career Evidence",
    section: "certifications",
    component: "CertificationsForm",
    implemented: true,
    optional: true,
  },
  {
    id: "achievements",
    title: "Achievements and Awards",
    description: "Your recognitions, awards and accomplishments",
    category: "Career Evidence",
    section: "achievements",
    component: "AchievementsForm",
    implemented: true,
    optional: true,
  },
  {
    id: "measurable-achievements",
    title: "Measurable Professional Achievements",
    description: "Your measurable results and professional impact",
    category: "Career Evidence",
    section: "measurableAchievements",
    component: "MeasurableAchievementsForm",
    implemented: true,
    optional: true,
  },
  {
    id: "publications-research",
    title: "Publications and Research",
    description: "Your publications, research and academic contributions",
    category: "Career Evidence",
    section: "publicationsResearch",
    component: "PublicationsResearchForm",
    implemented: true,
    optional: true,
  },
  {
    id: "volunteer-experience",
    title: "Volunteer Experience",
    description: "Your volunteering and community contributions",
    category: "Career Evidence",
    section: "volunteerExperience",
    component: "VolunteerExperienceForm",
    implemented: true,
    optional: true,
  },

  // =========================================
  // STAGE 5 — PROFESSIONAL IDENTITY
  // =========================================

  {
    id: "languages",
    title: "Languages",
    description: "Languages you speak, read or write",
    category: "Professional Identity",
    section: "languages",
    component: "LanguagesForm",
    implemented: true,
    optional: true,
  },
  {
    id: "professional-memberships",
    title: "Professional Memberships",
    description: "Your professional associations and memberships",
    category: "Professional Identity",
    section: "professionalMemberships",
    component: "ProfessionalMembershipsForm",
    implemented: true,
    optional: true,
  },
  {
    id: "career-preferences",
    title: "Career Preferences",
    description: "Your target roles, locations and work preferences",
    category: "Professional Identity",
    section: "careerPreferences",
    component: "CareerPreferencesForm",
    implemented: true,
    optional: true,
  },
  {
    id: "portfolio-links",
    title: "Portfolio and Online Presence",
    description: "Your website, portfolio and professional links",
    category: "Professional Identity",
    section: "portfolioLinks",
    component: "PortfolioLinksForm",
    implemented: true,
    optional: true,
  },
  {
    id: "additional-information",
    title: "Additional Professional Information",
    description: "Other relevant information about your career",
    category: "Professional Identity",
    section: "additionalInformation",
    component: "AdditionalInformationForm",
    implemented: true,
    optional: true,
  },

  // =========================================
  // STAGE 6 — FINAL DETAILS
  // =========================================

  {
    id: "references",
    title: "References",
    description: "Professional references you may share when needed",
    category: "Final Details",
    section: "references",
    component: "ReferencesForm",
    implemented: true,
    optional: true,
  },
  {
    id: "custom-resume-sections",
    title: "Custom Resume Sections",
    description: "Additional sections you want to include in your resume",
    category: "Final Details",
    section: "customResumeSections",
    component: "CustomResumeSectionsForm",
    implemented: true,
    optional: true,
  },
  {
    id: "supporting-documents",
    title: "Supporting Documents",
    description: "Documents supporting your professional information",
    category: "Final Details",
    section: "supportingDocuments",
    component: "SupportingDocumentsForm",
    implemented: true,
    optional: true,
  },
];

// Keep the existing alias for compatibility.
export const PROFILE_STEPS = MASTER_PROFILE_STEPS;

// =========================================
// PROFILE STEP GROUPS
// =========================================

export const PROFILE_STEP_GROUPS = [
  {
    id: "basic-profile",
    title: "Basic Profile",
    description: "Your identity and professional introduction",
    steps: [
      "personal-information",
      "professional-headline",
      "professional-summary",
    ],
  },
  {
    id: "career-history",
    title: "Career History",
    description: "Your employment and educational background",
    steps: [
      "work-experience",
      "education",
      "internships-training",
      "career-gaps-transitions",
    ],
  },
  {
    id: "skills-expertise",
    title: "Skills & Expertise",
    description: "Your skills and professional capabilities",
    steps: [
      "technical-skills",
      "soft-skills",
      "industry-experience",
      "management-leadership",
    ],
  },
  {
    id: "career-evidence",
    title: "Career Evidence",
    description: "Your projects, achievements and contributions",
    steps: [
      "projects",
      "certifications",
      "achievements",
      "measurable-achievements",
      "publications-research",
      "volunteer-experience",
    ],
  },
  {
    id: "professional-identity",
    title: "Professional Identity",
    description: "Your preferences and professional presence",
    steps: [
      "languages",
      "professional-memberships",
      "career-preferences",
      "portfolio-links",
      "additional-information",
    ],
  },
  {
    id: "final-details",
    title: "Final Details",
    description: "Your references and supporting information",
    steps: [
      "references",
      "custom-resume-sections",
      "supporting-documents",
    ],
  },
];

// =========================================
// HELPER FUNCTIONS
// =========================================

export function getProfileStep(stepId) {
  return (
    MASTER_PROFILE_STEPS.find((step) => step.id === stepId) || null
  );
}

export function getImplementedProfileSteps() {
  return MASTER_PROFILE_STEPS.filter(
    (step) => step.implemented
  );
}

export function getProfileStepsByCategory(category) {
  return MASTER_PROFILE_STEPS.filter(
    (step) => step.category === category
  );
}
