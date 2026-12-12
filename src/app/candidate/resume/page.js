
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  FileText,
  LockKeyhole,
  Printer,
  RefreshCw,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";

import {
  getProfileData,
  calculateProfileCompletion,
  canAccessResume,
} from "@/lib/profileManager";

import { getCurrentMember } from "@/lib/memberAuth";

const TEMPLATES = [
  { id: "classic", name: "Professional Classic", category: "Corporate", description: "Traditional professional layout" },
  { id: "minimal", name: "Modern Minimal", category: "Modern", description: "Clean typography and spacing" },
  { id: "executive", name: "Executive", category: "Leadership", description: "Designed for senior professionals" },
  { id: "creative", name: "Creative", category: "Creative", description: "Distinctive visual presentation" },
  { id: "technical", name: "Technical", category: "Technology", description: "Skills and technical experience" },
  { id: "ats", name: "ATS Friendly", category: "ATS", description: "Simple, readable structure" },
  { id: "contemporary", name: "Contemporary", category: "Modern", description: "Modern business styling" },
  { id: "academic", name: "Academic", category: "Academic", description: "Education and research focused" },
  { id: "international", name: "International", category: "Global", description: "International career profile" },
  { id: "canadian", name: "Canadian Standard", category: "Regional", description: "Canadian-style resume layout" },
  { id: "european", name: "European", category: "Regional", description: "European professional styling" },
  { id: "compact", name: "Compact", category: "Compact", description: "Space-efficient layout" },
  { id: "twocolumn", name: "Two Column", category: "Modern", description: "Balanced two-column design" },
  { id: "elegant", name: "Elegant", category: "Premium", description: "Refined typography" },
  { id: "bold", name: "Bold", category: "Modern", description: "Strong visual hierarchy" },
  { id: "entry", name: "Entry Level", category: "Career Starter", description: "For early-career professionals" },
  { id: "experienced", name: "Experienced", category: "Professional", description: "Highlights career progression" },
  { id: "project", name: "Project Focused", category: "Technology", description: "Project and achievement focused" },
  { id: "skills", name: "Skills Focused", category: "Professional", description: "Skills-first presentation" },
  { id: "premium", name: "Premium", category: "Premium", description: "Polished premium layout" },
];

const FILTERS = [
  "All",
  "Corporate",
  "Modern",
  "Technology",
  "Professional",
  "Premium",
  "Regional",
  "Leadership",
  "Creative",
  "Academic",
];

function getText(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }

    if (typeof value === "number") {
      return String(value);
    }
  }

  return "";
}

function getList(value) {
  return Array.isArray(value) ? value : [];
}

function getRecordDescription(record) {
  return getText(
    record?.description,
    record?.summary,
    record?.responsibilities,
    record?.details,
    record?.projectDescription,
    record?.achievement
  );
}

function getRecordSkills(profile) {
  const technical = getList(profile?.technicalSkills);
  const soft = getList(profile?.softSkills);

  return [...technical, ...soft]
    .map((item) => {
      if (typeof item === "string") return item;

      return getText(
        item?.skillName,
        item?.name,
        item?.skill,
        item?.title
      );
    })
    .filter(Boolean);
}

function getExperienceDates(item) {
  const start = getText(
    item?.startDate,
    item?.fromDate,
    item?.startYear,
    item?.from
  );

  const end = item?.currentlyWorking
    ? "Present"
    : getText(
        item?.endDate,
        item?.toDate,
        item?.endYear,
        item?.to
      );

  return [start, end].filter(Boolean).join(" – ");
}

function ResumeDocument({
  template,
  profile,
  customization,
}) {
  const personal = profile?.personalInfo || {};

  const fullName = getText(personal.fullName) || "Your Name";
  const headline = getText(customization.headline) || "Professional";
  const summary = getText(customization.summary);

  const email = getText(personal.email);
  const phone = getText(personal.mobile);
  const location = getText(personal.location);

  const experiences = getList(profile?.workExperience);
  const education = getList(profile?.education);
  const projects = getList(profile?.projects);
  const certifications = getList(profile?.certifications);
  const skills = customization.skills
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const isTwoColumn = [
    "executive",
    "twocolumn",
    "creative",
    "skills",
  ].includes(template);

  return (
    <div className={`resume-paper resume-${template}`}>
      <header className="resume-paper-header">
        <div>
          <h2>{fullName}</h2>
          <p>{headline}</p>

          <div className="resume-contact">
            {[email, phone, location]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      </header>

      <div className={`resume-paper-body ${isTwoColumn ? "resume-two-column" : ""}`}>
        {isTwoColumn && (
          <aside className="resume-paper-sidebar">
            {skills.length > 0 && (
              <section>
                <h3>SKILLS</h3>
                {skills.map((skill, index) => (
                  <p key={`${skill}-${index}`}>{skill}</p>
                ))}
              </section>
            )}

            {education.length > 0 && (
              <section>
                <h3>EDUCATION</h3>
                {education.map((item, index) => (
                  <div key={item.id || index}>
                    <strong>
                      {getText(item.degree, item.qualification, item.course, item.title)}
                    </strong>
                    <p>{getText(item.institution, item.school, item.university)}</p>
                  </div>
                ))}
              </section>
            )}

            {(email || phone || location) && (
              <section>
                <h3>CONTACT</h3>
                {email && <p>{email}</p>}
                {phone && <p>{phone}</p>}
                {location && <p>{location}</p>}
              </section>
            )}
          </aside>
        )}

        <div className="resume-paper-main">
          {summary && (
            <section>
              <h3>PROFESSIONAL SUMMARY</h3>
              <p>{summary}</p>
            </section>
          )}

          {experiences.length > 0 && (
            <section>
              <h3>WORK EXPERIENCE</h3>

              {experiences.map((item, index) => (
                <div className="resume-entry" key={item.id || index}>
                  <strong>
                    {getText(item.jobTitle, item.position, item.title)}
                  </strong>

                  <span>
                    {[
                      getText(item.organization, item.company, item.companyName, item.employer),
                      getExperienceDates(item),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>

                  {getRecordDescription(item) && (
                    <p>{getRecordDescription(item)}</p>
                  )}
                </div>
              ))}
            </section>
          )}

          {!isTwoColumn && education.length > 0 && (
            <section>
              <h3>EDUCATION</h3>

              {education.map((item, index) => (
                <div className="resume-entry" key={item.id || index}>
                  <strong>
                    {getText(item.degree, item.qualification, item.course, item.title)}
                  </strong>

                  <span>
                    {[
                      getText(item.institution, item.school, item.university),
                      getText(item.graduationYear, item.endDate, item.year),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>

                  {getRecordDescription(item) && (
                    <p>{getRecordDescription(item)}</p>
                  )}
                </div>
              ))}
            </section>
          )}

          {!isTwoColumn && skills.length > 0 && (
            <section>
              <h3>SKILLS</h3>
              <p>{skills.join(" · ")}</p>
            </section>
          )}

          {projects.length > 0 && (
            <section>
              <h3>PROJECTS</h3>

              {projects.map((item, index) => (
                <div className="resume-entry" key={item.id || index}>
                  <strong>
                    {getText(item.projectName, item.name, item.title)}
                  </strong>

                  {getRecordDescription(item) && (
                    <p>{getRecordDescription(item)}</p>
                  )}
                </div>
              ))}
          </section>
          )}

          {certifications.length > 0 && (
            <section>
              <h3>CERTIFICATIONS</h3>

              {certifications.map((item, index) => (
                <div className="resume-entry" key={item.id || index}>
                  <strong>
                    {getText(item.name, item.certificationName, item.title)}
                  </strong>

                  <p>
                    {getText(item.issuingOrganization, item.issuer, item.organization)}
                  </p>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>

      <footer className="resume-paper-footer">
        <span>{fullName.toUpperCase()}</span>
        <span>PROFESSIONAL RESUME</span>
      </footer>
    </div>
  );
}

function createDefaultCustomization(profile) {
  return {
    headline: profile?.professionalHeadline || "",
    summary: profile?.professionalSummary || "",
    skills: getRecordSkills(profile).join(", "),
  };
}

export default function Page() {
  const [profile, setProfile] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState("classic");
  const [activeFilter, setActiveFilter] = useState("All");
  const [previewTemplate, setPreviewTemplate] = useState(null);

  const [resumeTitle, setResumeTitle] = useState("My Professional Resume");
  const [customization, setCustomization] = useState({
    headline: "",
    summary: "",
    skills: "",
  });

  const [hydrated, setHydrated] = useState(false);
  const [message, setMessage] = useState("");

  const completion = profile
    ? calculateProfileCompletion(profile)
    : 0;

  const hasAccess = profile ? canAccessResume(profile) : false;

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      const loadedProfile = getProfileData();
      setProfile(loadedProfile);

      let memberId = "default";

      try {
        const member = getCurrentMember();
        memberId = member?.id || "default";
      } catch (error) {
        console.error("Unable to identify member:", error);
      }

      const storageKey = `careersphere-resume-builder-${memberId}`;

      try {
        const savedDraft = localStorage.getItem(storageKey);

        if (savedDraft) {
          const draft = JSON.parse(savedDraft);

          if (TEMPLATES.some((item) => item.id === draft.selectedTemplate)) {
            setSelectedTemplate(draft.selectedTemplate);
          }

          if (typeof draft.resumeTitle === "string") {
            setResumeTitle(draft.resumeTitle);
          }

          if (draft.customization) {
            setCustomization({
              ...createDefaultCustomization(loadedProfile),
              ...draft.customization,
            });
          } else {
            setCustomization(createDefaultCustomization(loadedProfile));
          }
        } else {
          setCustomization(createDefaultCustomization(loadedProfile));
        }
      } catch (error) {
        console.error("Unable to load resume draft:", error);
        setCustomization(createDefaultCustomization(loadedProfile));
      }

      setHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    let memberId = "default";

    try {
      const member = getCurrentMember();
      memberId = member?.id || "default";
    } catch (error) {
      console.error("Unable to identify member:", error);
    }

    const draft = {
      selectedTemplate,
      resumeTitle,
      customization,
      updatedAt: new Date().toISOString(),
      status: "DRAFT",
    };

    try {
      localStorage.setItem(
        `careersphere-resume-builder-${memberId}`,
        JSON.stringify(draft)
      );
    } catch (error) {
      console.error("Unable to save resume draft:", error);
      queueMicrotask(() => {
        setMessage("Unable to save your resume draft.");
      });
    }
  }, [selectedTemplate, resumeTitle, customization, hydrated]);

  const filteredTemplates = useMemo(() => {
    if (activeFilter === "All") return TEMPLATES;

    return TEMPLATES.filter(
      (template) => template.category === activeFilter
    );
  }, [activeFilter]);

  const selected = TEMPLATES.find(
    (template) => template.id === selectedTemplate
  );

  function updateCustomization(field, value) {
    setCustomization((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleSelectTemplate(templateId) {
    setSelectedTemplate(templateId);
    setPreviewTemplate(null);
    setMessage("Resume template selected.");
  }

  function handleResetCustomization() {
    if (!profile) return;

    setCustomization(createDefaultCustomization(profile));
    setMessage("Resume content reset to your approved profile information.");
  }

  function handlePrint() {
    setPreviewTemplate(null);

    window.setTimeout(() => {
      window.print();
    }, 200);
  }

  if (!hydrated || !profile) {
    return (
      <main className="resume-builder-page">
        <div className="resume-builder-container">
          <p>Loading your approved career profile...</p>
        </div>
      </main>
    );
  }

  if (!hasAccess) {
    return (
      <main className="resume-builder-page">
        <div className="resume-builder-container">
          <section className="resume-start-panel">
            <div className="resume-start-copy">
              <span className="resume-eyebrow">CAREERSPHERE · RESUME STUDIO</span>
              <h1>Complete your profile to unlock Resume Builder</h1>
              <p>
  Your approved Master Profile must reach 60% completion
  before you can create a resume.
</p>

              <p>
                Current completion: <strong>{completion}%</strong>
              </p>

              <Link href="/candidate/profile" className="resume-primary-button">
                Complete My Profile
              </Link>
            </div>

            <div className="resume-start-icon">
              <LockKeyhole size={40} />
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="resume-builder-page">
      <div className="resume-builder-container">
        <header className="resume-builder-heading">
          <div>
            <span className="resume-eyebrow">CAREERSPHERE · RESUME STUDIO</span>
            <h1>Resume Builder</h1>
            <p>
              Build a professional resume using your approved career information.
            </p>
          </div>

          <div className="resume-draft-status">
            <span className="resume-status-dot" />
            Draft saved automatically
          </div>
        </header>

        <section className="resume-start-panel">
          <div className="resume-start-copy">
            <span className="resume-eyebrow">YOUR CAREER PROFILE</span>
            <h2>
              Welcome, {getText(profile.personalInfo?.fullName) || "Professional"}
            </h2>
            <p>
              Your profile is {completion}% complete. Your resume is connected
              to approved profile information.
            </p>

            <Link href="/candidate/profile" className="resume-view-button">
              <UserRound size={16} />
              Edit Master Profile
            </Link>
          </div>

          <div className="resume-start-icon">
            <FileText size={40} />
          </div>
        </section>

        <section className="resume-name-panel">
          <label htmlFor="resume-title">Resume name</label>
          <input
            id="resume-title"
            type="text"
            value={resumeTitle}
            onChange={(event) => setResumeTitle(event.target.value)}
            placeholder="Enter a name for your resume"
          />

          <p>
            Example: Software Developer Resume or International Resume.
          </p>
        </section>

        <section className="resume-gallery-section">
          <div className="resume-section-heading">
            <div>
              <h2>Choose your resume template</h2>
              <p>20 designs. One approved career profile.</p>
            </div>

            <span className="resume-template-count">
              {TEMPLATES.length} Templates
            </span>
          </div>

          <div className="resume-filter-list">
            {FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                className={`resume-filter ${activeFilter === filter ? "active" : ""}`}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="resume-template-grid">
            {filteredTemplates.map((template) => (
              <article
                className={`resume-template-card ${
                  selectedTemplate === template.id ? "selected" : ""
                }`}
                key={template.id}
              >
                <button
                  type="button"
                  className="resume-template-preview-button"
                  onClick={() => setPreviewTemplate(template.id)}
                  aria-label={`Preview ${template.name}`}
                >
                  <div className="resume-miniature-frame">
                    <ResumeDocument
                      template={template.id}
                      profile={profile}
                      customization={customization}
                    />
                    <span className="resume-preview-overlay">
                      <Eye size={15} /> View Preview
                    </span>
                  </div>
                </button>

                <div className="resume-template-information">
                  <div className="resume-template-title-row">
                    <div>
                      <h3>{template.name}</h3>
                      <p>{template.description}</p>
                    </div>

                    {selectedTemplate === template.id && (
                      <span className="resume-selected-check">
                        <Check size={17} />
                      </span>
                    )}
                  </div>

                  <div className="resume-template-actions">
                    <button
                      type="button"
                      className={`resume-use-button ${
                        selectedTemplate === template.id ? "is-selected" : ""
                      }`}
                      onClick={() => handleSelectTemplate(template.id)}
                    >
                      {selectedTemplate === template.id ? "Selected" : "Use Template"}
                    </button>

                    <button
                      type="button"
                      className="resume-view-button"
                      onClick={() => setPreviewTemplate(template.id)}
                    >
                      Preview
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="resume-name-panel">
          <div className="resume-section-heading">
            <div>
              <h2>Customize your resume</h2>
              <p>
                These changes apply only to this resume. Your Master Profile
                will remain unchanged.
              </p>
            </div>

            <button
              type="button"
              className="resume-view-button"
              onClick={handleResetCustomization}
            >
              <RefreshCw size={15} />
              Reset from Profile
            </button>
          </div>

          <label htmlFor="resume-headline">Resume headline</label>
          <input
            id="resume-headline"
            value={customization.headline}
            onChange={(event) =>
              updateCustomization("headline", event.target.value)
            }
            placeholder="Your professional headline"
          />

          <label htmlFor="resume-summary">Professional summary</label>
          <textarea
            id="resume-summary"
            rows={5}
            value={customization.summary}
            onChange={(event) =>
              updateCustomization("summary", event.target.value)
            }
            placeholder="Write your professional summary..."
          />

          <label htmlFor="resume-skills">Skills</label>
          <textarea
            id="resume-skills"
            rows={3}
            value={customization.skills}
            onChange={(event) =>
              updateCustomization("skills", event.target.value)
            }
            placeholder="React, JavaScript, Node.js..."
          />

          <p>
            Separate skills with commas. Only include skills that accurately
            represent your experience.
          </p>
        </section>

        <section className="resume-current-selection">
          <div>
            <span className="resume-eyebrow">CURRENT SELECTION</span>
            <h2>{selected?.name}</h2>
            <p>
              Your selected template and customizations are saved automatically.
            </p>
          </div>

          <div className="resume-current-actions">
            <button
              type="button"
              className="resume-secondary-button"
              onClick={() => setPreviewTemplate(selectedTemplate)}
            >
              <Eye size={16} />
              Preview Resume
            </button>

            <button
              type="button"
              className="resume-primary-button"
              onClick={handlePrint}
            >
              <Download size={16} />
              Save as PDF
            </button>
          </div>
        </section>

        {message && (
          <p className="resume-page-message" role="status">
            {message}
          </p>
        )}
      </div>

      {previewTemplate && (
        <div
          className="resume-preview-modal"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPreviewTemplate(null);
            }
          }}
        >
          <div className="resume-preview-dialog">
            <header className="resume-preview-modal-header">
              <div>
                <span className="resume-eyebrow">RESUME PREVIEW</span>
                <h2>
                  {TEMPLATES.find((item) => item.id === previewTemplate)?.name}
                </h2>
              </div>

              <button
                type="button"
                className="resume-modal-close"
                onClick={() => setPreviewTemplate(null)}
                aria-label="Close preview"
              >
                <X size={20} />
              </button>
            </header>

            <div className="resume-full-preview-area">
              <ResumeDocument
                template={previewTemplate}
                profile={profile}
                customization={customization}
              />
            </div>

            <footer className="resume-preview-modal-footer">
              <button
                type="button"
                className="resume-secondary-button"
                onClick={() => setPreviewTemplate(null)}
              >
                Close Preview
              </button>

              <button
                type="button"
                className="resume-primary-button"
                onClick={() => handleSelectTemplate(previewTemplate)}
              >
                <Check size={16} />
                Use This Template
              </button>

              <button
                type="button"
                className="resume-primary-button"
                onClick={handlePrint}
              >
                <Printer size={16} />
                Print / PDF
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
}
