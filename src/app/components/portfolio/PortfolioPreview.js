"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Award,
  Briefcase,
  Layers,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  X,
} from "lucide-react";

import { getProfilePhoto } from "@/lib/profilePhotoStorage";
import { safeExternalHref } from "@/lib/utils";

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
    return value
      .map((item) => {
        if (typeof item === "string") return item.trim();

        if (item && typeof item === "object") {
          return text(
            item.description || item.responsibility || item.achievement
          );
        }

        return "";
      })
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/\n|•/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function formatTechTags(raw) {
  return text(raw)
    .split(/[,|/]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function getPortfolioLayoutVariant(template) {
  if (["developer", "software", "modern", "compact"].includes(template)) {
    return "swiss";
  }
  if (["minimal", "consultant", "academic", "data"].includes(template)) {
    return "minimal-case";
  }
  if (["creative", "designer", "marketing", "student"].includes(template)) {
    return "creative-asymmetric";
  }
  if (["executive", "professional", "timeline"].includes(template)) {
    return "monolith-lead";
  }
  if (["bold", "premium", "photography"].includes(template)) {
    return "bento-spotlight";
  }
  return "editorial-serif";
}

export default function PortfolioPreview({
  profile = {},
  template = "developer",
  customizations = {},
  isLiveSite = false,
  isMiniature = false,
}) {
  const info = profile.personalInfo || {};
  const layoutVariant = getPortfolioLayoutVariant(template);

  const name = text(info.fullName) || "Your Name";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  const headline =
    text(profile.professionalHeadline || info.headline) ||
    "Digital Specialist & Problem Solver";
  const tagline =
    text(customizations.tagline) ||
    "Designing thoughtful products, shipping reliable systems, and turning strategy into measurable work.";
  const about =
    text(customizations.about) || text(profile.professionalSummary);

  const visible = useMemo(
    () =>
      customizations.visibleSections || [
        "about",
        "experience",
        "education",
        "skills",
        "projects",
        "certifications",
        "contact",
      ],
    [customizations.visibleSections]
  );

  const show = (key) => visible.includes(key);

  const experience = useMemo(
    () => (Array.isArray(profile.workExperience) ? profile.workExperience : []),
    [profile.workExperience]
  );
  const education = useMemo(
    () => (Array.isArray(profile.education) ? profile.education : []),
    [profile.education]
  );
  const projects = useMemo(
    () => (Array.isArray(profile.projects) ? profile.projects : []),
    [profile.projects]
  );
  const certifications = useMemo(
    () => (Array.isArray(profile.certifications) ? profile.certifications : []),
    [profile.certifications]
  );
  const measurable = useMemo(
    () =>
      Array.isArray(profile.measurableAchievements)
        ? profile.measurableAchievements
        : [],
    [profile.measurableAchievements]
  );

  const skills = useMemo(
    () =>
      [
        ...(Array.isArray(profile.technicalSkills) ? profile.technicalSkills : []),
        ...(Array.isArray(profile.softSkills) ? profile.softSkills : []),
      ]
        .map(recordName)
        .filter(Boolean),
    [profile.technicalSkills, profile.softSkills]
  );

  const links = useMemo(() => {
    const social = profile.socialLinks || {};
    const wizardLinks = Array.isArray(profile.portfolioLinks)
      ? profile.portfolioLinks
          .map((item) => [
            text(item?.customPlatform || item?.platform || "Portfolio Link"),
            safeExternalHref(item?.url),
          ])
          .filter(([, href]) => Boolean(href))
      : [];

    const legacyLinks = [
      ["LinkedIn", safeExternalHref(social.linkedin)],
      ["GitHub", safeExternalHref(social.github)],
      ["Website", safeExternalHref(social.website)],
    ].filter(([, href]) => Boolean(href));

    const seenUrls = new Set();
    return [...wizardLinks, ...legacyLinks].filter(([, href]) => {
      if (seenUrls.has(href)) return false;
      seenUrls.add(href);
      return true;
    });
  }, [profile.portfolioLinks, profile.socialLinks]);

  const featured = text(customizations.featuredProjects)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const matchedProjects = useMemo(
    () =>
      featured.length
        ? projects.filter((item) => {
            const projectName = text(
              item?.projectName || item?.name || item?.title
            ).toLowerCase();
            return featured.includes(projectName);
          })
        : projects,
    [featured, projects]
  );

  const baseProjects = matchedProjects.length > 0 ? matchedProjects : projects;

  const projectFilters = useMemo(() => {
    const tagSet = new Set();
    baseProjects.forEach((proj) => {
      formatTechTags(proj?.technologies || proj?.role)
        .slice(0, 2)
        .forEach((tag) => tagSet.add(tag));
    });
    return ["All", ...Array.from(tagSet).slice(0, 5)];
  }, [baseProjects]);

  const [activeTech, setActiveTech] = useState("All");
  const [selectedSkill, setSelectedSkill] = useState("");
  const [selectedCaseStudy, setSelectedCaseStudy] = useState(null);
  const [photoUrl, setPhotoUrl] = useState("");

  useEffect(() => {
    if (isMiniature) return;
    let cancelled = false;
    let objectUrl = "";

    async function loadPhoto() {
      const ref = info.profilePhoto;
      if (!ref) {
        setPhotoUrl("");
        return;
      }
      if (typeof ref === "string" && ref.startsWith("http")) {
        setPhotoUrl(ref);
        return;
      }
      if (typeof ref === "string" && ref.startsWith("idb:")) {
        try {
          const url = await getProfilePhoto(ref);
          if (cancelled) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          objectUrl = url || "";
          setPhotoUrl(objectUrl);
        } catch {
          if (!cancelled) setPhotoUrl("");
        }
      }
    }

    loadPhoto();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [info.profilePhoto, isMiniature]);

  const filteredProjects = useMemo(() => {
    return baseProjects.filter((proj) => {
      const techTags = formatTechTags(proj?.technologies || proj?.role).map((t) =>
        t.toLowerCase()
      );
      const matchesTech =
        activeTech === "All" || techTags.includes(activeTech.toLowerCase());
      if (!matchesTech) return false;
      if (!selectedSkill) return true;
      const corpus = `${proj?.projectName || ""} ${proj?.description || ""} ${proj?.technologies || ""}`.toLowerCase();
      return corpus.includes(selectedSkill.toLowerCase());
    });
  }, [activeTech, baseProjects, selectedSkill]);

  return (
    <article
      className={`cs-portfolio-document cs-portfolio-${template} cs-pf-layout-${layoutVariant} ${
        isLiveSite ? "cs-portfolio-live-site" : ""
      } ${isMiniature ? "cs-portfolio-is-miniature" : ""}`}
    >
      {/* Floating Modern Nav */}
      <nav className="cs-pf-nav" aria-label="Portfolio navigation">
        <a href="#portfolio-top" className="cs-pf-brand">
          <span className="cs-pf-brand-mark">{initials || "CS"}</span>
          <span>{name}</span>
        </a>

        <div className="cs-pf-nav-links">
          {show("projects") && baseProjects.length > 0 && (
            <a href="#portfolio-work">Work</a>
          )}
          {show("about") && about && <a href="#portfolio-about">About</a>}
          {show("experience") && experience.length > 0 && (
            <a href="#portfolio-experience">Experience</a>
          )}
          {show("skills") && skills.length > 0 && (
            <a href="#portfolio-skills">Stack</a>
          )}
          {show("contact") && <a href="#portfolio-contact">Contact</a>}
        </div>

        <div className="cs-pf-nav-right">
          <span className="cs-pf-status">
            <span className="cs-pf-status-dot" />
            Available
          </span>
          {show("contact") && (
            <a href="#portfolio-contact" className="cs-pf-cta-sm">
              Contact
            </a>
          )}
        </div>
      </nav>

      {/* Editorial / Interactive Hero */}
      <header id="portfolio-top" className="cs-portfolio-hero cs-pf-hero-editorial">
        <div className="cs-pf-hero-grid">
          <div className="cs-pf-hero-copy">
            <span className="cs-portfolio-label">
              {text(customizations.title) || "PERSONAL PORTFOLIO"}
            </span>
            <h1>{name}</h1>
            <h2>{headline}</h2>
            <p className="cs-pf-hero-tagline">{tagline}</p>

            <div className="cs-pf-hero-actions">
              {show("projects") && baseProjects.length > 0 && (
                <a href="#portfolio-work" className="cs-pf-btn-primary">
                  Explore Selected Work <ArrowUpRight size={16} />
                </a>
              )}
              {show("contact") && (
                <a href="#portfolio-contact" className="cs-pf-btn-outline">
                  Start a Conversation
                </a>
              )}
            </div>
          </div>

          <div className="cs-pf-hero-visual">
            {photoUrl ? (
              <div className="cs-pf-photo-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl} alt={`${name} portrait`} />
              </div>
            ) : (
              <div className="cs-pf-monogram-card">
                <div className="cs-pf-live-pulse">
                  <span className="cs-pf-status-dot" /> LIVE PROFILE
                </div>
                <span>{initials || "PRO"}</span>
                <small>{headline}</small>
              </div>
            )}

            <div className="cs-pf-hero-metrics">
              <div>
                <strong>{experience.length || 1}</strong>
                <span>Roles</span>
              </div>
              <div>
                <strong>{baseProjects.length}</strong>
                <span>Projects</span>
              </div>
              <div>
                <strong>{skills.length}</strong>
                <span>Skills</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="cs-portfolio-content cs-pf-main">
        {/* Interactive Selected Work & Bento Grid */}
        {show("projects") && baseProjects.length > 0 && (
          <section id="portfolio-work" className="cs-portfolio-section cs-pf-section">
            <div className="cs-pf-section-head">
              <div>
                <span className="cs-pf-section-kicker">01 / SELECTED WORK</span>
                <h2>Projects &amp; Case Studies</h2>
              </div>

              <div className="cs-pf-filter-pills">
                {selectedSkill && (
                  <button
                    type="button"
                    className="is-active"
                    onClick={() => setSelectedSkill("")}
                  >
                    Filter: {selectedSkill} ×
                  </button>
                )}
                {projectFilters.length > 1 &&
                  projectFilters.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={activeTech === tag ? "is-active" : ""}
                      onClick={() => setActiveTech(tag)}
                    >
                      {tag}
                    </button>
                  ))}
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="cs-pf-empty-filter">
                <p>No projects match &quot;{selectedSkill || activeTech}&quot;.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSkill("");
                    setActiveTech("All");
                  }}
                >
                  Show all projects
                </button>
              </div>
            ) : (
              <div className="cs-portfolio-project-grid cs-pf-case-grid">
                {filteredProjects.map((item, index) => {
                  const title = text(
                    item?.projectName || item?.name || item?.title
                  );
                  const role = text(item?.role);
                  const description = text(
                    item?.description || item?.projectDescription
                  );
                  const techTags = formatTechTags(item?.technologies);
                  const projectHref = safeExternalHref(item?.projectUrl);
                  const isFeaturedSpan =
                    (layoutVariant === "bento-spotlight" ||
                      layoutVariant === "creative-asymmetric") &&
                    index === 0 &&
                    filteredProjects.length > 1;

                  if (!title && !description) return null;

                  return (
                    <article
                      className={`cs-portfolio-project cs-pf-case-card ${
                        isFeaturedSpan ? "cs-pf-case-featured" : ""
                      }`}
                      key={item.id || index}
                    >
                      <div className="cs-pf-case-top">
                        <span className="cs-pf-case-index">
                          {layoutVariant === "swiss"
                            ? `[${String(index + 1).padStart(2, "0")}]`
                            : String(index + 1).padStart(2, "0")}
                        </span>
                        {role && <span className="cs-pf-case-role">{role}</span>}
                      </div>

                      <h3>{title}</h3>
                      {description && (
                        <p className={isFeaturedSpan ? "" : "cs-pf-case-clamp"}>
                          {description}
                        </p>
                      )}

                      {techTags.length > 0 && (
                        <div className="cs-pf-case-tags">
                          {techTags.map((tag, i) => (
                            <span key={`${tag}-${i}`}>{tag}</span>
                          ))}
                        </div>
                      )}

                      <div className="cs-pf-case-actions">
                        <button
                          type="button"
                          className="cs-pf-case-toggle"
                          onClick={() => setSelectedCaseStudy({ item, index })}
                        >
                          <Layers size={14} /> Inspect Case Study
                        </button>

                        {projectHref && (
                          <a
                            href={projectHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cs-pf-case-link"
                          >
                            Live Project <ArrowUpRight size={14} />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Measurable Achievements Strip when available */}
        {measurable.length > 0 && (
          <section className="cs-portfolio-section cs-pf-section">
            <span className="cs-pf-section-kicker">IMPACT &amp; OUTCOMES</span>
            <h2>Measurable Highlights</h2>
            <div className="cs-pf-impact-grid">
              {measurable.slice(0, 4).map((m, idx) => (
                <div className="cs-pf-impact-card" key={m.id || idx}>
                  <Award size={16} />
                  <strong>{text(m.achievementTitle || m.title)}</strong>
                  {text(m.impact) && <span>{text(m.impact)}</span>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* About */}
        {show("about") && about && (
          <section id="portfolio-about" className="cs-portfolio-section cs-pf-section">
            <div className="cs-pf-about-grid">
              <div>
                <span className="cs-pf-section-kicker">02 / ABOUT</span>
                <h2>Craft &amp; Perspective</h2>
                {text(info.location) && (
                  <p className="cs-pf-location-chip">
                    <MapPin size={14} /> {text(info.location)}
                  </p>
                )}
              </div>
              <div className="cs-pf-about-body">
                <p>{about}</p>
              </div>
            </div>
          </section>
        )}

        {/* Experience Timeline */}
        {show("experience") && experience.length > 0 && (
          <section id="portfolio-experience" className="cs-portfolio-section cs-pf-section">
            <span className="cs-pf-section-kicker">03 / EXPERIENCE</span>
            <h2>Career Timeline</h2>

            <div className="cs-pf-timeline">
              {experience.map((item, index) => {
                if (!item || typeof item !== "object") return null;

                const title = text(item.jobTitle);
                const company = text(item.company);
                const details = getList(item.responsibilities);
                const achievements = getList(item.achievements);
                const descFallback = text(item.description);
                const dates = [
                  text(item.startDate),
                  item.isCurrent ? "Present" : text(item.endDate),
                ]
                  .filter(Boolean)
                  .join(" – ");

                if (!title && !company && !details.length && !achievements.length && !descFallback) {
                  return null;
                }

                return (
                  <div className="cs-pf-timeline-row" key={item.id || index}>
                    <div className="cs-pf-timeline-meta">
                      {dates && <span className="cs-pf-timeline-date">{dates}</span>}
                      {company && <strong>{company}</strong>}
                      {text(item.location) && <small>{text(item.location)}</small>}
                    </div>

                    <div className="cs-pf-timeline-body">
                      <h3>
                        <Briefcase size={15} /> {title}
                      </h3>
                      {[...details, ...achievements].length > 0 ? (
                        <ul>
                          {[...details, ...achievements].map((detail, i) => (
                            <li key={i}>{detail}</li>
                          ))}
                        </ul>
                      ) : (
                        descFallback && <p>{descFallback}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Interactive Skills & Capabilities */}
        {show("skills") && skills.length > 0 && (
          <section id="portfolio-skills" className="cs-portfolio-section cs-pf-section">
            <div className="cs-pf-section-head">
              <div>
                <span className="cs-pf-section-kicker">04 / INTERACTIVE STACK</span>
                <h2>Skills &amp; Capabilities</h2>
              </div>
              {baseProjects.length > 0 && (
                <small className="cs-pf-stack-hint">
                  Click any skill to filter related projects
                </small>
              )}
            </div>
            <div className="cs-portfolio-skills cs-pf-skill-grid">
              {skills.map((skill, index) => {
                const active = selectedSkill === skill;
                return (
                  <button
                    type="button"
                    key={`${skill}-${index}`}
                    onClick={() => setSelectedSkill(active ? "" : skill)}
                    className={`cs-pf-skill-chip ${active ? "is-selected" : ""}`}
                  >
                    <Sparkles size={13} />
                    {skill}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Education & Certifications */}
        {((show("education") && education.length > 0) ||
          (show("certifications") && certifications.length > 0)) && (
          <section id="portfolio-credentials" className="cs-portfolio-section cs-pf-section">
            <span className="cs-pf-section-kicker">05 / CREDENTIALS</span>
            <h2>Education &amp; Certifications</h2>

            <div className="cs-pf-credentials-grid">
              {show("education") &&
                education.map((item, index) => {
                  const degree = [text(item?.degree), text(item?.fieldOfStudy)]
                    .filter(Boolean)
                    .join(" — ");
                  const institution = text(item?.institution);
                  if (!degree && !institution) return null;

                  return (
                    <div className="cs-pf-credential-card" key={item.id || `edu-${index}`}>
                      <span className="cs-pf-credential-tag">Education</span>
                      <h3>{degree}</h3>
                      <p>{institution}</p>
                      <small>
                        {[
                          text(item?.startDate),
                          item?.isCurrentlyStudying ? "Present" : text(item?.endDate || item?.graduationYear),
                        ]
                          .filter(Boolean)
                          .join(" – ")}
                      </small>
                    </div>
                  );
                })}

              {show("certifications") &&
                certifications.map((item, index) => {
                  const title = text(item?.certificateName || item?.name);
                  const issuer = text(item?.issuingOrganization);
                  if (!title && !issuer) return null;

                  return (
                    <div className="cs-pf-credential-card" key={item.id || `cert-${index}`}>
                      <span className="cs-pf-credential-tag">Certification</span>
                      <h3>{title}</h3>
                      <p>{issuer}</p>
                      {text(item?.issueDate) && <small>{text(item.issueDate)}</small>}
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {/* Contact Band */}
        {show("contact") && (
          <section id="portfolio-contact" className="cs-pf-contact-band">
            <div className="cs-pf-contact-copy">
              <span className="cs-pf-section-kicker">06 / CONNECT</span>
              <h2>Let&apos;s build something memorable.</h2>
              <p>
                Open to full-time roles, product collaborations, and consulting.
                Reach out directly or explore my verified profiles.
              </p>
            </div>

            <div className="cs-pf-contact-links">
              {text(info.email) && (
                <a href={`mailto:${text(info.email)}`} className="cs-pf-contact-item">
                  <Mail size={16} />
                  <span>{text(info.email)}</span>
                </a>
              )}
              {text(info.mobile) && (
                <a href={`tel:${text(info.mobile)}`} className="cs-pf-contact-item">
                  <Phone size={16} />
                  <span>{text(info.mobile)}</span>
                </a>
              )}
              {text(info.location) && (
                <div className="cs-pf-contact-item">
                  <MapPin size={16} />
                  <span>{text(info.location)}</span>
                </div>
              )}
              {links.map(([label, href]) => (
                <a
                  key={`${label}-${href}`}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cs-pf-contact-social"
                >
                  {label} <ArrowUpRight size={14} />
                </a>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Case Study Inspector Modal */}
      {selectedCaseStudy && (
        <div
          className="cs-pf-drawer-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedCaseStudy(null);
            }
          }}
        >
          <div className="cs-pf-drawer-card" role="dialog" aria-modal="true">
            <header className="cs-pf-drawer-head">
              <div>
                <span className="cs-pf-case-index">
                  CASE STUDY {String(selectedCaseStudy.index + 1).padStart(2, "0")}
                </span>
                <h3>
                  {text(
                    selectedCaseStudy.item?.projectName ||
                      selectedCaseStudy.item?.name ||
                      selectedCaseStudy.item?.title
                  )}
                </h3>
                {text(selectedCaseStudy.item?.role) && (
                  <p>{text(selectedCaseStudy.item.role)}</p>
                )}
              </div>

              <button
                type="button"
                className="cs-pf-drawer-close"
                onClick={() => setSelectedCaseStudy(null)}
                aria-label="Close case study"
              >
                <X size={18} />
              </button>
            </header>

            <div className="cs-pf-drawer-body">
              <p>
                {text(
                  selectedCaseStudy.item?.description ||
                    selectedCaseStudy.item?.projectDescription
                ) || "Detailed scope available upon request."}
              </p>

              {formatTechTags(selectedCaseStudy.item?.technologies).length > 0 && (
                <div className="cs-pf-case-tags">
                  {formatTechTags(selectedCaseStudy.item.technologies).map((t, i) => (
                    <span key={`${t}-${i}`}>{t}</span>
                  ))}
                </div>
              )}

              {safeExternalHref(selectedCaseStudy.item?.projectUrl) && (
                <a
                  href={safeExternalHref(selectedCaseStudy.item.projectUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cs-pf-btn-primary"
                >
                  Open Live Project <ArrowUpRight size={15} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <footer className="cs-portfolio-footer cs-pf-footer">
        <span>© 2026 {name}</span>
        <span>Built with CareerSphere Live Portfolio</span>
      </footer>
    </article>
  );
}
