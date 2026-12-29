"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  MapPin,
  Maximize2,
  Minimize2,
  Phone,
  Send,
  X,
} from "lucide-react";

import {
  getPortfolioTemplateMeta,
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

function fmtIndex(idx) {
  return String(idx + 1).padStart(2, "0");
}

function fmtDateRange(item) {
  const start = text(item?.startDate);
  const end = item?.isCurrent ? "Present" : text(item?.endDate);
  if (start && end) return `${start} — ${end}`;
  return start || end || "";
}

export default function PortfolioPreview({
  profile = {},
  template = "swiss-grid",
  customizations = {},
  isLiveSite = false,
  isMiniature = false,
  viewport = "desktop",
}) {
  const resolvedTplId = resolvePortfolioTemplateId(template);
  const tplMeta = getPortfolioTemplateMeta(resolvedTplId);

  const themeMode =
    customizations.themeMode && customizations.themeMode !== "default"
      ? customizations.themeMode
      : tplMeta.defaultTheme || "light";
  const accentColor = text(customizations.accentColor) || tplMeta.defaultAccent || "#2563eb";
  const fontStyle = text(customizations.fontStyle) || tplMeta.fontFamily || "sans";

  const info = profile.personalInfo || {};
  const name = text(info.fullName) || "Your Name";
  const headline = text(customizations.tagline) || text(profile.professionalHeadline || info.headline);
  const about = text(customizations.about) || text(profile.professionalSummary);
  const location = [text(info.city), text(info.country)].filter(Boolean).join(", ") || text(info.location);
  const email = customizations.showEmail !== false ? text(info.email) : "";
  const phone = customizations.showPhone === true ? text(info.mobile || info.phone) : "";
  const availability = text(customizations.availabilityStatus);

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
    () => (Array.isArray(profile.workExperience) ? profile.workExperience : []).filter((w) => !w?.isDeleted && (w?.jobTitle || w?.company)),
    [profile.workExperience]
  );
  const education = useMemo(
    () => (Array.isArray(profile.education) ? profile.education : []).filter((e) => !e?.isDeleted && (e?.degree || e?.institution)),
    [profile.education]
  );
  const projects = useMemo(
    () => (Array.isArray(profile.projects) ? profile.projects : []).filter((p) => !p?.isDeleted && (p?.projectName || p?.name || p?.title)),
    [profile.projects]
  );
  const certifications = useMemo(
    () => (Array.isArray(profile.certifications) ? profile.certifications : []).filter((c) => !c?.isDeleted && (c?.certificateName || c?.name)),
    [profile.certifications]
  );
  const publications = useMemo(
    () => (Array.isArray(profile.publicationsResearch) ? profile.publicationsResearch : []).filter((p) => !p?.isDeleted && (p?.title || p?.publicationName)),
    [profile.publicationsResearch]
  );
  const achievements = useMemo(
    () => [
      ...(Array.isArray(profile.measurableAchievements) ? profile.measurableAchievements : []),
      ...(Array.isArray(profile.achievements) ? profile.achievements : []),
    ].filter((a) => !a?.isDeleted && (typeof a === "string" ? a.trim() : a?.title || a?.description)),
    [profile.measurableAchievements, profile.achievements]
  );
  const testimonials = useMemo(
    () => (Array.isArray(profile.references) ? profile.references : []).filter((r) => !r?.isDeleted && (r?.name || r?.quote || r?.referenceText)),
    [profile.references]
  );
  const languages = useMemo(
    () => (Array.isArray(profile.languages) ? profile.languages : []).map(recordName).filter(Boolean),
    [profile.languages]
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
            text(item?.customPlatform || item?.platform || "Link"),
            safeExternalHref(item?.url),
          ])
          .filter(([, href]) => Boolean(href))
      : [];
    const legacyLinks = [
      ["GitHub", safeExternalHref(info.github || social.github)],
      ["LinkedIn", safeExternalHref(info.linkedin || social.linkedin)],
      ["Website", safeExternalHref(info.portfolio || social.website)],
    ].filter(([, href]) => Boolean(href));
    const seen = new Set();
    return [...wizardLinks, ...legacyLinks].filter(([, href]) => {
      if (seen.has(href)) return false;
      seen.add(href);
      return true;
    });
  }, [info.github, info.linkedin, info.portfolio, profile.portfolioLinks, profile.socialLinks]);

  const featuredFilter = text(customizations.featuredProjects)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const baseProjects = useMemo(() => {
    if (!featuredFilter.length) return projects;
    const matched = projects.filter((item) =>
      featuredFilter.includes(text(item?.projectName || item?.name || item?.title).toLowerCase())
    );
    return matched.length ? matched : projects;
  }, [projects, featuredFilter]);

  const getProjectDesc = useCallback(
    (project) => {
      const key = portfolioProjectKey(project);
      return text(customizations.projectCopy?.[key]) || text(project?.description || project?.projectDescription);
    },
    [customizations.projectCopy]
  );

  const getProjectImg = useCallback(
    (project) => {
      const key = portfolioProjectKey(project);
      const candidate = text(customizations.projectImages?.[key]) || text(project?.imageUrl || project?.coverImage);
      return safeExternalHref(candidate) || (candidate.startsWith("data:image/") ? candidate : "");
    },
    [customizations.projectImages]
  );

  const [activeTag, setActiveTag] = useState("All");
  const [carouselIdx, setCarouselIdx] = useState(0);
  const touchStartX = useRef(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [selectedCaseStudy, setSelectedCaseStudy] = useState(null);
  const [drawerFullscreen, setDrawerFullscreen] = useState(false);
  const [contactForm, setContactForm] = useState({ name: "", email: "", message: "" });
  const [contactSent, setContactSent] = useState("");

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    async function loadPhoto() {
      const ref =
        customizations.portfolioPhoto !== undefined
          ? customizations.portfolioPhoto
          : info.profilePhoto;
      if (!ref || customizations.showPhoto === false || isMiniature) {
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
  }, [info.profilePhoto, customizations.portfolioPhoto, customizations.showPhoto, isMiniature]);

  const projectTags = useMemo(() => {
    const set = new Set(["All"]);
    baseProjects.forEach((p) => {
      formatTechTags(p?.technologies || p?.role).slice(0, 2).forEach((t) => set.add(t));
    });
    return Array.from(set).slice(0, 6);
  }, [baseProjects]);

  const filteredProjects = useMemo(() => {
    if (activeTag === "All") return baseProjects;
    return baseProjects.filter((p) => {
      const tags = formatTechTags(p?.technologies || p?.role).map((t) => t.toLowerCase());
      return tags.includes(activeTag.toLowerCase());
    });
  }, [baseProjects, activeTag]);

  const safeCarouselIdx = baseProjects.length ? ((carouselIdx % baseProjects.length) + baseProjects.length) % baseProjects.length : 0;

  useEffect(() => {
    if (!selectedCaseStudy) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setDrawerFullscreen(false);
        setSelectedCaseStudy(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedCaseStudy]);

  function openProject(project) {
    if (isMiniature) return;
    setSelectedCaseStudy(project);
  }

  function handleContactSubmit(e) {
    e.preventDefault();
    if (isMiniature) return;
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) return;
    setContactSent(`Message prepared for ${name}.`);
    setContactForm({ name: "", email: "", message: "" });
  }

  const rootClasses = [
    "wx-pf-site",
    `cs-tpl-${resolvedTplId}`,
    `cs-font-${fontStyle}`,
    themeMode === "dark" ? "is-dark" : "is-light",
    isLiveSite ? "is-live-site" : "",
    isMiniature ? "is-miniature" : "",
    viewport === "mobile" ? "is-mobile" : viewport === "tablet" ? "is-tablet" : "is-desktop",
  ]
    .filter(Boolean)
    .join(" ");

  const renderContactForm = (compact = false) =>
    !isMiniature && (
      <form className={`cs-pf-form ${compact ? "is-compact" : ""}`} onSubmit={handleContactSubmit}>
        <div className="cs-pf-form-row">
          <input
            type="text"
            placeholder="Your name"
            aria-label="Your name"
            value={contactForm.name}
            onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <input
            type="email"
            placeholder="Your email"
            aria-label="Your email"
            value={contactForm.email}
            onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
            required
          />
        </div>
        <textarea
          rows={compact ? 2 : 3}
          placeholder={`Write a message to ${name}...`}
          aria-label="Message"
          value={contactForm.message}
          onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
          required
        />
        <button type="submit" className="cs-pf-btn-primary">
          <Send size={14} /> Send inquiry
        </button>
        {contactSent && <p className="cs-pf-form-status" role="status">{contactSent}</p>}
      </form>
    );

  const renderSocialLinks = () =>
    links.length > 0 && (
      <div className="cs-pf-social-row">
        {links.map(([label, href]) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="cs-pf-social-link">
            <span>{label}</span>
            <ArrowUpRight size={13} />
          </a>
        ))}
      </div>
    );

  /* ============================================================================
     TEMPLATE 01: SWISS GRID
     ============================================================================ */
  const renderSwissGrid = () => {
    let sectionIdx = 0;
    const nextSecNum = () => {
      sectionIdx += 1;
      return fmtIndex(sectionIdx - 1);
    };
    const showProjects = show("projects") && baseProjects.length > 0;
    const showExp = show("experience") && experience.length > 0;
    const showEdu = show("education") && education.length > 0;
    const projectsNum = showProjects ? nextSecNum() : "";
    const expNum = showExp ? nextSecNum() : "";
    const eduNum = showEdu ? nextSecNum() : "";

    return (
      <div className="cs-swiss-wrap">
        <header className="cs-swiss-nav">
          <span className="cs-swiss-mark">{name}</span>
          <nav aria-label="Portfolio sections">
            {showProjects && <a href="#projects">Projects</a>}
            {show("about") && about && <a href="#about">About</a>}
            {showExp && <a href="#experience">Experience</a>}
            {show("contact") && <a href="#contact">Contact</a>}
          </nav>
        </header>

        <section className="cs-swiss-hero">
          <div className="cs-swiss-hero-meta">
            <span className="cs-swiss-kicker">00 / PORTFOLIO</span>
            {location && <span>{location}</span>}
          </div>
          <h1>{headline || name}</h1>
          {about && show("about") && <p id="about" className="cs-swiss-lead">{about}</p>}
        </section>

        {showProjects && (
          <section id="projects" className="cs-swiss-section">
            <div className="cs-swiss-sec-head">
              <span>{projectsNum}</span>
              <h2>Selected Work</h2>
            </div>
            <div className="cs-swiss-index">
              {baseProjects.map((proj, idx) => {
                const title = text(proj.projectName || proj.name || proj.title);
                const desc = getProjectDesc(proj);
                const tags = formatTechTags(proj.technologies || proj.role);
                return (
                  <article key={portfolioProjectKey(proj) || idx} className="cs-swiss-row" onClick={() => openProject(proj)}>
                    <span className="cs-swiss-num">{fmtIndex(idx)}</span>
                    <div className="cs-swiss-row-main">
                      <h3>{title}</h3>
                      {desc && <p>{desc}</p>}
                    </div>
                    <div className="cs-swiss-row-meta">
                      {tags.slice(0, 3).map((t) => <span key={t}>{t}</span>)}
                    </div>
                    {!isMiniature && <ArrowUpRight size={18} className="cs-swiss-arrow" />}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {showExp || showEdu ? (
          <section id="experience" className="cs-swiss-section cs-swiss-cols">
            {showExp && (
              <div>
                <div className="cs-swiss-sec-head">
                  <span>{expNum}</span>
                  <h2>Experience</h2>
                </div>
                <div className="cs-swiss-list">
                  {experience.map((exp, idx) => {
                    const range = fmtDateRange(exp);
                    return (
                      <div key={exp.id || idx} className="cs-swiss-item">
                        {range && <small>{range}</small>}
                        <strong>{text(exp.jobTitle)}</strong>
                        <span>{text(exp.company)}</span>
                        {getList(exp.responsibilities || exp.description)[0] && (
                          <p>{getList(exp.responsibilities || exp.description)[0]}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <div>
              {showEdu && (
                <>
                  <div className="cs-swiss-sec-head">
                    <span>{eduNum}</span>
                    <h2>Education</h2>
                  </div>
                  <div className="cs-swiss-list">
                    {education.map((edu, idx) => {
                      const eduDate = text(edu.graduationYear || edu.endDate);
                      return (
                        <div key={edu.id || idx} className="cs-swiss-item">
                          {eduDate && <small>{eduDate}</small>}
                          <strong>{text(edu.degree)}</strong>
                          <span>{text(edu.institution)}</span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
              {show("skills") && skills.length > 0 && (
                <div className="cs-swiss-skills">
                  <h3>Skills</h3>
                  <div className="cs-pf-drawer-tags">
                    {skills.map((skill) => (
                      <span key={skill}>{skill}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : null}

        {show("contact") && (
          <footer id="contact" className="cs-swiss-footer">
            <div>
              <span className="cs-swiss-kicker">CONTACT</span>
              <h2>{name}</h2>
              <div className="cs-pf-contact-line">
                {email && <a href={`mailto:${email}`}>{email}</a>}
                {phone && <span>{phone}</span>}
                {location && <span>{location}</span>}
              </div>
              {renderSocialLinks()}
            </div>
            {renderContactForm(true)}
          </footer>
        )}
      </div>
    );
  };

  /* ============================================================================
     TEMPLATE 02: EDITORIAL AUTHOR
     ============================================================================ */
  const renderEditorialAuthor = () => (
    <div className="cs-ed-wrap">
      <header className="cs-ed-masthead">
        <div className="cs-ed-pub-line">
          <span>{location || "Independent Monograph"}</span>
          <span>{headline || "Essays & Research"}</span>
        </div>
        <h1>{name}</h1>
        <nav aria-label="Publication sections">
          {show("about") && about && <a href="#biography">Biography</a>}
          {show("projects") && (baseProjects.length > 0 || publications.length > 0) && <a href="#publications">Publications &amp; Work</a>}
          {show("experience") && experience.length > 0 && <a href="#background">Background</a>}
          {show("contact") && <a href="#correspondence">Correspondence</a>}
        </nav>
      </header>

      <main className="cs-ed-column">
        {show("about") && about && (
          <section id="biography" className="cs-ed-bio">
            {photoUrl && <img src={photoUrl} alt={name} className="cs-ed-portrait" onError={() => setPhotoUrl("")} />}
            <p className="cs-ed-dropcap">{about}</p>
          </section>
        )}

        {show("projects") && (publications.length > 0 || baseProjects.length > 0) && (
          <section id="publications" className="cs-ed-section">
            <h2>{publications.length > 0 ? "Featured Publications & Articles" : "Selected Works"}</h2>
            <div className="cs-ed-articles">
              {(publications.length > 0 ? publications : baseProjects).map((item, idx) => {
                const title = text(item.title || item.publicationName || item.projectName || item.name);
                const desc = text(item.abstract || item.description || item.projectDescription) || getProjectDesc(item);
                const meta = text(item.journal || item.publisher || item.role || item.year || item.technologies);
                return (
                  <article key={item.id || idx} className="cs-ed-article" onClick={() => !publications.length && openProject(item)}>
                    {meta && <span className="cs-ed-meta">{meta}</span>}
                    <h3>{title}</h3>
                    {desc && <p>{desc}</p>}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {show("experience") && experience.length > 0 && (
          <section id="background" className="cs-ed-section">
            <h2>Appointments &amp; Background</h2>
            {experience.map((exp, idx) => (
              <div key={exp.id || idx} className="cs-ed-entry">
                <div className="cs-ed-entry-head">
                  <strong>{text(exp.jobTitle)}</strong>
                  <span>{fmtDateRange(exp)}</span>
                </div>
                <div className="cs-ed-org">{text(exp.company)}</div>
                {getList(exp.responsibilities || exp.description).slice(0, 2).map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            ))}
          </section>
        )}

        {((show("education") && education.length > 0) || achievements.length > 0 || (show("certifications") && certifications.length > 0)) && (
          <section className="cs-ed-section">
            <h2>Academic Credentials &amp; Recognition</h2>
            {education.map((edu, idx) => (
              <div key={edu.id || idx} className="cs-ed-entry">
                <div className="cs-ed-entry-head">
                  <strong>{text(edu.degree)}</strong>
                  <span>{text(edu.graduationYear || edu.endDate)}</span>
                </div>
                <div className="cs-ed-org">{text(edu.institution)}</div>
              </div>
            ))}
            {achievements.map((ach, idx) => (
              <p key={idx} className="cs-ed-note">• {typeof ach === "string" ? ach : text(ach.title || ach.description)}</p>
            ))}
            {certifications.map((cert, idx) => (
              <p key={cert.id || idx} className="cs-ed-note">
                • {text(cert.certificateName || cert.name)} {cert.issuingOrganization ? `— ${text(cert.issuingOrganization)}` : ""}
              </p>
            ))}
          </section>
        )}

        {show("testimonials") && testimonials.length > 0 && (
          <section className="cs-ed-section">
            <h2>Endorsements</h2>
            {testimonials.map((t, idx) => (
              <blockquote key={t.id || idx} className="cs-ed-quote">
                <p>“{text(t.quote || t.referenceText || t.relationship)}”</p>
                <cite>— {text(t.name)}{t.title ? `, ${text(t.title)}` : ""}</cite>
              </blockquote>
            ))}
          </section>
        )}

        {show("contact") && (
          <footer id="correspondence" className="cs-ed-footer">
            <h2>Correspondence</h2>
            <p className="cs-ed-contact-meta">
              {[email, phone, location].filter(Boolean).join(" · ")}
            </p>
            {renderSocialLinks()}
            {renderContactForm(true)}
          </footer>
        )}
      </main>
    </div>
  );

  /* ============================================================================
     TEMPLATE 03: STUDIO TIMELINE
     ============================================================================ */
  const renderStudioTimeline = () => (
    <div className="cs-st-wrap">
      <header className="cs-st-header">
        <span className="cs-st-brand">{name}</span>
        <nav aria-label="Studio navigation">
          {show("experience") && experience.length > 0 && <a href="#timeline">01 Timeline</a>}
          {show("projects") && baseProjects.length > 0 && <a href="#cases">02 Case Studies</a>}
          {show("contact") && <a href="#studio-contact">03 Contact</a>}
        </nav>
      </header>

      <section className="cs-st-hero">
        <span className="cs-st-eyebrow">{headline || "Practice & Strategy"}</span>
        <h1>{about || `${name} — ${headline || "Structured execution and measurable outcomes."}`}</h1>
        <div className="cs-st-hero-meta">
          {location && <span><MapPin size={14} /> {location}</span>}
          {languages.length > 0 && <span>Languages: {languages.join(", ")}</span>}
        </div>
      </section>

      {show("experience") && experience.length > 0 && (
        <section id="timeline" className="cs-st-section">
          <div className="cs-st-sec-title">
            <span>01</span>
            <h2>Experience Timeline</h2>
          </div>
          <div className="cs-st-timeline">
            {experience.map((exp, idx) => (
              <div key={exp.id || idx} className="cs-st-tl-item">
                <div className="cs-st-tl-date">{fmtDateRange(exp) || fmtIndex(idx)}</div>
                <div className="cs-st-tl-body">
                  <h3>{text(exp.jobTitle)}</h3>
                  <strong>{text(exp.company)}</strong>
                  <ul>
                    {getList(exp.responsibilities || exp.description).slice(0, 3).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {show("projects") && baseProjects.length > 0 && (
        <section id="cases" className="cs-st-section">
          <div className="cs-st-sec-title">
            <span>02</span>
            <h2>Case Studies</h2>
          </div>
          <div className="cs-st-cases">
            {baseProjects.map((proj, idx) => (
              <article key={portfolioProjectKey(proj) || idx} className="cs-st-case" onClick={() => openProject(proj)}>
                <div className="cs-st-case-top">
                  <span className="cs-st-case-num">CASE {fmtIndex(idx)}</span>
                  {proj.role && <span className="cs-st-case-role">{text(proj.role)}</span>}
                </div>
                <h3>{text(proj.projectName || proj.name || proj.title)}</h3>
                {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
                <div className="cs-st-tags">
                  {formatTechTags(proj.technologies).slice(0, 4).map((t) => <span key={t}>{t}</span>)}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {((show("education") && education.length > 0) || (show("skills") && skills.length > 0)) && (
        <section className="cs-st-section cs-st-two-col">
          {show("education") && education.length > 0 && (
            <div>
              <div className="cs-st-sec-title"><span>03</span><h2>Education</h2></div>
              {education.map((edu, idx) => (
                <div key={edu.id || idx} className="cs-st-edu">
                  <strong>{text(edu.degree)}</strong>
                  <span>{text(edu.institution)} {edu.graduationYear || edu.endDate ? `· ${text(edu.graduationYear || edu.endDate)}` : ""}</span>
                </div>
              ))}
            </div>
          )}
          {show("skills") && skills.length > 0 && (
            <div>
              <div className="cs-st-sec-title"><span>04</span><h2>Core Capabilities</h2></div>
              <div className="cs-st-tags">
                {skills.map((sk) => <span key={sk}>{sk}</span>)}
              </div>
            </div>
          )}
        </section>
      )}

      {show("contact") && (
        <footer id="studio-contact" className="cs-st-footer">
          <div>
            <h2>Start a conversation</h2>
            <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderSocialLinks()}
          </div>
          {renderContactForm(true)}
        </footer>
      )}
    </div>
  );

  /* ============================================================================
     TEMPLATE 04: PHOTO-LED INDEX
     ============================================================================ */
  const renderPhotoLedIndex = () => (
    <div className="cs-ph-wrap">
      <aside className="cs-ph-sidebar">
        <div>
          {photoUrl && <img src={photoUrl} alt={name} className="cs-ph-avatar" onError={() => setPhotoUrl("")} />}
          <h1>{name}</h1>
          {headline && <p className="cs-ph-role">{headline}</p>}
          {show("about") && about && <p className="cs-ph-bio">{about}</p>}
        </div>
        <nav className="cs-ph-nav" aria-label="Gallery navigation">
          {show("projects") && baseProjects.length > 0 && <a href="#gallery">Visual Index ({baseProjects.length})</a>}
          {show("experience") && experience.length > 0 && <a href="#exhibitions">Experience</a>}
          {show("contact") && <a href="#inquire">Contact</a>}
        </nav>
        {show("contact") && (
          <div className="cs-ph-side-contact">
            {location && <span>{location}</span>}
            {email && <a href={`mailto:${email}`}>{email}</a>}
            {renderSocialLinks()}
          </div>
        )}
      </aside>

      <main className="cs-ph-main">
        {show("projects") && baseProjects.length > 0 && (
          <section id="gallery" className="cs-ph-grid">
            {baseProjects.map((proj, idx) => {
              const title = text(proj.projectName || proj.name || proj.title);
              const img = getProjectImg(proj);
              const desc = getProjectDesc(proj);
              return (
                <article key={portfolioProjectKey(proj) || idx} className="cs-ph-card" onClick={() => openProject(proj)}>
                  <div className="cs-ph-media">
                    {img ? (
                      <img src={img} alt={title} />
                    ) : (
                      <div className="cs-ph-typo-cover">
                        <span>{fmtIndex(idx)}</span>
                        <strong>{title}</strong>
                        {proj.role && <small>{text(proj.role)}</small>}
                      </div>
                    )}
                    <div className="cs-ph-hover-meta">
                      <span>{text(proj.role) || "Series"}</span>
                      <ArrowUpRight size={16} />
                    </div>
                  </div>
                  <div className="cs-ph-caption">
                    <h3>{title}</h3>
                    {desc && <p>{desc}</p>}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {show("experience") && experience.length > 0 && (
          <section id="exhibitions" className="cs-ph-exp">
            <h2>Selected Experience &amp; Clients</h2>
            <div className="cs-ph-exp-list">
              {experience.map((exp, idx) => (
                <div key={exp.id || idx} className="cs-ph-exp-row">
                  <span>{fmtDateRange(exp)}</span>
                  <strong>{text(exp.jobTitle)} — {text(exp.company)}</strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {show("contact") && (
          <section id="inquire" className="cs-ph-contact">
            <h2>Commissions &amp; Inquiries</h2>
            {renderContactForm(true)}
          </section>
        )}
      </main>
    </div>
  );

  /* ============================================================================
     TEMPLATE 05: BRAND STUDIO
     ============================================================================ */
  const renderBrandStudio = () => (
    <div className="cs-br-wrap">
      <header className="cs-br-nav">
        <span className="cs-br-logo">{name}<span>.</span></span>
        <nav aria-label="Studio links">
          {show("projects") && baseProjects.length > 0 && <a href="#work">Work</a>}
          {show("skills") && skills.length > 0 && <a href="#services">Expertise</a>}
          {show("experience") && experience.length > 0 && <a href="#highlights">Journal</a>}
          {show("contact") && <a href="#cta" className="cs-br-nav-cta">Let&apos;s Talk</a>}
        </nav>
      </header>

      <section className="cs-br-hero">
        <div className="cs-br-hero-pill">{headline || "Creative Direction & Brand Strategy"}</div>
        <h1>{name}</h1>
        {show("about") && about && <p>{about}</p>}
      </section>

      {show("projects") && baseProjects.length > 0 && (
        <section id="work" className="cs-br-section">
          <div className="cs-br-work-head">
            <h2>Selected Work</h2>
            {!isMiniature && projectTags.length > 1 && (
              <div className="cs-br-filters" role="group" aria-label="Filter projects">
                {projectTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={activeTag === tag ? "is-active" : ""}
                    onClick={() => setActiveTag(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="cs-br-asym-grid">
            {filteredProjects.map((proj, idx) => (
              <article
                key={portfolioProjectKey(proj) || idx}
                className={`cs-br-card ${idx === 0 ? "is-featured" : ""}`}
                onClick={() => openProject(proj)}
              >
                <div className="cs-br-card-top">
                  <span>{fmtIndex(idx)}</span>
                  <ArrowUpRight size={18} />
                </div>
                <h3>{text(proj.projectName || proj.name || proj.title)}</h3>
                {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
                <div className="cs-br-tags">
                  {formatTechTags(proj.technologies || proj.role).slice(0, 3).map((t) => <span key={t}>{t}</span>)}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {show("skills") && skills.length > 0 && (
        <section id="services" className="cs-br-section cs-br-services">
          <h2>Services &amp; Capabilities</h2>
          <div className="cs-br-service-grid">
            {skills.slice(0, 8).map((skill, idx) => (
              <div key={skill} className="cs-br-service-item">
                <span>{fmtIndex(idx)}</span>
                <strong>{skill}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {show("experience") && experience.length > 0 && (
        <section id="highlights" className="cs-br-section">
          <h2>Experience Highlights</h2>
          <div className="cs-br-exp-grid">
            {experience.map((exp, idx) => (
              <div key={exp.id || idx} className="cs-br-exp-card">
                <small>{fmtDateRange(exp)}</small>
                <h3>{text(exp.jobTitle)}</h3>
                <p>{text(exp.company)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {show("contact") && (
        <footer id="cta" className="cs-br-cta">
          <div className="cs-br-cta-copy">
            <h2>Ready to build something memorable?</h2>
            <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderSocialLinks()}
          </div>
          {renderContactForm()}
        </footer>
      )}
    </div>
  );

  /* ============================================================================
     TEMPLATE 06: VISUAL CAROUSEL
     ============================================================================ */
  const renderVisualCarousel = () => {
    const activeProject = baseProjects[safeCarouselIdx] || null;
    return (
      <div
        className="cs-vc-wrap"
        tabIndex={isMiniature ? undefined : 0}
        onKeyDown={(e) => {
          if (isMiniature || !baseProjects.length) return;
          if (e.key === "ArrowLeft") setCarouselIdx((i) => i - 1);
          if (e.key === "ArrowRight") setCarouselIdx((i) => i + 1);
        }}
      >
        <header className="cs-vc-header">
          <span className="cs-vc-brand">{name}</span>
          <nav aria-label="Showcase links">
            {show("projects") && baseProjects.length > 0 && <a href="#showcase">Showcase</a>}
            {show("skills") && skills.length > 0 && <a href="#skills">Toolkit</a>}
            {show("contact") && <a href="#vc-contact">Contact</a>}
          </nav>
        </header>

        <section className="cs-vc-hero">
          <div className="cs-vc-hero-block">
            <span className="cs-vc-badge">{headline || "Digital Design & Creative"}</span>
            <h1>{name}</h1>
            {show("about") && about && <p>{about}</p>}
          </div>
        </section>

        {show("projects") && activeProject && (
          <section
            id="showcase"
            className="cs-vc-carousel-section"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const start = touchStartX.current;
              const end = e.changedTouches[0]?.clientX ?? null;
              if (start != null && end != null && Math.abs(start - end) > 40) {
                setCarouselIdx((i) => (start > end ? i + 1 : i - 1));
              }
              touchStartX.current = null;
            }}
          >
            <div className="cs-vc-controls-top">
              <h2>Featured Work ({safeCarouselIdx + 1}/{baseProjects.length})</h2>
              {!isMiniature && baseProjects.length > 1 && (
                <div className="cs-vc-arrows">
                  <button type="button" aria-label="Previous project" onClick={() => setCarouselIdx((i) => i - 1)}>
                    <ChevronLeft size={18} />
                  </button>
                  <button type="button" aria-label="Next project" onClick={() => setCarouselIdx((i) => i + 1)}>
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>

            <article className="cs-vc-slide" onClick={() => openProject(activeProject)}>
              <div className="cs-vc-slide-visual">
                {getProjectImg(activeProject) ? (
                  <img src={getProjectImg(activeProject)} alt={text(activeProject.projectName || activeProject.name || activeProject.title)} />
                ) : (
                  <div className="cs-vc-slide-accent">
                    <span>{fmtIndex(safeCarouselIdx)}</span>
                    <strong>{text(activeProject.projectName || activeProject.name || activeProject.title)}</strong>
                  </div>
                )}
              </div>
              <div className="cs-vc-slide-body">
                {activeProject.role && <span className="cs-vc-role">{text(activeProject.role)}</span>}
                <h3>{text(activeProject.projectName || activeProject.name || activeProject.title)}</h3>
                {getProjectDesc(activeProject) && <p>{getProjectDesc(activeProject)}</p>}
                <div className="cs-vc-tags">
                  {formatTechTags(activeProject.technologies).map((t) => <span key={t}>{t}</span>)}
                </div>
              </div>
            </article>

            {!isMiniature && baseProjects.length > 1 && (
              <div className="cs-vc-dots" role="tablist" aria-label="Select project slide">
                {baseProjects.map((p, i) => (
                  <button
                    key={portfolioProjectKey(p) || i}
                    type="button"
                    role="tab"
                    aria-selected={i === safeCarouselIdx}
                    aria-label={`Project ${i + 1}`}
                    className={i === safeCarouselIdx ? "is-active" : ""}
                    onClick={() => setCarouselIdx(i)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {(show("skills") && skills.length > 0) || (show("experience") && experience.length > 0) ? (
          <section id="skills" className="cs-vc-details">
            {show("skills") && skills.length > 0 && (
              <div className="cs-vc-panel">
                <h3>Design &amp; Technical Toolkit</h3>
                <div className="cs-vc-tags">
                  {skills.map((sk) => <span key={sk}>{sk}</span>)}
                </div>
              </div>
            )}
            {show("experience") && experience.length > 0 && (
              <div className="cs-vc-panel">
                <h3>Experience</h3>
                {experience.map((exp, idx) => (
                  <div key={exp.id || idx} className="cs-vc-exp">
                    <strong>{text(exp.jobTitle)}</strong>
                    <span>{text(exp.company)} · {fmtDateRange(exp)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {show("contact") && (
          <footer id="vc-contact" className="cs-vc-footer">
            <div>
              <h2>Let&apos;s collaborate</h2>
              <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
              {renderSocialLinks()}
            </div>
            {renderContactForm(true)}
          </footer>
        )}
      </div>
    );
  };

  /* ============================================================================
     TEMPLATE 07: BENTO GRID
     ============================================================================ */
  const renderBentoGrid = () => (
    <div className="cs-bn-wrap">
      <header className="cs-bn-topbar">
        <span className="cs-bn-name">{name}</span>
        {availability && <span className="cs-bn-status">{availability}</span>}
        <nav aria-label="Bento navigation">
          {show("projects") && baseProjects.length > 0 && <a href="#bn-projects">Projects</a>}
          {show("experience") && experience.length > 0 && <a href="#bn-experience">Experience</a>}
          {show("contact") && <a href="#bn-contact">Contact</a>}
        </nav>
      </header>

      <div className="cs-bn-grid">
        <section className="cs-bn-card cs-bn-intro">
          <div className="cs-bn-intro-head">
            {photoUrl && <img src={photoUrl} alt={name} className="cs-bn-avatar" onError={() => setPhotoUrl("")} />}
            <div>
              {headline && <span className="cs-bn-kicker">{headline}</span>}
              <h1>{name}</h1>
              {location && <small><MapPin size={13} /> {location}</small>}
            </div>
          </div>
          {show("about") && about && <p>{about}</p>}
          {renderSocialLinks()}
        </section>

        {show("skills") && skills.length > 0 && (
          <section className="cs-bn-card cs-bn-skills">
            <h2>Skills Matrix</h2>
            <div className="cs-bn-chips">
              {skills.map((sk) => <span key={sk}>{sk}</span>)}
            </div>
          </section>
        )}

        {show("projects") &&
          baseProjects.map((proj, idx) => (
            <article
              key={portfolioProjectKey(proj) || idx}
              className={`cs-bn-card cs-bn-proj ${idx === 0 ? "is-wide" : ""}`}
              onClick={() => openProject(proj)}
            >
              <div className="cs-bn-proj-head">
                <span>{text(proj.role) || `Project ${fmtIndex(idx)}`}</span>
                {!isMiniature && <ArrowUpRight size={16} />}
              </div>
              <h3>{text(proj.projectName || proj.name || proj.title)}</h3>
              {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
              <div className="cs-bn-chips">
                {formatTechTags(proj.technologies).slice(0, 4).map((t) => <span key={t}>{t}</span>)}
              </div>
            </article>
          ))}

        {show("experience") && experience.length > 0 && (
          <section id="bn-experience" className="cs-bn-card cs-bn-exp">
            <h2>Experience</h2>
            <div className="cs-bn-exp-list">
              {experience.map((exp, idx) => (
                <div key={exp.id || idx} className="cs-bn-exp-item">
                  <div>
                    <strong>{text(exp.jobTitle)}</strong>
                    <span>{text(exp.company)}</span>
                  </div>
                  <small>{fmtDateRange(exp)}</small>
                </div>
              ))}
            </div>
          </section>
        )}

        {((show("education") && education.length > 0) || (show("certifications") && certifications.length > 0)) && (
          <section className="cs-bn-card cs-bn-edu">
            <h2>Education &amp; Credentials</h2>
            {education.map((edu, idx) => (
              <div key={edu.id || idx} className="cs-bn-edu-item">
                <strong>{text(edu.degree)}</strong>
                <span>{text(edu.institution)} {edu.graduationYear || edu.endDate ? `· ${text(edu.graduationYear || edu.endDate)}` : ""}</span>
              </div>
            ))}
            {certifications.map((cert, idx) => (
              <div key={cert.id || idx} className="cs-bn-edu-item">
                <strong>{text(cert.certificateName || cert.name)}</strong>
                <span>{text(cert.issuingOrganization)}</span>
              </div>
            ))}
          </section>
        )}

        {show("contact") && (
          <section id="bn-contact" className="cs-bn-card cs-bn-contact">
            <h2>Get in touch</h2>
            <p className="cs-bn-contact-info">{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderContactForm(true)}
          </section>
        )}
      </div>
    </div>
  );

  /* ============================================================================
     TEMPLATE 08: DARK MONO
     ============================================================================ */
  const renderDarkMono = () => (
    <div className="cs-dm-wrap">
      <header className="cs-dm-nav">
        <span className="cs-dm-brand">{name}</span>
        <nav aria-label="Developer navigation">
          {show("projects") && baseProjects.length > 0 && <a href="#dm-projects">projects</a>}
          {show("experience") && experience.length > 0 && <a href="#dm-experience">experience</a>}
          {show("skills") && skills.length > 0 && <a href="#dm-stack">stack</a>}
          {show("contact") && <a href="#dm-contact">contact</a>}
        </nav>
      </header>

      <section className="cs-dm-hero">
        <div className="cs-dm-kicker">{headline || "Software Engineering"}</div>
        <h1>{name}</h1>
        {show("about") && about && <p>{about}</p>}
        <div className="cs-dm-hero-foot">
          {location && <span>{location}</span>}
          {renderSocialLinks()}
        </div>
      </section>

      {show("projects") && baseProjects.length > 0 && (
        <section id="dm-projects" className="cs-dm-section">
          <h2>01 // Featured Projects</h2>
          <div className="cs-dm-proj-grid">
            {baseProjects.map((proj, idx) => (
              <article key={portfolioProjectKey(proj) || idx} className="cs-dm-card" onClick={() => openProject(proj)}>
                <div className="cs-dm-card-head">
                  <span className="cs-dm-mono-tag">{fmtIndex(idx)}</span>
                  {proj.role && <span className="cs-dm-role">{text(proj.role)}</span>}
                </div>
                <h3>{text(proj.projectName || proj.name || proj.title)}</h3>
                {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
                <div className="cs-dm-badges">
                  {formatTechTags(proj.technologies).map((t) => <span key={t}>{t}</span>)}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {show("experience") && experience.length > 0 && (
        <section id="dm-experience" className="cs-dm-section">
          <h2>02 // Experience Timeline</h2>
          <div className="cs-dm-timeline">
            {experience.map((exp, idx) => (
              <div key={exp.id || idx} className="cs-dm-tl-row">
                <div className="cs-dm-tl-period">{fmtDateRange(exp)}</div>
                <div className="cs-dm-tl-content">
                  <h3>{text(exp.jobTitle)} <span>@ {text(exp.company)}</span></h3>
                  <ul>
                    {getList(exp.responsibilities || exp.description).slice(0, 3).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {((show("skills") && skills.length > 0) || (show("certifications") && certifications.length > 0) || (show("education") && education.length > 0)) && (
        <section id="dm-stack" className="cs-dm-section cs-dm-two-col">
          {show("skills") && skills.length > 0 && (
            <div className="cs-dm-card">
              <h2>03 // Tech Stack</h2>
              <div className="cs-dm-badges">
                {skills.map((sk) => <span key={sk}>{sk}</span>)}
              </div>
            </div>
          )}
          <div className="cs-dm-card">
            <h2>04 // Credentials</h2>
            {education.map((edu, idx) => (
              <div key={edu.id || idx} className="cs-dm-cred">
                <strong>{text(edu.degree)}</strong>
                <span>{text(edu.institution)} {edu.graduationYear || edu.endDate ? `(${text(edu.graduationYear || edu.endDate)})` : ""}</span>
              </div>
            ))}
            {certifications.map((cert, idx) => (
              <div key={cert.id || idx} className="cs-dm-cred">
                <strong>{text(cert.certificateName || cert.name)}</strong>
                <span>{text(cert.issuingOrganization)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {show("contact") && (
        <footer id="dm-contact" className="cs-dm-footer">
          <div>
            <h2>05 // Connect</h2>
            <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderSocialLinks()}
          </div>
          {renderContactForm(true)}
        </footer>
      )}
    </div>
  );

  /* ============================================================================
     TEMPLATE 09: EXECUTIVE PROFILE
     ============================================================================ */
  const renderExecutiveProfile = () => (
    <div className="cs-ex-wrap">
      <header className="cs-ex-nav">
        <span className="cs-ex-brand">{name}</span>
        <nav aria-label="Executive navigation">
          {show("about") && about && <a href="#ex-philosophy">Leadership</a>}
          {show("experience") && experience.length > 0 && <a href="#ex-milestones">Milestones</a>}
          {show("projects") && baseProjects.length > 0 && <a href="#ex-initiatives">Initiatives</a>}
          {show("contact") && <a href="#ex-contact">Contact</a>}
        </nav>
      </header>

      <section className="cs-ex-hero">
        <div className="cs-ex-hero-copy">
          <span className="cs-ex-eyebrow">{headline || "Executive Leadership"}</span>
          <h1>{name}</h1>
          {show("about") && about && <p id="ex-philosophy">{about}</p>}
          <div className="cs-ex-meta">
            {location && <span><MapPin size={14} /> {location}</span>}
            {email && <a href={`mailto:${email}`}><Mail size={14} /> {email}</a>}
          </div>
          {renderSocialLinks()}
        </div>
        {photoUrl && <img src={photoUrl} alt={name} className="cs-ex-portrait" onError={() => setPhotoUrl("")} />}
      </section>

      {achievements.length > 0 && (
        <section className="cs-ex-section">
          <h2>Key Business Impact</h2>
          <div className="cs-ex-impact-grid">
            {achievements.slice(0, 4).map((ach, idx) => (
              <div key={idx} className="cs-ex-impact-card">
                <span>{fmtIndex(idx)}</span>
                <p>{typeof ach === "string" ? ach : text(ach.title || ach.description)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {show("experience") && experience.length > 0 && (
        <section id="ex-milestones" className="cs-ex-section">
          <h2>Career Milestones</h2>
          <div className="cs-ex-milestones">
            {experience.map((exp, idx) => (
              <div key={exp.id || idx} className="cs-ex-milestone">
                <div className="cs-ex-ms-period">{fmtDateRange(exp)}</div>
                <div>
                  <h3>{text(exp.jobTitle)}</h3>
                  <strong>{text(exp.company)}</strong>
                  <ul>
                    {getList(exp.responsibilities || exp.description).slice(0, 3).map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {show("projects") && baseProjects.length > 0 && (
        <section id="ex-initiatives" className="cs-ex-section">
          <h2>Strategic Initiatives</h2>
          <div className="cs-ex-proj-grid">
            {baseProjects.map((proj, idx) => (
              <article key={portfolioProjectKey(proj) || idx} className="cs-ex-proj" onClick={() => openProject(proj)}>
                <h3>{text(proj.projectName || proj.name || proj.title)}</h3>
                {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      {show("contact") && (
        <footer id="ex-contact" className="cs-ex-footer">
          <div>
            <h2>Executive Inquiries</h2>
            <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderSocialLinks()}
          </div>
          {renderContactForm(true)}
        </footer>
      )}
    </div>
  );

  /* ============================================================================
     TEMPLATE 10: DIGITAL RESUME
     ============================================================================ */
  const renderDigitalResume = () => (
    <div className="cs-dr-wrap">
      <aside className="cs-dr-rail">
        <div className="cs-dr-identity">
          {photoUrl && <img src={photoUrl} alt={name} className="cs-dr-avatar" onError={() => setPhotoUrl("")} />}
          <h1>{name}</h1>
          {headline && <p className="cs-dr-role">{headline}</p>}
          {location && <span className="cs-dr-loc"><MapPin size={13} /> {location}</span>}
        </div>
        <nav className="cs-dr-nav" aria-label="Resume sections">
          {show("about") && about && <a href="#dr-about">About</a>}
          {show("experience") && experience.length > 0 && <a href="#dr-experience">Experience</a>}
          {show("projects") && baseProjects.length > 0 && <a href="#dr-projects">Projects</a>}
          {show("education") && education.length > 0 && <a href="#dr-education">Education</a>}
          {show("contact") && <a href="#dr-contact">Contact</a>}
        </nav>
        {show("skills") && skills.length > 0 && (
          <div className="cs-dr-skills">
            <h3>Skills</h3>
            <div className="cs-dr-chips">
              {skills.slice(0, 12).map((sk) => <span key={sk}>{sk}</span>)}
            </div>
          </div>
        )}
        {!isMiniature && (
          <button type="button" className="cs-pf-btn-primary" onClick={() => window.print()}>
            Print / Save Resume
          </button>
        )}
      </aside>

      <main className="cs-dr-main">
        {show("about") && about && (
          <section id="dr-about" className="cs-dr-section">
            <h2>About</h2>
            <p>{about}</p>
          </section>
        )}
        {show("experience") && experience.length > 0 && (
          <section id="dr-experience" className="cs-dr-section">
            <h2>Work Experience</h2>
            {experience.map((exp, idx) => (
              <div key={exp.id || idx} className="cs-dr-item">
                <div className="cs-dr-item-head">
                  <strong>{text(exp.jobTitle)} · {text(exp.company)}</strong>
                  <span>{fmtDateRange(exp)}</span>
                </div>
                <ul>
                  {getList(exp.responsibilities || exp.description).slice(0, 3).map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </div>
            ))}
          </section>
        )}
        {show("projects") && baseProjects.length > 0 && (
          <section id="dr-projects" className="cs-dr-section">
            <h2>Projects</h2>
            <div className="cs-dr-proj-grid">
              {baseProjects.map((proj, idx) => (
                <article key={portfolioProjectKey(proj) || idx} className="cs-dr-proj" onClick={() => openProject(proj)}>
                  <h3>{text(proj.projectName || proj.name || proj.title)}</h3>
                  {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
                </article>
              ))}
            </div>
          </section>
        )}
        {show("education") && education.length > 0 && (
          <section id="dr-education" className="cs-dr-section">
            <h2>Education &amp; Certifications</h2>
            {education.map((edu, idx) => (
              <div key={edu.id || idx} className="cs-dr-item">
                <div className="cs-dr-item-head">
                  <strong>{text(edu.degree)}</strong>
                  <span>{text(edu.graduationYear || edu.endDate)}</span>
                </div>
                <span>{text(edu.institution)}</span>
              </div>
            ))}
            {certifications.map((c, idx) => (
              <div key={c.id || idx} className="cs-dr-cert">• {text(c.certificateName || c.name)} {c.issuingOrganization ? `— ${text(c.issuingOrganization)}` : ""}</div>
            ))}
          </section>
        )}
        {show("contact") && (
          <section id="dr-contact" className="cs-dr-section">
            <h2>Contact</h2>
            <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderSocialLinks()}
            {renderContactForm(true)}
          </section>
        )}
      </main>
    </div>
  );

  /* ============================================================================
     TEMPLATE 11: CASE STUDY PRO
     ============================================================================ */
  const renderCaseStudyPro = () => (
    <div className="cs-cs-wrap">
      <header className="cs-cs-nav">
        <span className="cs-cs-brand">{name}</span>
        <nav aria-label="Case study navigation">
          {show("projects") && baseProjects.length > 0 && <a href="#cs-cases">Case Studies</a>}
          {show("experience") && experience.length > 0 && <a href="#cs-bg">Background</a>}
          {show("contact") && <a href="#cs-contact">Contact</a>}
        </nav>
      </header>

      <section className="cs-cs-hero">
        <span className="cs-cs-tag">{headline || "Product & Engineering Case Studies"}</span>
        <h1>{name}</h1>
        {show("about") && about && <p>{about}</p>}
      </section>

      {show("projects") && baseProjects.length > 0 && (
        <section id="cs-cases" className="cs-cs-section">
          <h2>Featured Case Studies</h2>
          <div className="cs-cs-grid">
            {baseProjects.map((proj, idx) => (
              <article key={portfolioProjectKey(proj) || idx} className="cs-cs-card" onClick={() => openProject(proj)}>
                <div className="cs-cs-card-head">
                  <span>CASE STUDY {fmtIndex(idx)}</span>
                  {proj.role && <strong>{text(proj.role)}</strong>}
                </div>
                <h3>{text(proj.projectName || proj.name || proj.title)}</h3>
                {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
                {formatTechTags(proj.technologies).length > 0 && (
                  <div className="cs-cs-tech">
                    {formatTechTags(proj.technologies).map((t) => <span key={t}>{t}</span>)}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {(show("experience") && experience.length > 0) || (show("skills") && skills.length > 0) ? (
        <section id="cs-bg" className="cs-cs-section cs-cs-cols">
          {show("experience") && experience.length > 0 && (
            <div>
              <h2>Experience</h2>
              {experience.map((exp, idx) => (
                <div key={exp.id || idx} className="cs-cs-exp">
                  <strong>{text(exp.jobTitle)} — {text(exp.company)}</strong>
                  <small>{fmtDateRange(exp)}</small>
                </div>
              ))}
            </div>
          )}
          {show("skills") && skills.length > 0 && (
            <div>
              <h2>Capabilities</h2>
              <div className="cs-cs-tech">
                {skills.map((sk) => <span key={sk}>{sk}</span>)}
              </div>
            </div>
          )}
        </section>
      ) : null}

      {show("contact") && (
        <footer id="cs-contact" className="cs-cs-footer">
          <div>
            <h2>Discuss a project</h2>
            <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderSocialLinks()}
          </div>
          {renderContactForm(true)}
        </footer>
      )}
    </div>
  );

  /* ============================================================================
     TEMPLATE 12: ACADEMIC SCHOLAR
     ============================================================================ */
  const renderAcademicScholar = () => (
    <div className="cs-ac-wrap">
      <header className="cs-ac-header">
        <div>
          <h1>{name}</h1>
          {headline && <p className="cs-ac-title">{headline}</p>}
          {location && <span className="cs-ac-affil">{location}</span>}
        </div>
        <nav aria-label="Academic navigation">
          {show("about") && about && <a href="#ac-bio">Biography</a>}
          {show("education") && education.length > 0 && <a href="#ac-edu">Education</a>}
          {publications.length > 0 && <a href="#ac-pub">Publications</a>}
          {show("experience") && experience.length > 0 && <a href="#ac-app">Appointments</a>}
          {show("contact") && <a href="#ac-contact">Contact</a>}
        </nav>
      </header>

      <main className="cs-ac-main">
        {show("about") && about && (
          <section id="ac-bio" className="cs-ac-section">
            <h2>Research Biography &amp; Interests</h2>
            <p>{about}</p>
            {skills.length > 0 && <p className="cs-ac-interests"><strong>Research Areas:</strong> {skills.join(", ")}</p>}
          </section>
        )}

        {show("education") && education.length > 0 && (
          <section id="ac-edu" className="cs-ac-section">
            <h2>Education</h2>
            {education.map((edu, idx) => (
              <div key={edu.id || idx} className="cs-ac-row">
                <span>{text(edu.graduationYear || edu.endDate)}</span>
                <div>
                  <strong>{text(edu.degree)}</strong>
                  <p>{text(edu.institution)}</p>
                </div>
              </div>
            ))}
          </section>
        )}

        {publications.length > 0 && (
          <section id="ac-pub" className="cs-ac-section">
            <h2>Publications &amp; Conferences</h2>
            {publications.map((pub, idx) => (
              <div key={pub.id || idx} className="cs-ac-pub">
                <strong>{text(pub.title || pub.publicationName)}</strong>
                <span>{[text(pub.publisher || pub.journal), text(pub.publicationDate || pub.year)].filter(Boolean).join(" · ")}</span>
                {text(pub.description || pub.abstract) && <p>{text(pub.description || pub.abstract)}</p>}
              </div>
            ))}
          </section>
        )}

        {show("experience") && experience.length > 0 && (
          <section id="ac-app" className="cs-ac-section">
            <h2>Academic Appointments &amp; Teaching</h2>
            {experience.map((exp, idx) => (
              <div key={exp.id || idx} className="cs-ac-row">
                <span>{fmtDateRange(exp)}</span>
                <div>
                  <strong>{text(exp.jobTitle)}</strong>
                  <p>{text(exp.company)}</p>
                </div>
              </div>
            ))}
          </section>
        )}

        {show("projects") && baseProjects.length > 0 && (
          <section className="cs-ac-section">
            <h2>Research Projects</h2>
            {baseProjects.map((proj, idx) => (
              <div key={portfolioProjectKey(proj) || idx} className="cs-ac-pub" onClick={() => openProject(proj)}>
                <strong>{text(proj.projectName || proj.name || proj.title)}</strong>
                {getProjectDesc(proj) && <p>{getProjectDesc(proj)}</p>}
              </div>
            ))}
          </section>
        )}

        {achievements.length > 0 && (
          <section className="cs-ac-section">
            <h2>Honors &amp; Awards</h2>
            {achievements.map((ach, idx) => (
              <p key={idx} className="cs-ac-award">• {typeof ach === "string" ? ach : text(ach.title || ach.description)}</p>
            ))}
          </section>
        )}

        {show("contact") && (
          <footer id="ac-contact" className="cs-ac-footer">
            <h2>Academic Correspondence</h2>
            <p>{[email, phone, location].filter(Boolean).join(" · ")}</p>
            {renderSocialLinks()}
            {renderContactForm(true)}
          </footer>
        )}
      </main>
    </div>
  );

  const renderByTemplate = () => {
    switch (resolvedTplId) {
      case "editorial":
        return renderEditorialAuthor();
      case "developer":
        return renderDarkMono();
      case "minimal":
        return renderDigitalResume();
      case "executive":
        return renderExecutiveProfile();
      case "bento":
        return renderBentoGrid();
      case "dark-studio":
        return renderPhotoLedIndex();
      case "creative-studio":
        return renderBrandStudio();
      case "product-designer":
        return renderCaseStudyPro();
      case "swiss-grid":
        return renderSwissGrid();
      case "personal-brand":
        return renderVisualCarousel();
      case "timeline":
        return renderStudioTimeline();
      case "academic":
        return renderAcademicScholar();
      default:
        return renderEditorialAuthor();
    }
  };

  return (
    <div
      className={rootClasses}
      style={{ "--wx-accent": accentColor }}
      data-template-id={resolvedTplId}
    >
      {renderByTemplate()}

      {selectedCaseStudy && !isMiniature && (
        <div
          className="cs-pf-drawer-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDrawerFullscreen(false);
              setSelectedCaseStudy(null);
            }
          }}
        >
          <section
            className={`cs-pf-drawer-card ${drawerFullscreen ? "cs-modal-fullscreen" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={text(selectedCaseStudy.projectName || selectedCaseStudy.name || selectedCaseStudy.title)}
          >
            <header className="cs-pf-drawer-head">
              <div>
                <span className="cs-pf-drawer-eyebrow">{text(selectedCaseStudy.role) || "Project Case Study"}</span>
                <h3>{text(selectedCaseStudy.projectName || selectedCaseStudy.name || selectedCaseStudy.title)}</h3>
              </div>
              <div className="cs-modal-header-actions">
                <button
                  type="button"
                  onClick={() => setDrawerFullscreen((v) => !v)}
                  aria-label={drawerFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                >
                  {drawerFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
                </button>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => {
                    setDrawerFullscreen(false);
                    setSelectedCaseStudy(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </header>
            <div className="cs-pf-drawer-body">
              {getProjectImg(selectedCaseStudy) && (
                <img
                  src={getProjectImg(selectedCaseStudy)}
                  alt={text(selectedCaseStudy.projectName || selectedCaseStudy.name || selectedCaseStudy.title)}
                  className="cs-pf-drawer-img"
                />
              )}
              {getProjectDesc(selectedCaseStudy) && <p>{getProjectDesc(selectedCaseStudy)}</p>}
              {formatTechTags(selectedCaseStudy.technologies).length > 0 && (
                <div className="cs-pf-drawer-tags">
                  {formatTechTags(selectedCaseStudy.technologies).map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              )}
              {safeExternalHref(selectedCaseStudy.url || selectedCaseStudy.link || selectedCaseStudy.projectUrl) && (
                <a
                  href={safeExternalHref(selectedCaseStudy.url || selectedCaseStudy.link || selectedCaseStudy.projectUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cs-pf-btn-primary"
                >
                  Visit Live Project <ExternalLink size={14} />
                </a>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
