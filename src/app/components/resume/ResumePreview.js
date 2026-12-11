
"use client";

function text(value) {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }
  return "";
}

function list(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item.trim();

        if (item && typeof item === "object") {
          return text(
            item.description ||
            item.responsibility ||
            item.achievement ||
            item.name
          );
        }

        return "";
      })
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value.split(/\n|•/).map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

function recordName(item) {
  if (typeof item === "string") return item.trim();
  if (!item || typeof item !== "object") return "";

  return text(
    item.skillName ||
    item.name ||
    item.title ||
    item.language ||
    item.certificateName
  );
}

function dateRange(item) {
  const start = text(item.startDate);
  const end = item.isCurrent || item.isOngoing
    ? "Present"
    : text(item.endDate);

  return [start, end].filter(Boolean).join(" – ");
}

function Section({ title, children }) {
  if (!children) return null;

  return (
    <section className="cs-resume-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export default function ResumePreview({
  profile = {},
  template = "classic",
  customizations = {},
}) {
  const info = profile.personalInfo || {};
  const social = profile.socialLinks || {};

  const fullName = text(info.fullName) || "Name not added";
  const headline =
    text(customizations.headline) ||
    text(profile.professionalHeadline) ||
    text(info.headline);

  const summary =
    text(customizations.summary) ||
    text(profile.professionalSummary);

  const contact = [
    text(info.email),
    text(info.mobile),
    text(info.location),
  ].filter(Boolean);

  const experience = Array.isArray(profile.workExperience)
    ? profile.workExperience
    : [];

  const education = Array.isArray(profile.education)
    ? profile.education
    : [];

  const projects = Array.isArray(profile.projects)
    ? profile.projects
    : [];

  const certifications = Array.isArray(profile.certifications)
    ? profile.certifications
    : [];

  const skills = [
    ...(Array.isArray(profile.technicalSkills) ? profile.technicalSkills : []),
    ...(Array.isArray(profile.softSkills) ? profile.softSkills : []),
  ].map(recordName).filter(Boolean);

  const extraSkills = text(customizations.additionalSkills)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const allSkills = [...new Set([...skills, ...extraSkills])];

  const languages = (Array.isArray(profile.languages) ? profile.languages : [])
    .map(recordName)
    .filter(Boolean);

  const visible = customizations.visibleSections || [
    "summary",
    "experience",
    "education",
    "skills",
    "projects",
    "certifications",
    "languages",
  ];

  const show = (key) => visible.includes(key);

  const isTwoColumn = ["executive", "twocolumn", "creative", "skills"].includes(template);

  return (
    <article className={`cs-resume-document cs-resume-${template}`}>
      <header className="cs-resume-header">
        <div>
          <h1>{fullName}</h1>
          {headline && <h2>{headline}</h2>}
          {text(customizations.targetRole) && (
            <p className="cs-resume-target">{text(customizations.targetRole)}</p>
          )}
          {contact.length > 0 && (
            <p className="cs-resume-contact">{contact.join("  |  ")}</p>
          )}
          <p className="cs-resume-contact">
            {[social.linkedin, social.github, social.website]
              .map(text)
              .filter(Boolean)
              .join("  |  ")}
          </p>
        </div>
      </header>

      <div className={isTwoColumn ? "cs-resume-columns" : ""}>
        {isTwoColumn && (
          <aside className="cs-resume-sidebar">
            {show("skills") && allSkills.length > 0 && (
              <Section title="Skills">
                <ul>{allSkills.map((skill, i) => <li key={i}>{skill}</li>)}</ul>
              </Section>
            )}

            {show("languages") && languages.length > 0 && (
              <Section title="Languages">
                <ul>{languages.map((item, i) => <li key={i}>{item}</li>)}</ul>
              </Section>
            )}
          </aside>
        )}

        <div className="cs-resume-main">
          {show("summary") && (
            <Section title="Professional Summary">
              {summary && <p>{summary}</p>}
            </Section>
          )}

          {show("experience") && experience.length > 0 && (
            <Section title="Work Experience">
              {experience.map((item, index) => {
                if (!item || typeof item !== "object") return null;

                const responsibilities = list(item.responsibilities);
                const achievements = list(item.achievements);

                const title = text(item.jobTitle);
                const company = text(item.company);

                if (!title && !company && !responsibilities.length && !achievements.length) {
                  return null;
                }

                return (
                  <div className="cs-resume-entry" key={item.id || index}>
                    <strong>{title}</strong>
                    <p className="cs-resume-meta">
                      {[company, text(item.location), dateRange(item)]
                        .filter(Boolean).join(" · ")}
                    </p>
                    {[...responsibilities, ...achievements].map((itemText, i) => (
                      <p className="cs-resume-bullet" key={i}>• {itemText}</p>
                    ))}
                  </div>
                );
              })}
            </Section>
          )}

          {show("education") && education.length > 0 && (
            <Section title="Education">
              {education.map((item, index) => {
                if (!item || typeof item !== "object") return null;

                const qualification = [
                  text(item.degree),
                  text(item.fieldOfStudy),
                ].filter(Boolean).join(" - ");

                const institution = [
                  text(item.institution),
                  text(item.institutionLocation),
                  text(item.country),
                ].filter(Boolean).join(" · ");

                if (!qualification && !institution) return null;

                return (
                  <div className="cs-resume-entry" key={item.id || index}>
                    <strong>{qualification}</strong>
                    <p className="cs-resume-meta">
                      {[institution, dateRange(item)].filter(Boolean).join(" · ")}
                    </p>
                    {text(item.description) && <p>{text(item.description)}</p>}
                  </div>
                );
              })}
            </Section>
          )}

          {show("skills") && !isTwoColumn && allSkills.length > 0 && (
            <Section title="Skills">
              <p>{allSkills.join(" · ")}</p>
            </Section>
          )}

          {show("projects") && projects.length > 0 && (
            <Section title="Projects">
              {projects.map((item, index) => {
                if (!item || typeof item !== "object") return null;

                const name = text(item.projectName || item.name || item.title);
                const description = text(item.description || item.projectDescription);

                if (!name && !description) return null;

                return (
                  <div className="cs-resume-entry" key={item.id || index}>
                    <strong>{name}</strong>
                    {description && <p>{description}</p>}
                    {text(item.technologies) && (
                      <p className="cs-resume-meta">{text(item.technologies)}</p>
                    )}
                  </div>
                );
              })}
            </Section>
          )}

          {show("certifications") && certifications.length > 0 && (
            <Section title="Certifications">
              {certifications.map((item, index) => {
                const name = text(item?.certificateName);
                const issuer = text(item?.issuingOrganization);
                if (!name && !issuer) return null;

                return (
                  <div className="cs-resume-entry" key={item.id || index}>
                    <strong>{name}</strong>
                    <p className="cs-resume-meta">{issuer}</p>
                  </div>
                );
              })}
            </Section>
          )}

          {show("languages") && !isTwoColumn && languages.length > 0 && (
            <Section title="Languages">
              <p>{languages.join(" · ")}</p>
            </Section>
          )}
        </div>
      </div>
    </article>
  );
}
