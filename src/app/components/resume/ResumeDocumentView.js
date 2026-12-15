"use client";

import { TWO_COLUMN_TEMPLATE_IDS } from "@/data/resumeTemplates";
import { safeExternalHref } from "@/lib/utils";

export const FONT_PRESETS = [
  { id: "sans", label: "Modern Sans", stack: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif" },
  { id: "classic", label: "Editorial Serif", stack: "Georgia, 'Times New Roman', serif" },
  { id: "geometric", label: "Clean Geometric", stack: "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" },
  { id: "technical", label: "Technical Mono-Head", stack: "ui-sans-serif, system-ui, sans-serif" },
];

export const DEFAULT_SECTION_ORDER = [
  "summary",
  "experience",
  "skills",
  "education",
  "projects",
  "certifications",
  "languages",
  "custom",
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

function getBulletText(value) {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "string"
          ? item.trim()
          : getText(item?.description, item?.responsibility, item?.achievement, item?.title)
      )
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function getRecordDescription(record) {
  return getText(
    record?.description,
    record?.summary,
    getBulletText(record?.responsibilities),
    getBulletText(record?.achievements),
    record?.details,
    record?.projectDescription,
    record?.achievement
  );
}

function renderDescription(rawText) {
  const value = getText(rawText);
  if (!value) return null;

  const lines = value
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*[•\-–*]\s*/, "").trim())
    .filter(Boolean);

  if (lines.length <= 1 && !/^\s*[•\-–*]\s*/.test(value)) {
    return <p className="resume-entry-desc">{lines[0] || value}</p>;
  }

  return (
    <ul className="resume-bullets">
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
}

function getProfileLinks(profile) {
  const personal = profile?.personalInfo || {};
  const social = profile?.socialLinks || {};

  const wizardLinks = getList(profile?.portfolioLinks)
    .map((item) => ({
      label: getText(item?.customPlatform, item?.platform, "Portfolio"),
      url: safeExternalHref(item?.url) || getText(item?.url),
    }))
    .filter((item) => item.url);

  const legacyLinks = [
    { label: "LinkedIn", url: safeExternalHref(personal.linkedin || social.linkedin) },
    { label: "GitHub", url: safeExternalHref(personal.github || social.github) },
    { label: "Website", url: safeExternalHref(personal.portfolio || social.website) },
  ].filter((item) => item.url);

  const seen = new Set();
  return [...wizardLinks, ...legacyLinks].filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

function getExperienceDates(item) {
  const start = getText(item?.startDate, item?.fromDate, item?.startYear, item?.from);
  const end =
    item?.currentlyWorking || item?.isCurrent
      ? "Present"
      : getText(item?.endDate, item?.toDate, item?.endYear, item?.to);

  return [start, end].filter(Boolean).join(" – ");
}

function getEducationDates(item) {
  const start = getText(item?.startDate, item?.fromDate, item?.startYear);
  const end = item?.isCurrentlyStudying
    ? "Present"
    : getText(item?.graduationYear, item?.endDate, item?.year, item?.toDate);

  if (start && end) return `${start} – ${end}`;
  return end || start;
}

export default function ResumeDocumentView({
  template = "classic",
  profile = {},
  customization = {},
}) {
  const personal = profile?.personalInfo || {};
  const hiddenIds = new Set(getList(customization.hiddenRecordIds));

  const fullName =
    getText(customization.contactName, personal.fullName) || "Your Name";
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  const headline =
    getText(
      customization.targetRole,
      customization.headline,
      profile?.professionalHeadline,
      personal.headline
    ) || "Professional";
  const summary = getText(customization.summary);

  const email = getText(customization.contactEmail, personal.email);
  const phone = getText(customization.contactPhone, personal.mobile);
  const location = getText(
    customization.contactLocation,
    personal.location,
    personal.city,
    personal.country
  );
  const links = getProfileLinks(profile);

  const contactItems = [
    email,
    phone,
    location,
    ...(links.length > 0 ? [links[0].url.replace(/^https?:\/\//, "").replace(/\/$/, "")] : []),
  ].filter(Boolean);

  const separator = customization.contactSeparator === "pipe" ? " | " : " · ";
  const contactLine = contactItems.join(separator);

  const experiences = getList(profile?.workExperience).filter(
    (item) => !hiddenIds.has(item?.id)
  );
  const education = getList(profile?.education).filter(
    (item) => !hiddenIds.has(item?.id)
  );
  const projects = getList(profile?.projects).filter(
    (item) => !hiddenIds.has(item?.id)
  );
  const certifications = getList(profile?.certifications).filter(
    (item) => !hiddenIds.has(item?.id)
  );
  const languages = getList(profile?.languages)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item) => {
      if (typeof item === "string") return item.trim();
      const lang = getText(item?.language, item?.name);
      const level = getText(item?.overallProficiency, item?.proficiency, item?.level);
      return lang ? (level ? `${lang} (${level})` : lang) : "";
    })
    .filter(Boolean);

  const skills = String(customization.skills || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const visibleSections = Array.isArray(customization.visibleSections)
    ? customization.visibleSections
    : DEFAULT_SECTION_ORDER;

  const sectionOrder = Array.isArray(customization.sectionOrder)
    ? customization.sectionOrder
    : DEFAULT_SECTION_ORDER;

  const isVisible = (key) => visibleSections.includes(key);
  const isTwoColumn = TWO_COLUMN_TEMPLATE_IDS.includes(template);
  const isRightSidebar =
    isTwoColumn && ["hospitality", "sales", "healthcare"].includes(template);

  const fontPreset = FONT_PRESETS.find((item) => item.id === customization.fontStyle);
  const customStyle = {
    ...(customization.accentColor ? { "--resume-accent": customization.accentColor } : {}),
    ...(fontPreset ? { "--resume-font": fontPreset.stack } : {}),
  };

  const densityClass = `resume-density-${customization.density || "standard"}`;
  const paperSizeClass = customization.paperSize === "letter" ? "resume-size-letter" : "resume-size-a4";
  const accentClass = customization.accentColor ? "resume-has-custom-accent" : "";
  const layoutClass = isTwoColumn
    ? `resume-two-column-doc ${isRightSidebar ? "resume-sidebar-right" : ""}`
    : "";

  const sidebarKeys = new Set(isTwoColumn ? ["skills", "education", "languages"] : []);

  function renderMainSection(sectionKey) {
    if (!isVisible(sectionKey) || sidebarKeys.has(sectionKey)) return null;

    if (sectionKey === "summary" && summary) {
      return (
        <section key="summary">
          <h3>Professional Summary</h3>
          <p className="resume-summary-copy">{summary}</p>
        </section>
      );
    }

    if (sectionKey === "experience" && experiences.length > 0) {
      return (
        <section key="experience">
          <h3>Work Experience</h3>
          {experiences.map((item, index) => {
            const dates = getExperienceDates(item);
            const company = [
              getText(item.organization, item.company, item.companyName, item.employer),
              getText(item.location),
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <div className="resume-entry" key={item.id || index}>
                <div className="resume-entry-head">
                  <strong>{getText(item.jobTitle, item.position, item.title)}</strong>
                  {dates && <time className="resume-entry-date">{dates}</time>}
                </div>
                {company && <span className="resume-entry-sub">{company}</span>}
                {renderDescription(getRecordDescription(item))}
              </div>
            );
          })}
        </section>
      );
    }

    if (sectionKey === "education" && education.length > 0) {
      return (
        <section key="education">
          <h3>Education</h3>
          {education.map((item, index) => {
            const dates = getEducationDates(item);
            const institution = getText(item.institution, item.school, item.university);
            return (
              <div className="resume-entry" key={item.id || index}>
                <div className="resume-entry-head">
                  <strong>
                    {getText(item.degree, item.qualification, item.course, item.title)}
                    {item.fieldOfStudy ? ` — ${item.fieldOfStudy}` : ""}
                  </strong>
                  {dates && <time className="resume-entry-date">{dates}</time>}
                </div>
                {institution && <span className="resume-entry-sub">{institution}</span>}
                {renderDescription(getRecordDescription(item))}
              </div>
            );
          })}
        </section>
      );
    }

    if (sectionKey === "skills" && skills.length > 0) {
      return (
        <section key="skills">
          <h3>Skills</h3>
          <div className="resume-skill-list">
            {skills.map((skill, index) => (
              <span className="resume-skill-pill" key={`${skill}-${index}`}>
                {skill}
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (sectionKey === "projects" && projects.length > 0) {
      return (
        <section key="projects">
          <h3>Projects</h3>
          {projects.map((item, index) => {
            const sub = [getText(item.role), getText(item.technologies)].filter(Boolean).join(" · ");
            return (
              <div className="resume-entry" key={item.id || index}>
                <div className="resume-entry-head">
                  <strong>{getText(item.projectName, item.name, item.title)}</strong>
                  {getText(item.duration, item.endDate) && (
                    <time className="resume-entry-date">{getText(item.duration, item.endDate)}</time>
                  )}
                </div>
                {sub && <span className="resume-entry-sub">{sub}</span>}
                {renderDescription(getRecordDescription(item))}
              </div>
            );
          })}
        </section>
      );
    }

    if (sectionKey === "certifications" && certifications.length > 0) {
      return (
        <section key="certifications">
          <h3>Certifications</h3>
          {certifications.map((item, index) => (
            <div className="resume-entry" key={item.id || index}>
              <div className="resume-entry-head">
                <strong>
                  {getText(item.certificateName, item.name, item.certificationName, item.title)}
                </strong>
                {getText(item.issueDate) && (
                  <time className="resume-entry-date">{getText(item.issueDate)}</time>
                )}
              </div>
              {getText(item.issuingOrganization, item.issuer, item.organization) && (
                <span className="resume-entry-sub">
                  {getText(item.issuingOrganization, item.issuer, item.organization)}
                </span>
              )}
            </div>
          ))}
        </section>
      );
    }

    if (sectionKey === "languages" && languages.length > 0) {
      return (
        <section key="languages">
          <h3>Languages</h3>
          <div className="resume-skill-list">
            {languages.map((lang, index) => (
              <span className="resume-skill-pill" key={`${lang}-${index}`}>
                {lang}
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (sectionKey === "custom") {
      const customTitle = getText(customization.customSectionTitle);
      const customBody = getText(customization.customSectionBody);
      const profileCustoms = getList(profile?.customResumeSections).filter(
        (item) => item?.includeInResume !== false && !hiddenIds.has(item?.id)
      );

      if (!customTitle && !customBody && profileCustoms.length === 0) return null;

      return (
        <div key="custom">
          {customTitle && customBody && (
            <section>
              <h3>{customTitle}</h3>
              {renderDescription(customBody)}
            </section>
          )}
          {profileCustoms.map((item, idx) => (
            <section key={item.id || idx}>
              <h3>{getText(item.sectionTitle, "Additional Section")}</h3>
              {renderDescription(getText(item.content))}
            </section>
          ))}
        </div>
      );
    }

    return null;
  }

  return (
    <div
      className={`resume-paper resume-tpl-${template} ${layoutClass} ${densityClass} ${paperSizeClass} ${accentClass}`}
      style={customStyle}
    >
      <header className="resume-paper-header">
        <div className="resume-header-text">
          <h2>{fullName}</h2>
          <p>{headline}</p>

          {contactLine && <div className="resume-contact">{contactLine}</div>}
        </div>
        {initials && (
          <div className="resume-monogram" aria-hidden="true">
            {initials}
          </div>
        )}
      </header>

      <div className={`resume-paper-body ${isTwoColumn ? "resume-two-column" : ""}`}>
        {isTwoColumn && (
          <aside className="resume-paper-sidebar">
            {(email || phone || location) && (
              <section className="resume-sidebar-details">
                <h3>Details</h3>
                {location && <p>{location}</p>}
                {phone && <p>{phone}</p>}
                {email && <p className="resume-sidebar-email">{email}</p>}
              </section>
            )}

            {isVisible("skills") && skills.length > 0 && (
              <section>
                <h3>Skills</h3>
                <div className="resume-skill-list">
                  {skills.map((skill, index) => (
                    <span className="resume-skill-pill" key={`${skill}-${index}`}>
                      {skill}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {isVisible("education") && education.length > 0 && (
              <section>
                <h3>Education</h3>
                {education.map((item, index) => (
                  <div className="resume-entry" key={item.id || index}>
                    <strong>
                      {getText(item.degree, item.qualification, item.course, item.title)}
                      {item.fieldOfStudy ? ` — ${item.fieldOfStudy}` : ""}
                    </strong>
                    <p>{getText(item.institution, item.school, item.university)}</p>
                    {getEducationDates(item) && (
                      <span className="resume-entry-sub">{getEducationDates(item)}</span>
                    )}
                  </div>
                ))}
              </section>
            )}

            {isVisible("languages") && languages.length > 0 && (
              <section>
                <h3>Languages</h3>
                <div className="resume-skill-list">
                  {languages.map((lang, index) => (
                    <span className="resume-skill-pill" key={`${lang}-${index}`}>
                      {lang}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {links.length > 0 && (
              <section>
                <h3>Links</h3>
                {links.map((item, index) => (
                  <p className="resume-sidebar-link" key={`${item.url}-${index}`}>
                    <strong>{item.label}</strong>
                    <span>{item.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
                  </p>
                ))}
              </section>
            )}
          </aside>
        )}

        <div className="resume-paper-main">
          {sectionOrder.map((key) => renderMainSection(key))}
        </div>
      </div>

      {customization.showFooter !== false && (
        <footer className="resume-paper-footer">
          <span>{fullName.toUpperCase()}</span>
          <span>CAREERSPHERE · CURRICULUM VITAE</span>
        </footer>
      )}
    </div>
  );
}
