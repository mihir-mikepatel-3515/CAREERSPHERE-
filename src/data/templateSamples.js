/**
 * Realistic fictional sample profiles for CareerSphere Resume & CV template previews.
 * Never uses proprietary external text or real user data.
 */

export const SAMPLE_PROFILES = {
  "software-developer": {
    personalInfo: {
      fullName: "Aarav Mehta",
      email: "aarav.mehta@example.com",
      mobile: "+91 98200 11223",
      location: "Bengaluru, India",
    },
    professionalHeadline: "Senior Full Stack Engineer",
    professionalSummary:
      "Full Stack Engineer with 6+ years building resilient Next.js, TypeScript, and PostgreSQL web platforms. Led frontend architecture and cut core API latency by 38% across high-traffic SaaS products.",
    workExperience: [
      {
        jobTitle: "Senior Software Engineer",
        company: "TechNova Systems",
        location: "Bengaluru",
        startDate: "2022-04",
        isCurrent: true,
        responsibilities:
          "Architected multi-tenant React and Node.js services serving 450k monthly users.\nMentored 5 engineers and established automated Playwright CI quality gates.",
      },
      {
        jobTitle: "Software Engineer",
        company: "CloudPulse Labs",
        location: "Pune",
        startDate: "2019-07",
        endDate: "2022-03",
        responsibilities:
          "Built real-time analytics dashboards in TypeScript and GraphQL.\nReduced bundle size by 34% via route-level code splitting.",
      },
    ],
    education: [
      {
        degree: "B.Tech in Computer Science",
        institution: "NIT Surat",
        startDate: "2015-08",
        endDate: "2019-05",
        grade: "8.9 CGPA",
      },
    ],
    technicalSkills: [
      { skillName: "TypeScript" },
      { skillName: "React & Next.js" },
      { skillName: "Node.js" },
      { skillName: "PostgreSQL" },
      { skillName: "Docker" },
      { skillName: "AWS" },
    ],
    projects: [
      {
        projectName: "CareerTrack",
        description: "Open-source job search organizer with resume version matching.",
      },
    ],
    certifications: [
      { certificateName: "AWS Certified Developer", issuingOrganization: "Amazon Web Services", issueDate: "2023-05" },
    ],
    languages: [{ language: "English", overallProficiency: "Fluent" }, { language: "Hindi", overallProficiency: "Native" }],
  },

  "business-analyst": {
    personalInfo: {
      fullName: "Neha Kulkarni",
      email: "neha.kulkarni@example.com",
      mobile: "+91 98111 44556",
      location: "Mumbai, India",
    },
    professionalHeadline: "Lead Business Analyst",
    professionalSummary:
      "Data-driven Business Analyst with 5 years translating stakeholder requirements into SQL KPI models, automated Power BI reporting, and measurable revenue retention.",
    workExperience: [
      {
        jobTitle: "Lead Business Analyst",
        company: "FinEdge Advisory",
        location: "Mumbai",
        startDate: "2022-01",
        isCurrent: true,
        responsibilities:
          "Partnered with product and finance leads to streamline onboarding funnels (+19% conversion).\nAutomated weekly executive KPI packs using SQL and dbt.",
      },
      {
        jobTitle: "Business Analyst",
        company: "RetailGrid India",
        location: "Mumbai",
        startDate: "2019-06",
        endDate: "2021-12",
        responsibilities:
          "Conducted cohort churn analysis across 120k enterprise accounts.",
      },
    ],
    education: [
      { degree: "MBA in Business Analytics", institution: "NMIMS Mumbai", endDate: "2019-04" },
    ],
    technicalSkills: [
      { skillName: "SQL" },
      { skillName: "Power BI" },
      { skillName: "Tableau" },
      { skillName: "Python" },
      { skillName: "Requirements Gathering" },
      { skillName: "Agile / JIRA" },
    ],
    certifications: [{ certificateName: "CBAP Certified", issuingOrganization: "IIBA", issueDate: "2022-09" }],
    languages: [{ language: "English", overallProficiency: "Fluent" }, { language: "Marathi", overallProficiency: "Native" }],
  },

  "marketing-pro": {
    personalInfo: {
      fullName: "Riya Deshmukh",
      email: "riya.deshmukh@example.com",
      mobile: "+91 97654 32109",
      location: "Pune, India",
    },
    professionalHeadline: "Growth & Brand Marketing Lead",
    professionalSummary:
      "Creative Growth Marketer combining lifecycle automation, SEO content strategy, and paid acquisition to scale B2B SaaS pipeline by 2.4x YoY.",
    workExperience: [
      {
        jobTitle: "Growth Marketing Lead",
        company: "ScaleCraft SaaS",
        location: "Pune",
        startDate: "2021-08",
        isCurrent: true,
        responsibilities:
          "Scaled organic search traffic from 18k to 92k monthly visits in 14 months.\nDirected cross-channel product launches with 4.1x blended ROAS.",
      },
      {
        jobTitle: "Content & SEO Strategist",
        company: "BrightWave Digital",
        location: "Bengaluru",
        startDate: "2019-03",
        endDate: "2021-07",
        responsibilities: "Managed editorial calendar and conversion copywriting for 15+ B2B clients.",
      },
    ],
    education: [{ degree: "B.A. in Mass Communication", institution: "Symbiosis Pune", endDate: "2019-03" }],
    technicalSkills: [
      { skillName: "SEO & Content Strategy" },
      { skillName: "Google Analytics 4" },
      { skillName: "HubSpot CRM" },
      { skillName: "Lifecycle Email" },
      { skillName: "Paid Acquisition" },
    ],
    projects: [{ projectName: "SaaS Benchmark Report 2024", description: "Industry survey generating 3,200 qualified leads." }],
  },

  "executive": {
    personalInfo: {
      fullName: "Vikramaditya Nair",
      email: "vikram.nair@example.com",
      mobile: "+91 98450 77889",
      location: "Gurugram, India",
    },
    professionalHeadline: "Vice President of Operations",
    professionalSummary:
      "Operations Executive with 14+ years leading multi-region P&L, supply chain transformation, and 180-person engineering and delivery organizations.",
    workExperience: [
      {
        jobTitle: "VP of Operations",
        company: "Apex Logistics Group",
        location: "Gurugram",
        startDate: "2020-02",
        isCurrent: true,
        responsibilities:
          "Owned $42M regional P&L and improved fulfillment SLA compliance from 91% to 98.6%.\nLed ERP modernization across 14 distribution hubs.",
      },
      {
        jobTitle: "Director of Strategy & Ops",
        company: "Meridian Consulting",
        location: "Delhi NCR",
        startDate: "2015-05",
        endDate: "2020-01",
        responsibilities: "Advised Fortune 500 manufacturing clients on margin expansion ($18M realized savings).",
      },
    ],
    education: [{ degree: "PGDM (MBA)", institution: "IIM Ahmedabad", endDate: "2012-03" }],
    technicalSkills: [
      { skillName: "P&L Management" },
      { skillName: "Supply Chain Strategy" },
      { skillName: "M&A Integration" },
      { skillName: "Executive Leadership" },
      { skillName: "Lean Six Sigma" },
    ],
    achievements: [{ title: "Operational Excellence Award", issuingOrganization: "Apex Board", dateReceived: "2023" }],
  },

  "graphic-designer": {
    personalInfo: {
      fullName: "Ananya Sen",
      email: "ananya.sen@example.com",
      mobile: "+91 98300 66554",
      location: "Kolkata, India",
    },
    professionalHeadline: "Senior Brand & Product Designer",
    professionalSummary:
      "Multidisciplinary Brand & UI Designer crafting design systems, editorial typography, and tactile digital experiences for consumer apps.",
    workExperience: [
      {
        jobTitle: "Senior Product Designer",
        company: "Studio Kinetix",
        location: "Remote",
        startDate: "2021-06",
        isCurrent: true,
        responsibilities:
          "Designed a 140-component Figma design system adopted by 4 product squads.\nRedesigned mobile checkout flow, lifting completion by 22%.",
      },
      {
        jobTitle: "Visual Designer",
        company: "Prism Creative",
        location: "Kolkata",
        startDate: "2018-08",
        endDate: "2021-05",
        responsibilities: "Delivered brand identities, packaging, and campaign art direction.",
      },
    ],
    education: [{ degree: "B.Des in Communication Design", institution: "NID Ahmedabad", endDate: "2018-05" }],
    technicalSkills: [
      { skillName: "Figma" },
      { skillName: "Design Systems" },
      { skillName: "Typography" },
      { skillName: "Adobe Illustrator" },
      { skillName: "Motion Prototyping" },
    ],
    projects: [{ projectName: "Kinetix UI Kit", description: "Accessible multi-brand component library." }],
  },

  "recent-graduate": {
    personalInfo: {
      fullName: "Karan Verma",
      email: "karan.verma@example.com",
      mobile: "+91 99001 22334",
      location: "Ahmedabad, India",
    },
    professionalHeadline: "Computer Science Graduate · Frontend Developer",
    professionalSummary:
      "2025 Computer Science graduate with hands-on internship experience in React, Next.js, and REST APIs. Passionate about accessible web engineering.",
    education: [
      {
        degree: "B.E. in Computer Engineering",
        institution: "L.D. College of Engineering",
        startDate: "2021-08",
        endDate: "2025-05",
        grade: "8.7 CGPA",
      },
    ],
    workExperience: [
      {
        jobTitle: "Frontend Engineering Intern",
        company: "WebCraft Studio",
        location: "Ahmedabad",
        startDate: "2024-05",
        endDate: "2024-11",
        responsibilities: "Built responsive dashboard views in React and wrote unit tests with Jest.",
      },
    ],
    projects: [
      { projectName: "CampusConnect", description: "Event & study-group portal used by 1,200+ students." },
      { projectName: "AlgoVisualizer", description: "Interactive pathfinding and sorting visualizer." },
    ],
    technicalSkills: [
      { skillName: "JavaScript" },
      { skillName: "React" },
      { skillName: "HTML5 & CSS3" },
      { skillName: "Git" },
      { skillName: "Python" },
    ],
  },

  "academic-researcher": {
    personalInfo: {
      fullName: "Dr. Meera Subramanian",
      email: "meera.subramanian@example.edu",
      mobile: "+91 98400 55112",
      location: "Chennai, India",
    },
    professionalHeadline: "Postdoctoral Research Fellow · Computational Biology",
    professionalSummary:
      "Computational Biologist specializing in single-cell transcriptomics, Bayesian statistical modeling, and reproducible bioinformatics pipelines.",
    education: [
      { degree: "Ph.D. in Computational Biology", institution: "IISc Bengaluru", startDate: "2018-08", endDate: "2023-06" },
      { degree: "M.Sc. in Bioinformatics", institution: "University of Madras", endDate: "2018-05", grade: "First Class with Distinction" },
    ],
    workExperience: [
      {
        jobTitle: "Postdoctoral Research Fellow",
        company: "National Centre for Biological Sciences",
        location: "Bengaluru",
        startDate: "2023-08",
        isCurrent: true,
        responsibilities: "Lead single-cell RNA-seq atlas study across 120k immune cells; supervise 3 Ph.D. candidates.",
      },
    ],
    publicationsResearch: [
      {
        title: "Scalable Bayesian Denoising for Single-Cell Spatial Transcriptomics",
        publicationType: "Journal Article",
        publisher: "Bioinformatics (Oxford Academic)",
        publicationDate: "2024-02",
        authors: "M. Subramanian, R. Krishnan",
      },
      {
        title: "Cross-Cohort Graph Integration of Tumor Microenvironments",
        publicationType: "Conference Paper",
        publisher: "ISMB / ECCB",
        publicationDate: "2022-07",
      },
    ],
    technicalSkills: [
      { skillName: "Python (Scanpy, PyTorch)" },
      { skillName: "R / Bioconductor" },
      { skillName: "Nextflow" },
      { skillName: "Statistical Modeling" },
    ],
    achievements: [{ title: "DST-INSPIRE Faculty Fellowship", issuingOrganization: "Govt. of India", dateReceived: "2023" }],
  },

  "healthcare-pro": {
    personalInfo: {
      fullName: "Dr. Siddharth Rao",
      email: "siddharth.rao@example.org",
      mobile: "+91 98800 33445",
      location: "Hyderabad, India",
    },
    professionalHeadline: "Senior Resident · Internal Medicine",
    professionalSummary:
      "Board-registered Internal Medicine Physician with 5+ years in acute inpatient care, ICU triage, and clinical quality improvement audits.",
    education: [
      { degree: "M.D. in General Medicine", institution: "CMC Vellore", endDate: "2021-05" },
      { degree: "M.B.B.S.", institution: "Osmania Medical College", endDate: "2017-04" },
    ],
    workExperience: [
      {
        jobTitle: "Senior Resident — Internal Medicine",
        company: "Apollo Health City",
        location: "Hyderabad",
        startDate: "2021-07",
        isCurrent: true,
        responsibilities: "Manage 32-bed medical ward and lead weekly multidisciplinary morbidity rounds.",
      },
    ],
    certifications: [
      { certificateName: "ACLS & BLS Provider", issuingOrganization: "American Heart Association", issueDate: "2024-01" },
      { certificateName: "TSMC Medical Registration #78412", issuingOrganization: "Telangana State Medical Council", issueDate: "2017-06" },
    ],
    technicalSkills: [
      { skillName: "Acute Inpatient Care" },
      { skillName: "ICU Triage" },
      { skillName: "Point-of-Care Ultrasound" },
      { skillName: "Clinical Audit" },
    ],
  },

  "japanese-candidate": {
    personalInfo: {
      fullName: "佐藤 健太 (Kenta Sato)",
      email: "kenta.sato@example.jp",
      mobile: "090-1234-5678",
      location: "東京都渋谷区 (Shibuya-ku, Tokyo)",
      dateOfBirth: "1996年4月15日",
      gender: "男性",
    },
    professionalHeadline: "シニアソフトウェアエンジニア / Senior Backend Engineer",
    professionalSummary:
      "Webアプリケーションおよび分散マイクロサービスの設計・開発に6年の経験。Go・TypeScript・AWSを用いた高可用性システムの構築を担当。",
    education: [
      {
        degree: "工学部 情報工学科 卒業",
        institution: "東京工業大学 (Tokyo Institute of Technology)",
        startDate: "2015-04",
        endDate: "2019-03",
      },
    ],
    workExperience: [
      {
        jobTitle: "シニアバックエンドエンジニア",
        company: "株式会社テックネクスト (TechNext Inc.)",
        location: "東京",
        startDate: "2022-04",
        isCurrent: true,
        responsibilities:
          "決済マイクロサービスの設計とレイテンシ40%削減を達成。\n5名の開発チームのコードレビューおよび技術選定を担当。",
      },
      {
        jobTitle: "ソフトウェアエンジニア",
        company: "クラウドブリッジ株式会社",
        location: "東京",
        startDate: "2019-04",
        endDate: "2022-03",
        responsibilities: "TypeScript / Node.js によるSaaS API基盤の開発・運用。",
      },
    ],
    technicalSkills: [
      { skillName: "Go" },
      { skillName: "TypeScript" },
      { skillName: "PostgreSQL" },
      { skillName: "AWS / Kubernetes" },
    ],
    certifications: [
      { certificateName: "応用情報技術者試験 合格", issuingOrganization: "IPA", issueDate: "2020-10" },
      { certificateName: "TOEIC 880点", issuingOrganization: "IIBC", issueDate: "2023-06" },
    ],
    languages: [{ language: "日本語 (Native)" }, { language: "英語 (Business)" }],
  },
};

export function getSampleProfile(key = "software-developer") {
  return SAMPLE_PROFILES[key] || SAMPLE_PROFILES["software-developer"];
}
