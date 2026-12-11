
"use client";

function text(value) {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }
  return "";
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

function getList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === "string") return item.trim();

      if (item && typeof item === "object") {
        return text(
          item.description ||
          item.responsibility ||
          item.achievement
        );
      }

      return "";
    }).filter(Boolean);
  }

  if (typeof value === "string") {
    return value.split(/\n|•/).map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

function Section({ title, children }) {
  if (!children) return null;

  return (
    <section className="cs-portfolio-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function PortfolioPreview({
  profile = {},
  template = "developer",
  customizations = {},
}) {
  const info = profile.personalInfo || {};
  const social = profile.socialLinks || {};

  const name = text(info.fullName) || "Name not added";
  const headline = text(profile.professionalHeadline || info.headline);
  const about =
    text(customizations.about) ||
    text(profile.professionalSummary);

  const visible = customizations.visibleSections || [
    "about",
    "experience",
    "education",
    "skills",
    "projects",
    "certifications",
    "contact",
  ];

  const show = (key) => visible.includes(key);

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

  const links = [
    ["LinkedIn", social.linkedin],
    ["GitHub", social.github],
    ["Website", social.website],
  ].filter(([, url]) => text(url));

  const featured = text(customizations.featuredProjects)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const visibleProjects = featured.length
    ? projects.filter((item) => {
        const projectName = text(item?.projectName || item?.name || item?.title).toLowerCase();
        return featured.includes(projectName);
      })
    : projects;

  return (
    <article className={`cs-portfolio-document cs-portfolio-${template}`}>
      <header className="cs-portfolio-hero">
        <span className="cs-portfolio-label">PORTFOLIO</span>
        <h1>{name}</h1>
        {headline && <h2>{headline}</h2>}
        {text(customizations.tagline) && (
          <p>{text(customizations.tagline)}</p>
        )}
      </header>

      <div className="cs-portfolio-content">
        {show("about") && (
          <Section title="About Me">
            {about && <p>{about}</p>}
          </Section>
        )}

        {show("skills") && skills.length > 0 && (
          <Section title="Skills & Expertise">
            <div className="cs-portfolio-skills">
              {skills.map((skill, index) => (
                <span key={`${skill}-${index}`}>{skill}</span>
              ))}
            </div>
          </Section>
        )}

        {show("experience") && experience.length > 0 && (
          <Section title="Experience">
            {experience.map((item, index) => {
              if (!item || typeof item !== "object") return null;

              const title = text(item.jobTitle);
              const company = text(item.company);
              const details = getList(item.responsibilities);
              const achievements = getList(item.achievements);

              if (!title && !company && !details.length && !achievements.length) {
                return null;
              }

              return (
                <div className="cs-portfolio-entry" key={item.id || index}>
                  <h3>{title}</h3>
                  <p className="cs-portfolio-meta">
                    {[company, text(item.location), text(item.startDate), text(item.endDate)]
                      .filter(Boolean).join(" · ")}
                  </p>
                  {[...details, ...achievements].map((detail, i) => (
                    <p key={i}>• {detail}</p>
                  ))}
                </div>
              );
            })}
          </Section>
        )}

        {show("projects") && visibleProjects.length > 0 && (
          <Section title="Selected Projects">
            <div className="cs-portfolio-project-grid">
              {visibleProjects.map((item, index) => {
                const title = text(item?.projectName || item?.name || item?.title);
                const description = text(item?.description || item?.projectDescription);

                if (!title && !description) return null;

                return (
                  <article className="cs-portfolio-project" key={item.id || index}>
                    <h3>{title}</h3>
                    {description && <p>{description}</p>}
                    {text(item?.technologies) && (
                      <span>{text(item.technologies)}</span>
                    )}
                    {text(item?.projectUrl) && (
                      <a href={text(item.projectUrl)} target="_blank" rel="noreferrer">
                        View project
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          </Section>
        )}

        {show("education") && education.length > 0 && (
          <Section title="Education">
            {education.map((item, index) => {
              const degree = [
                text(item?.degree),
                text(item?.fieldOfStudy),
              ].filter(Boolean).join(" - ");

              const institution = text(item?.institution);

              if (!degree && !institution) return null;

              return (
                <div className="cs-portfolio-entry" key={item.id || index}>
                  <h3>{degree}</h3>
                  <p>{institution}</p>
                  <p className="cs-portfolio-meta">
                    {[text(item?.startDate), text(item?.endDate)]
                      .filter(Boolean).join(" – ")}
                  </p>
                </div>
              );
            })}
          </Section>
        )}

        {show("certifications") && certifications.length > 0 && (
          <Section title="Certifications">
            {certifications.map((item, index) => {
              const title = text(item?.certificateName);
              const issuer = text(item?.issuingOrganization);

              if (!title && !issuer) return null;

              return (
                <div className="cs-portfolio-entry" key={item.id || index}>
                  <h3>{title}</h3>
                  <p>{issuer}</p>
                </div>
              );
            })}
          </Section>
        )}

        {show("contact") && (
          <Section title="Contact">
            <div className="cs-portfolio-contact">
              {text(info.email) && <p>{text(info.email)}</p>}
              {text(info.mobile) && <p>{text(info.mobile)}</p>}
              {text(info.location) && <p>{text(info.location)}</p>}
              {links.map(([label, url]) => (
                <a key={label} href={text(url)} target="_blank" rel="noreferrer">
                  {label}
                </a>
              ))}
            </div>
          </Section>
        )}
      </div>

      <footer className="cs-portfolio-footer">
        {name} · CareerSphere Portfolio
      </footer>
    </article>
  );
}
