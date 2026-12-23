"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileText,
  Film,
  Layers,
  Mail,
  MapPin,
  Maximize2,
  Minimize2,
  Phone,
  Send,
  Sparkles,
  X,
} from "lucide-react";

import {
  PORTFOLIO_TEMPLATES,
  resolvePortfolioTemplateId,
} from "@/data/portfolioTemplates";
import { getProfilePhoto } from "@/lib/profilePhotoStorage";
import { safeExternalHref } from "@/lib/utils";
import "./portfolioWebsite.css";

function text(value) {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }
  return "";
}

function recordName(item) {
  if (typeof item === "string") return item.trim();
  if (!item || typeof item !== "object") return "";
  return text(item.skillName || item.name || item.title || item.language || item.certificateName);
}

function getList(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "string"
          ? item.trim()
          : text(item?.description || item?.responsibility || item?.achievement)
      )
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

function portfolioProjectKey(project) {
  return String(
    project?.id ||
      project?.projectName ||
      project?.name ||
      project?.title ||
      project?.description ||
      project?.projectDescription ||
      ""
  );
}

export default function PortfolioPreview({
  profile = {},
  template = "wix-web-dev",
  customizations = {},
  isLiveSite = false,
  isMiniature = false,
  viewport = "desktop",
}) {
  const resolvedTplId = resolvePortfolioTemplateId(template);
  const tplMeta =
    PORTFOLIO_TEMPLATES.find((t) => t.id === resolvedTplId) || PORTFOLIO_TEMPLATES[0];

  const arch = tplMeta.architecture || "bento-dashboard";
  const visualMode = text(customizations.visualMode);
  const themeMode =
    customizations.themeMode && customizations.themeMode !== "default"
      ? customizations.themeMode
      : visualMode === "obsidian-glass"
        ? "dark"
        : visualMode && visualMode !== "default"
          ? "light"
          : tplMeta.defaultTheme || "light";
  const accentColor = text(customizations.accentColor) || tplMeta.defaultAccent || "#2563eb";

  const info = profile.personalInfo || {};
  const name = text(info.fullName) || "Your Name";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const headline =
    text(profile.professionalHeadline || info.headline) ||
    "";
  const tagline =
    text(customizations.tagline) ||
    "";
  const about = text(customizations.about) || text(profile.professionalSummary);

  const visible = useMemo(
    () =>
      customizations.visibleSections || [
        "about",
        "experience",
        "education",
        "skills",
        "projects",
        "certifications",
        "testimonials",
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
    () => [
      ...(Array.isArray(profile.measurableAchievements) ? profile.measurableAchievements : []),
      ...(Array.isArray(profile.achievements) ? profile.achievements : []),
    ],
    [profile.measurableAchievements, profile.achievements]
  );
  const testimonials = useMemo(
    () => (Array.isArray(profile.references) ? profile.references : []),
    [profile.references]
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
      ["LinkedIn", safeExternalHref(info.linkedin || social.linkedin)],
      ["GitHub", safeExternalHref(info.github || social.github)],
      ["Website", safeExternalHref(info.portfolio || social.website)],
    ].filter(([, href]) => Boolean(href));

    const seenUrls = new Set();
    return [...wizardLinks, ...legacyLinks].filter(([, href]) => {
      if (seenUrls.has(href)) return false;
      seenUrls.add(href);
      return true;
    });
  }, [info.github, info.linkedin, info.portfolio, profile.portfolioLinks, profile.socialLinks]);

  const featured = text(customizations.featuredProjects)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const baseProjects = useMemo(() => {
    if (!featured.length) return projects;
    const filtered = projects.filter((item) =>
      featured.includes(text(item?.projectName || item?.name || item?.title).toLowerCase())
    );
    return filtered.length ? filtered : projects;
  }, [projects, featured]);

  const getProjectDescription = useCallback((project) => {
    const key = portfolioProjectKey(project);
    return (
      text(customizations.projectCopy?.[key]) ||
      text(project?.description || project?.projectDescription)
    );
  }, [customizations.projectCopy]);

  const projectFilters = useMemo(() => {
    const tags = new Set(["All"]);
    baseProjects.forEach((p) => {
      formatTechTags(p?.technologies || p?.role).slice(0, 3).forEach((t) => tags.add(t));
    });
    return Array.from(tags).slice(0, 6);
  }, [baseProjects]);

  const [activeTech, setActiveTech] = useState("All");
  const [selectedSkill, setSelectedSkill] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [selectedCaseStudy, setSelectedCaseStudy] = useState(null);
  const [drawerFullscreen, setDrawerFullscreen] = useState(false);
  const [contactForm, setContactForm] = useState({ name: "", email: "", message: "" });
  const [contactSent, setContactSent] = useState("");

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    async function loadPhoto() {
      const ref = info.profilePhoto;
      if (!ref || isMiniature) {
        setPhotoUrl("");
        return;
      }
      if (typeof ref === "string" && (ref.startsWith("data:") || ref.startsWith("http"))) {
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
      const corpus = `${proj?.projectName || ""} ${getProjectDescription(proj)} ${
        proj?.technologies || ""
      }`.toLowerCase();
      return corpus.includes(selectedSkill.toLowerCase());
    });
  }, [activeTech, baseProjects, selectedSkill, getProjectDescription]);

  function handleContactSubmit(event) {
    event.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      return;
    }
    setContactSent(`Thank you, ${contactForm.name.trim()}! Your inquiry for ${name} is ready.`);
    setContactForm({ name: "", email: "", message: "" });
  }

  /* ==============================================================
     SHARED REUSABLE SECTIONS (composed differently per architecture)
     ============================================================== */

  const showPhoto = customizations.showPhoto !== false;
  const portraitElement = (
    <div className="wx-pf-portrait">
      {showPhoto && photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt={`${name} portrait`} />
      ) : (
        <span>{initials || "PRO"}</span>
      )}
    </div>
  );

  const navItems = (
    <>
      {show("projects") && baseProjects.length > 0 && <a href="#portfolio-work">Work</a>}
      {show("about") && about && <a href="#portfolio-about">About</a>}
      {show("experience") && experience.length > 0 && <a href="#portfolio-experience">Experience</a>}
      {show("skills") && skills.length > 0 && <a href="#portfolio-skills">Skills</a>}
      {show("contact") && <a href="#portfolio-contact">Contact</a>}
    </>
  );

  function projectImage(item){
    const image=customizations.projectImages?.[portfolioProjectKey(item)]||item.image;
    if(!/^data:image\/(jpeg|png|webp);base64,/.test(image))return null;
    // User-provided, compressed local data URL.
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="folio-project-image" src={image} alt={item.projectName||"Project"}/>;
  }
  const renderProjectsSection = (sectionNumber = "01", headingTitle = "Projects & Case Studies") => {
    if (!show("projects") || baseProjects.length === 0) return null;

    if (arch === "brutalist-poster") {
      return (
        <section id="portfolio-work">
          <div className="wx-pf-section-head">
            <div>
              <span className="wx-pf-kicker">{sectionNumber} / INDEXED WORKS</span>
              <h2>{headingTitle}</h2>
            </div>
            <div className="wx-pf-filter-pills">
              {projectFilters.map((tag) => (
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

          <div className="wx-brutalist-table">
            {filteredProjects.map((item, index) => {
              const title = text(item?.projectName || item?.name || item?.title);
              const role = text(item?.role);
              const description = getProjectDescription(item);
              const techTags = formatTechTags(item?.technologies);
              if (!title && !description) return null;

              return (
                <article className="wx-brutalist-row" key={item.id || index}>
                  {projectImage(item)}<div className="wx-brutalist-idx">{String(index + 1).padStart(2, "0")}</div>
                  <div className="wx-brutalist-main">
                    <h3>{title}</h3>
                    {description && <p>{description}</p>}
                  </div>
                  <div className="wx-brutalist-meta">
                    {role && <strong>{role}</strong>}
                    <span>{techTags.slice(0, 3).join(" · ") || tplMeta.category}</span>
                  </div>
                  <div className="wx-brutalist-action">
                    <button
                      type="button"
                      className="wx-pf-link-btn"
                      onClick={() => setSelectedCaseStudy({ item, index })}
                    >
                      Inspect <ArrowUpRight size={13} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      );
    }

    return (
      <section id="portfolio-work">
        <div className="wx-pf-section-head">
          <div>
            <span className="wx-pf-kicker">{sectionNumber} / SELECTED WORK</span>
            <h2>{headingTitle}</h2>
          </div>

          <div className="wx-pf-filter-pills">
            {selectedSkill && (
              <button
                type="button"
                className="is-active"
                onClick={() => setSelectedSkill("")}
              >
                Skill: {selectedSkill} ×
              </button>
            )}
            {projectFilters.map((tag) => (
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

        <div className="wx-pf-case-grid">
          {filteredProjects.map((item, index) => {
            const title = text(item?.projectName || item?.name || item?.title);
            const role = text(item?.role);
            const description = getProjectDescription(item);
            const techTags = formatTechTags(item?.technologies);
            const projectHref = safeExternalHref(item?.projectUrl);
            if (!title && !description) return null;

            const isLeadPlate =
              index === 0 &&
              filteredProjects.length > 1 &&
              (arch === "cinema-stage" || arch === "magazine-hero" || arch === "bento-dashboard");

            return (
              <article
                className={`wx-pf-case-card ${isLeadPlate ? "is-spotlight" : ""} ${
                  arch === "lookbook-split" ? "is-lookbook-overlay" : ""
                }`}
                key={item.id || index}
              >
                {projectImage(item)}<div className={`wx-pf-case-visual tone-${(index % 3) + 1}`}>
                  <div className="wx-pf-case-visual-top">
                    <span>
                      {arch === "cinema-stage" && (
                        <Film size={11} style={{ display: "inline", marginRight: 4 }} />
                      )}
                      {tplMeta.badge}
                    </span>
                    <span>#{String(index + 1).padStart(2, "0")}</span>
                  </div>
                  <div className="wx-pf-case-visual-title">{title || "Selected Project"}</div>
                  {arch === "lookbook-split" && role && (
                    <span className="wx-lookbook-sub">{role}</span>
                  )}
                </div>

                <div className="wx-pf-case-body">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                    <h3>{title}</h3>
                    {role && (
                      <small style={{ color: "var(--wx-accent)", fontWeight: 700 }}>{role}</small>
                    )}
                  </div>

                  {description && <p>{description}</p>}

                  {techTags.length > 0 && (
                    <div className="wx-pf-tag-row">
                      {techTags.map((tag, idx) => (
                        <span key={`${tag}-${idx}`}>{tag}</span>
                      ))}
                    </div>
                  )}

                  <div className="wx-pf-case-actions">
                    <button
                      type="button"
                      className="wx-pf-link-btn"
                      onClick={() => setSelectedCaseStudy({ item, index })}
                    >
                      <Layers size={13} /> {arch === "cinema-stage" ? "Inspect Reel / Brief" : "Case Study / Lightbox"}
                    </button>

                    {projectHref && (
                      <a
                        href={projectHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="wx-pf-link-btn"
                      >
                        {tplMeta.category === "Web & Software" ? (
                          <><Code2 size={13} /> Demo / Repo</>
                        ) : (
                          <><ExternalLink size={13} /> Live Link</>
                        )}
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  const renderServicesMatrixSection = (sectionNumber = "01") => {
    if (!show("skills") || !skills.length) return null;
    const pillars = skills.map((skill)=>({title:skill,detail:"",tags:[]}));

    return (
      <section id="portfolio-services">
        <div className="wx-pf-section-head">
          <div>
            <span className="wx-pf-kicker">{sectionNumber} / CAPABILITIES</span>
            <h2>Services &amp; Disciplines</h2>
          </div>
        </div>
        <div className="wx-agency-services-grid">
          {pillars.map((pillar, i) => (
            <div className="wx-agency-service-card" key={pillar.title}>
              <span className="wx-agency-num">0{i + 1}</span>
              <h3>{pillar.title}</h3>
              <p>{pillar.detail}</p>
              {pillar.tags.length > 0 && (
                <div className="wx-pf-tag-row" style={{ marginTop: 10 }}>
                  {pillar.tags.map((t) => <span key={t}>{t}</span>)}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderImpactSection = (sectionNumber = "02") => {
    if (!show("testimonials") || (measurable.length === 0 && testimonials.length === 0)) {
      return null;
    }
    return (
      <section id="portfolio-impact">
        <div className="wx-pf-section-head">
          <div>
            <span className="wx-pf-kicker">{sectionNumber} / IMPACT &amp; ENDORSEMENTS</span>
            <h2>Measurable Outcomes &amp; Testimonials</h2>
          </div>
        </div>

        <div className="wx-pf-impact-grid">
          {measurable.slice(0, 4).map((m, idx) => (
            <div className="wx-pf-impact-card" key={m.id || `m-${idx}`}>
              <strong>{text(m.achievementTitle || m.title || m.metric)}</strong>
              {text(m.impact || m.description) && <p>{text(m.impact || m.description)}</p>}
            </div>
          ))}

          {testimonials.slice(0, 3).map((ref, idx) => (
            <div className="wx-pf-impact-card" key={ref.id || `ref-${idx}`}>
              <strong>{text(ref.name || ref.fullName)}</strong>
              <p>
                {[text(ref.title || ref.designation), text(ref.company || ref.organization)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderAboutSection = (sectionNumber = "03") => {
    if (!show("about") || !about) return null;
    return (
      <section id="portfolio-about">
        <div className="wx-pf-about-grid">
          <div>
            <span className="wx-pf-kicker">{sectionNumber} / ABOUT ME</span>
            <h2 style={{ margin: "4px 0 8px" }}>Background &amp; Approach</h2>
            {text(info.location) && (
              <p style={{ fontSize: 13, color: "var(--wx-muted)", display: "flex", alignItems: "center", gap: 6 }}>
                <MapPin size={14} /> {text(info.location)}
              </p>
            )}
          </div>
          <p style={{ margin: 0, fontSize: 14, color: "var(--wx-muted)" }}>{about}</p>
        </div>
      </section>
    );
  };

  const renderSkillsSection = (sectionNumber = "04") => {
    if (!show("skills") || skills.length === 0) return null;
    return (
      <section id="portfolio-skills">
        <div className="wx-pf-section-head">
          <div>
            <span className="wx-pf-kicker">{sectionNumber} / SKILLS MATRIX</span>
            <h2>Core Skills &amp; Tools</h2>
          </div>
          <small style={{ color: "var(--wx-muted)" }}>Click a skill to filter matching work</small>
        </div>

        <div className="wx-pf-skill-grid">
          {skills.map((skill, idx) => {
            const active = selectedSkill === skill;
            return (
              <button
                type="button"
                key={`${skill}-${idx}`}
                onClick={() => setSelectedSkill(active ? "" : skill)}
                className={`wx-pf-skill-chip ${active ? "is-selected" : ""}`}
              >
                <Sparkles size={12} /> {skill}
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  const renderTimelineSection = (sectionNumber = "05") => {
    if (!show("experience") || experience.length === 0) return null;
    return (
      <section id="portfolio-experience">
        <div className="wx-pf-section-head">
          <div>
            <span className="wx-pf-kicker">{sectionNumber} / EXPERIENCE</span>
            <h2>Career Timeline</h2>
          </div>
        </div>

        <div className="wx-pf-timeline">
          {experience.map((item, idx) => {
            const role = text(item?.jobTitle || item?.position);
            const company = text(item?.company || item?.organization);
            const dates = [
              text(item?.startDate),
              item?.isCurrent ? "Present" : text(item?.endDate),
            ]
              .filter(Boolean)
              .join(" – ");
            const lines = [...getList(item?.responsibilities), ...getList(item?.achievements)];
            const desc = text(item?.description);
            if (!role && !company) return null;

            return (
              <div className="wx-pf-timeline-item" key={item.id || idx}>
                <div>
                  {dates && <span style={{ fontSize: 12, color: "var(--wx-accent)", fontWeight: 700 }}>{dates}</span>}
                  {company && <strong style={{ display: "block", fontSize: 14, marginTop: 2 }}>{company}</strong>}
                  {text(item?.location) && <small style={{ color: "var(--wx-muted)" }}>{text(item.location)}</small>}
                </div>
                <div>
                  <h3 style={{ margin: "0 0 6px", fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
                    <Briefcase size={14} /> {role}
                  </h3>
                  {lines.length > 0 ? (
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--wx-muted)" }}>
                      {lines.map((line, i) => <li key={i}>{line}</li>)}
                    </ul>
                  ) : (
                    desc && <p style={{ margin: 0, fontSize: 13, color: "var(--wx-muted)" }}>{desc}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const renderCredentialsSection = () => {
    if (!((show("education") && education.length > 0) || (show("certifications") && certifications.length > 0))) {
      return null;
    }
    return (
      <section id="portfolio-credentials">
        <div className="wx-pf-section-head">
          <div>
            <span className="wx-pf-kicker">CREDENTIALS</span>
            <h2>Education &amp; Certifications</h2>
          </div>
        </div>

        <div className="wx-pf-impact-grid">
          {show("education") &&
            education.map((edu, idx) => (
              <div className="wx-pf-impact-card" key={edu.id || `edu-${idx}`}>
                <strong>
                  {[text(edu.degree), text(edu.fieldOfStudy)].filter(Boolean).join(" — ")}
                </strong>
                <p>{text(edu.institution || edu.school)}</p>
              </div>
            ))}
          {show("certifications") &&
            certifications.map((cert, idx) => (
              <div className="wx-pf-impact-card" key={cert.id || `cert-${idx}`}>
                <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Award size={14} /> {text(cert.certificateName || cert.name)}
                </strong>
                <p>{text(cert.issuingOrganization || cert.issuer)}</p>
              </div>
            ))}
        </div>
      </section>
    );
  };

  const renderContactSection = (sectionNumber = "06") => {
    if (!show("contact")) return null;
    return (
      <section id="portfolio-contact" className="wx-pf-contact-box">
        <div>
          <span className="wx-pf-kicker">{sectionNumber} / GET IN TOUCH</span>
          <h2 style={{ margin: "4px 0 8px" }}>Let&apos;s Collaborate</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--wx-muted)" }}>
            Get in touch about my work.
          </p>

          <div className="wx-pf-contact-links">
            {text(info.email) && (
              <a href={`mailto:${text(info.email)}`}>
                <Mail size={15} /> {text(info.email)}
              </a>
            )}
            {text(info.mobile) && (
              <a href={`tel:${text(info.mobile)}`}>
                <Phone size={15} /> {text(info.mobile)}
              </a>
            )}
            {text(info.location) && (
              <div>
                <MapPin size={15} /> {text(info.location)}
              </div>
            )}
            {links.map(([label, href]) => (
              <a key={`${label}-${href}`} href={href} target="_blank" rel="noopener noreferrer">
                <ArrowUpRight size={15} /> {label}
              </a>
            ))}
          </div>
        </div>

        <form className="wx-pf-contact-form" onSubmit={handleContactSubmit}>
          <input
            type="text"
            required
            value={contactForm.name}
            onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Your Name *"
            aria-label="Your Name"
          />
          <input
            type="email"
            required
            value={contactForm.email}
            onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="Your Email *"
            aria-label="Your Email"
          />
          <textarea
            rows={3}
            required
            value={contactForm.message}
            onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
            placeholder="Tell me about your project or opportunity..."
            aria-label="Message"
          />
          <button type="submit" className="wx-pf-btn-primary">
            <Send size={14} /> Send Inquiry
          </button>
          {contactSent && (
            <div className="wx-pf-form-success" role="status">
              <CheckCircle2 size={14} style={{ display: "inline", marginRight: 6 }} />
              {contactSent}
            </div>
          )}
        </form>
      </section>
    );
  };

  /* ==============================================================
     RENDER ARCHITECTURE-SPECIFIC LAYOUT SHELL + BODY
     ============================================================== */
  function renderArchitecture() {
    // ARCHITECTURE 1: SPLIT SIDEBAR RAIL (Developer Terminal / SaaS Architect / 3D CAD)
    if (arch === "split-sidebar") {
      return (
        <div className="wx-rail-layout">
          <aside className="wx-rail-sidebar">
            <div className="wx-rail-portrait">{portraitElement}</div>
            <span className="wx-pf-kicker">
              <Sparkles size={11} /> {tplMeta.badge}
            </span>
            {tplMeta.layoutStyle === "terminal-bento" && (
              <div className="wx-pf-hero-terminal">$ whoami — {name.toLowerCase().replace(/\s+/g, "_")}</div>
            )}
            <h1>{name}</h1>
            <p className="wx-rail-role">{headline}</p>
            <p className="wx-rail-bio">{tagline}</p>

            <nav className="wx-rail-nav" aria-label="Sidebar portfolio navigation">
              {navItems}
            </nav>

            <div className="wx-pf-metrics-strip" style={{ marginTop: "auto" }}>
              <div><strong>{experience.length}</strong><span>Roles</span></div>
              <div><strong>{baseProjects.length}</strong><span>Works</span></div>
              <div><strong>{skills.length}</strong><span>Skills</span></div>
            </div>

            {show("contact") && (
              <a href="#portfolio-contact" className="wx-pf-btn-primary" style={{ justifyContent: "center", marginTop: 12 }}>
                Get In Touch <ArrowUpRight size={15} />
              </a>
            )}
          </aside>

          <div className="wx-rail-main">
            <div className="wx-pf-body">
              {renderProjectsSection("01", "Featured Builds & Architecture")}
              {renderSkillsSection("02")}
              {renderTimelineSection("03")}
              {renderImpactSection("04")}
              {renderAboutSection("05")}
              {renderCredentialsSection()}
              {renderContactSection("06")}
            </div>
          </div>
        </div>
      );
    }

    // ARCHITECTURE 2: BENTO DASHBOARD (UX Product / AI Lab / Minimalist Bio / Creator)
    if (arch === "bento-dashboard") {
      return (
        <>
          <nav className="wx-pf-nav wx-bento-nav" aria-label="Portfolio navigation">
            <a href="#portfolio-top" className="wx-pf-brand">
              <span className="wx-pf-brand-dot">{initials || "CS"}</span>
              <span>{text(customizations.title) || name}</span>
            </a>
            <div className="wx-pf-nav-links">{navItems}</div>
            {show("contact") && <a href="#portfolio-contact" className="wx-pf-nav-cta">Hire Me</a>}
          </nav>

          <header id="portfolio-top" className="wx-bento-hero-grid">
            <div className="wx-bento-cell wx-bento-intro">
              <span className="wx-pf-kicker"><Sparkles size={12} /> {tplMeta.badge}</span>
              <h1>{name}</h1>
              <p className="wx-pf-hero-role">{headline}</p>
              <p className="wx-pf-hero-intro">{tagline}</p>
              <div className="wx-pf-hero-actions">
                {show("projects") && baseProjects.length > 0 && (
                  <a href="#portfolio-work" className="wx-pf-btn-primary">Explore Work <ArrowUpRight size={15} /></a>
                )}
                {show("contact") && (
                  <a href="#portfolio-contact" className="wx-pf-btn-outline">Collaborate</a>
                )}
              </div>
            </div>

            <div className="wx-bento-cell wx-bento-avatar-cell">
              {portraitElement}
              {text(info.location) && (
                <small style={{ color: "var(--wx-muted)", marginTop: 10, display: "flex", alignItems: "center", gap: 4 }}>
                  <MapPin size={12} /> {text(info.location)}
                </small>
              )}
            </div>

            <div className="wx-bento-cell wx-bento-stats-cell">
              <div><strong>{experience.length}</strong><span>Years / Roles</span></div>
              <div><strong>{baseProjects.length}</strong><span>Projects</span></div>
              <div><strong>{skills.length}</strong><span>Tools</span></div>
            </div>

            <div className="wx-bento-cell wx-bento-skills-cell">
              <span className="wx-pf-kicker">LIVE TOOLKIT</span>
              <div className="wx-pf-skill-grid" style={{ marginTop: 8 }}>
                {skills.slice(0, 10).map((skill, idx) => (
                  <button
                    type="button"
                    key={`${skill}-${idx}`}
                    onClick={() => setSelectedSkill(selectedSkill === skill ? "" : skill)}
                    className={`wx-pf-skill-chip ${selectedSkill === skill ? "is-selected" : ""}`}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>
          </header>

          <div className="wx-pf-body">
            {renderProjectsSection("01", "Selected Case Studies")}
            {renderAboutSection("02")}
            {renderTimelineSection("03")}
            {renderImpactSection("04")}
            {renderCredentialsSection()}
            {renderContactSection("05")}
          </div>
        </>
      );
    }

    // ARCHITECTURE 3: LOOKBOOK SPLIT (Fashion Editorial / Commercial Studio / Stylist)
    if (arch === "lookbook-split") {
      return (
        <>
          <header id="portfolio-top" className="wx-lookbook-hero">
            <div className="wx-lookbook-visual-half">
              {portraitElement}
              <span className="wx-lookbook-tag">{tplMeta.badge}</span>
            </div>

            <div className="wx-lookbook-copy-half">
              <nav className="wx-lookbook-mini-nav" aria-label="Lookbook navigation">
                {navItems}
              </nav>

              <div className="wx-lookbook-headline-wrap">
                <span className="wx-pf-kicker">{text(info.location) || "PORTFOLIO EDITION"}</span>
                <h1>{name}</h1>
                <p className="wx-pf-hero-role">{headline}</p>
                <p className="wx-pf-hero-intro">{tagline}</p>

                {tplMeta.layoutStyle === "editorial-palette" && (
                  <div className="wx-pf-palette-strip" style={{ marginTop: 14 }} aria-hidden="true">
                    <span style={{ background: accentColor }} />
                    <span style={{ background: "#0ea5e9" }} />
                    <span style={{ background: "#1e3a8a" }} />
                    <span style={{ background: "#cbd5e1" }} />
                  </div>
                )}

                <div className="wx-pf-hero-actions">
                  {show("projects") && baseProjects.length > 0 && (
                    <a href="#portfolio-work" className="wx-pf-btn-primary">View Series <ArrowUpRight size={15} /></a>
                  )}
                  {show("contact") && (
                    <a href="#portfolio-contact" className="wx-pf-btn-outline">Booking &amp; Press</a>
                  )}
                </div>
              </div>
            </div>
          </header>

          <div className="wx-pf-body">
            {renderProjectsSection("01", "Editorial Series & Lookbook")}
            {renderAboutSection("02")}
            {renderImpactSection("03")}
            {renderTimelineSection("04")}
            {renderSkillsSection("05")}
            {renderCredentialsSection()}
            {renderContactSection("06")}
          </div>
        </>
      );
    }

    return null;
  }

  function renderFullLayout() {
    if(arch.startsWith("folio-")){
      return <div className="folio-web">
        <header>
          {portraitElement}
          <div>
            <small>{arch==="folio-arcade"?"$ whoami":tplMeta.badge}</small>
            <h1>{name}</h1>
            <h2>{headline}</h2>
            <p>{tagline}</p>
          </div>
          <nav>{navItems}</nav>
        </header>
        <div className="wx-pf-body">
          {renderAboutSection("01")}
          {renderProjectsSection("02")}
          {renderSkillsSection("03")}
          {renderTimelineSection("04")}
          {renderImpactSection("05")}
          {renderCredentialsSection()}
          {renderContactSection("06")}
        </div>
      </div>
    }
    if (arch === "split-sidebar" || arch === "bento-dashboard" || arch === "lookbook-split") {
      return renderArchitecture();
    }

    // ARCHITECTURE 4: MAGAZINE HERO (Centered Museum Statement)
    if (arch === "magazine-hero") {
      return (
        <>
          <nav className="wx-pf-nav wx-mag-nav" aria-label="Exhibition navigation">
            <a href="#portfolio-top" className="wx-pf-brand">
              <span className="wx-pf-brand-dot">{initials || "CS"}</span>
              <span>{text(customizations.title) || name}</span>
            </a>
            <div className="wx-pf-nav-links">{navItems}</div>
            {show("contact") && <a href="#portfolio-contact" className="wx-pf-nav-cta">Inquire</a>}
          </nav>

          <header id="portfolio-top" className="wx-mag-hero">
            <div className="wx-mag-avatar">{portraitElement}</div>
            <span className="wx-pf-kicker"><Sparkles size={12} /> {tplMeta.badge}</span>
            <h1>{name}</h1>
            <p className="wx-pf-hero-role">{headline}</p>
            <p className="wx-mag-intro">{tagline}</p>
            <div className="wx-pf-hero-actions" style={{ justifyContent: "center" }}>
              {show("projects") && baseProjects.length > 0 && (
                <a href="#portfolio-work" className="wx-pf-btn-primary">View Exhibition <ArrowUpRight size={15} /></a>
              )}
              {show("about") && about && (
                <a href="#portfolio-about" className="wx-pf-btn-outline">Artist Statement</a>
              )}
            </div>
          </header>

          <div className="wx-pf-body">
            {renderProjectsSection("01", "Curated Gallery Works")}
            {renderAboutSection("02")}
            {renderSkillsSection("03")}
            {renderTimelineSection("04")}
            {renderImpactSection("05")}
            {renderCredentialsSection()}
            {renderContactSection("06")}
          </div>
        </>
      );
    }

    // ARCHITECTURE 5: CINEMA STAGE (Motion / Film Director / Sound Producer)
    if (arch === "cinema-stage") {
      return (
        <>
          <nav className="wx-pf-nav" aria-label="Cinema navigation">
            <a href="#portfolio-top" className="wx-pf-brand">
              <span className="wx-pf-brand-dot">{initials || "CS"}</span>
              <span>{text(customizations.title) || name}</span>
            </a>
            <div className="wx-pf-nav-links">{navItems}</div>
            {show("contact") && <a href="#portfolio-contact" className="wx-pf-nav-cta">Book Studio</a>}
          </nav>

          <header id="portfolio-top" className="wx-cinema-hero">
            <div className="wx-cinema-stage-card">
              <div>
                <span className="wx-pf-kicker"><Film size={12} /> {tplMeta.badge}</span>
                <h1>{name}</h1>
                <p className="wx-pf-hero-role">{headline}</p>
                <p className="wx-pf-hero-intro">{tagline}</p>
                <div className="wx-pf-hero-actions">
                  {show("projects") && baseProjects.length > 0 && (
                    <a href="#portfolio-work" className="wx-pf-btn-primary">Watch Showcase <ArrowUpRight size={15} /></a>
                  )}
                  {show("contact") && (
                    <a href="#portfolio-contact" className="wx-pf-btn-outline">Commission Work</a>
                  )}
                </div>
              </div>
              <div className="wx-cinema-reel-meta">
                {portraitElement}
                <div className="wx-pf-metrics-strip" style={{ width: "100%" }}>
                  <div><strong>{baseProjects.length}</strong><span>Reels</span></div>
                  <div><strong>{experience.length}</strong><span>Credits</span></div>
                  <div><strong>{skills.length}</strong><span>Tools</span></div>
                </div>
              </div>
            </div>
          </header>

          <div className="wx-pf-body">
            {renderProjectsSection("01", "Featured Reels & Productions")}
            {renderSkillsSection("02")}
            {renderTimelineSection("03")}
            {renderImpactSection("04")}
            {renderAboutSection("05")}
            {renderCredentialsSection()}
            {renderContactSection("06")}
          </div>
        </>
      );
    }

    // ARCHITECTURE 6: BRUTALIST POSTER / SWISS ARCHITECTURAL GRID
    if (arch === "brutalist-poster") {
      return (
        <>
          <nav className="wx-pf-nav wx-brutalist-nav" aria-label="Portfolio navigation">
            <a href="#portfolio-top" className="wx-pf-brand">
              <span className="wx-pf-brand-dot">{initials || "CS"}</span>
              <span>{text(customizations.title) || name}</span>
            </a>
            <div className="wx-pf-nav-links">{navItems}</div>
            {show("contact") && <a href="#portfolio-contact" className="wx-pf-nav-cta">Inquire</a>}
          </nav>

          <header id="portfolio-top" className="wx-brutalist-hero">
            <div className="wx-brutalist-hero-left">
              <span className="wx-pf-kicker">{tplMeta.badge}</span>
              <h1>{name}</h1>
              <p className="wx-pf-hero-role">{headline}</p>
            </div>
            <div className="wx-brutalist-hero-right">
              <p>{tagline}</p>
              {tplMeta.layoutStyle === "editorial-palette" && (
                <div className="wx-pf-palette-strip" style={{ margin: "12px 0" }} aria-hidden="true">
                  <span style={{ background: accentColor }} />
                  <span style={{ background: "#0ea5e9" }} />
                  <span style={{ background: "#1e3a8a" }} />
                  <span style={{ background: "#cbd5e1" }} />
                </div>
              )}
              <div className="wx-pf-hero-actions">
                {show("projects") && baseProjects.length > 0 && (
                  <a href="#portfolio-work" className="wx-pf-btn-primary">View Index <ArrowUpRight size={15} /></a>
                )}
                {show("contact") && (
                  <a href="#portfolio-contact" className="wx-pf-btn-outline">Contact</a>
                )}
              </div>
            </div>
          </header>

          <div className="wx-pf-body">
            {renderProjectsSection("01", "Selected Works & Specs")}
            {renderAboutSection("02")}
            {renderSkillsSection("03")}
            {renderTimelineSection("04")}
            {renderImpactSection("05")}
            {renderCredentialsSection()}
            {renderContactSection("06")}
          </div>
        </>
      );
    }

    // ARCHITECTURE 7: EXECUTIVE TIMELINE FIRST (Executive / Marketing ROI / Editorial Bylines)
    if (arch === "timeline-executive") {
      return (
        <>
          <nav className="wx-pf-nav" aria-label="Executive navigation">
            <a href="#portfolio-top" className="wx-pf-brand">
              <span className="wx-pf-brand-dot">{initials || "CS"}</span>
              <span>{text(customizations.title) || name}</span>
            </a>
            <div className="wx-pf-nav-links">{navItems}</div>
            {!isMiniature && (
              <Link href="/candidate/resume" className="wx-pf-nav-cta">
                <FileText size={13} style={{ display: "inline", marginRight: 4 }} /> Resume
              </Link>
            )}
          </nav>

          <header id="portfolio-top" className="wx-pf-hero wx-exec-banner">
            <div className="wx-pf-hero-inner">
              <div>
                <span className="wx-pf-kicker"><Sparkles size={12} /> {tplMeta.badge}</span>
                <h1>{name}</h1>
                <p className="wx-pf-hero-role">{headline}</p>
                <p className="wx-pf-hero-intro">{tagline}</p>
                <div className="wx-pf-hero-actions">
                  {show("experience") && experience.length > 0 && (
                    <a href="#portfolio-experience" className="wx-pf-btn-primary">Career Record <ArrowUpRight size={15} /></a>
                  )}
                  {show("contact") && (
                    <a href="#portfolio-contact" className="wx-pf-btn-outline">Executive Inquiry</a>
                  )}
                </div>
              </div>
              <div className="wx-pf-hero-card">
                {portraitElement}
                <div className="wx-pf-metrics-strip">
                  <div><strong>{experience.length}</strong><span>Roles</span></div>
                  <div><strong>{measurable.length + testimonials.length || baseProjects.length}</strong><span>Outcomes</span></div>
                  <div><strong>{certifications.length}</strong><span>Credentials</span></div>
                </div>
              </div>
            </div>
          </header>

          <div className="wx-pf-body">
            {renderImpactSection("01")}
            {renderTimelineSection("02")}
            {renderProjectsSection("03", "Key Initiatives & Case Studies")}
            {renderAboutSection("04")}
            {renderSkillsSection("05")}
            {renderCredentialsSection()}
            {renderContactSection("06")}
          </div>
        </>
      );
    }

    // ARCHITECTURE 8: AGENCY SHOWCASE (Services-First Freelancer / Interior / Atelier)
    return (
      <>
        <nav className="wx-pf-nav" aria-label="Studio navigation">
          <a href="#portfolio-top" className="wx-pf-brand">
            <span className="wx-pf-brand-dot">{initials || "CS"}</span>
            <span>{text(customizations.title) || name}</span>
          </a>
          <div className="wx-pf-nav-links">{navItems}</div>
          {show("contact") && <a href="#portfolio-contact" className="wx-pf-nav-cta">Book Discovery</a>}
        </nav>

        <header id="portfolio-top" className="wx-pf-hero">
          <div className="wx-pf-hero-inner">
            <div>
              <span className="wx-pf-kicker"><Sparkles size={12} /> {tplMeta.badge}</span>
              <h1>{name}</h1>
              <p className="wx-pf-hero-role">{headline}</p>
              <p className="wx-pf-hero-intro">{tagline}</p>
              <div className="wx-pf-hero-actions">
                {show("contact") && (
                  <a href="#portfolio-contact" className="wx-pf-btn-primary">Start a Project <ArrowUpRight size={15} /></a>
                )}
                {show("projects") && baseProjects.length > 0 && (
                  <a href="#portfolio-work" className="wx-pf-btn-outline">Client Work</a>
                )}
              </div>
            </div>

            <div className="wx-pf-hero-card">
              {portraitElement}
              {(tplMeta.layoutStyle === "editorial-palette" || tplMeta.layoutStyle === "atelier-ivory") && (
                <div className="wx-pf-palette-strip" aria-hidden="true">
                  <span style={{ background: accentColor }} />
                  <span style={{ background: "#0ea5e9" }} />
                  <span style={{ background: "#1e3a8a" }} />
                  <span style={{ background: "#cbd5e1" }} />
                </div>
              )}
              <div className="wx-pf-metrics-strip">
                <div><strong>{baseProjects.length}</strong><span>Client Works</span></div>
                <div><strong>{skills.length}</strong><span>Capabilities</span></div>
                <div><strong>{experience.length}</strong><span>Roles</span></div>
              </div>
            </div>
          </div>
        </header>

        <div className="wx-pf-body">
          {renderServicesMatrixSection("01")}
          {renderProjectsSection("02", "Selected Studio Work")}
          {renderImpactSection("03")}
          {renderAboutSection("04")}
          {renderTimelineSection("05")}
          {renderCredentialsSection()}
          {renderContactSection("06")}
        </div>
      </>
    );
  }

  const sectionKeys={work:"projects",about:"about",services:"skills",skills:"skills",experience:"experience",impact:"testimonials",credentials:"education",contact:"contact"};
  const order=customizations.sectionOrder||[];
  function position(key){const n=order.indexOf(sectionKeys[key]);return n<0?order.length:n}
  return (
    <article
      className={`wx-pf-site wx-arch-${arch} wx-style-${tplMeta.layoutStyle} ${
        visualMode ? `wx-mode-${visualMode}` : ""
      } ${themeMode === "dark" ? "is-dark" : ""} ${isLiveSite ? "is-live-site" : ""} ${
        isMiniature ? "cs-portfolio-is-miniature" : ""
      } ${viewport === "mobile" ? "is-mobile-forced" : ""}`}
      data-animations={customizations.animations === false ? "off" : "on"}
      style={{
        ...Object.fromEntries(Object.keys(sectionKeys).map(key=>["--order-"+key,position(key)])),
        "--wx-accent": accentColor,
        "--wx-radius": customizations.cardRadius || "14px",
        fontFamily:
          customizations.fontStyle === "serif"
            ? 'Georgia, "Times New Roman", serif'
            : customizations.fontStyle === "mono"
              ? '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace'
              : undefined,
      }}
    >
      {renderFullLayout()}
      {customizations.extraBody&&<section className="folio-extra"><h2>{customizations.extraTitle}</h2><p>{customizations.extraBody}</p></section>}

      {/* Lightbox / Case Study Modal */}
      {selectedCaseStudy && (
        <div
          className="cs-pf-drawer-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              if (drawerFullscreen) setDrawerFullscreen(false);
              else setSelectedCaseStudy(null);
            }
          }}
        >
          <div
            className={`cs-pf-drawer-card ${drawerFullscreen ? "cs-modal-fullscreen" : ""}`}
            role="dialog"
            aria-modal="true"
          >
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
                  <p>Role: {text(selectedCaseStudy.item.role)}</p>
                )}
              </div>

              <div className="cs-modal-header-actions">
                <button
                  type="button"
                  onClick={() => setDrawerFullscreen((v) => !v)}
                  aria-label={drawerFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                >
                  {drawerFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerFullscreen(false);
                    setSelectedCaseStudy(null);
                  }}
                  aria-label="Close case study"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className="cs-pf-drawer-body">
              <div className="wx-pf-drawer-grid">
                <div className="wx-pf-drawer-panel">
                  <span className="wx-pf-drawer-label">Problem &amp; Project Brief</span>
                  <p>
                    {text(
                      getProjectDescription(selectedCaseStudy.item)
                    ) || "Project details summarized from approved Master Profile."}
                  </p>
                </div>

                <div className="wx-pf-drawer-panel">
                  <span className="wx-pf-drawer-label">Role &amp; Architecture</span>
                  <p>
                    {text(selectedCaseStudy.item?.role)
                      ? `Led execution as ${text(selectedCaseStudy.item.role)}.`
                      : ""}
                  </p>
                  {text(selectedCaseStudy.item?.outcome || selectedCaseStudy.item?.impact) && (
                    <p style={{ marginTop: 8, fontWeight: 600, color: "var(--wx-accent)" }}>
                      Outcome: {text(selectedCaseStudy.item.outcome || selectedCaseStudy.item.impact)}
                    </p>
                  )}
                </div>
              </div>

              {formatTechTags(selectedCaseStudy.item?.technologies).length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <span className="wx-pf-drawer-label">Tech Stack &amp; Tools</span>
                  <div className="wx-pf-tag-row" style={{ marginTop: 6 }}>
                    {formatTechTags(selectedCaseStudy.item?.technologies).map((t, idx) => (
                      <span key={idx}>{t}</span>
                    ))}
                  </div>
                </div>
              )}

              <div className="wx-pf-drawer-links">
                {safeExternalHref(selectedCaseStudy.item?.projectUrl) && (
                  <a
                    href={safeExternalHref(selectedCaseStudy.item?.projectUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wx-pf-btn-primary"
                  >
                    Open Live Project <ExternalLink size={15} />
                  </a>
                )}
                {safeExternalHref(selectedCaseStudy.item?.githubUrl || selectedCaseStudy.item?.repoUrl) && (
                  <a
                    href={safeExternalHref(
                      selectedCaseStudy.item?.githubUrl || selectedCaseStudy.item?.repoUrl
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wx-pf-btn-outline"
                  >
                    <Code2 size={15} /> Source Repository
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
