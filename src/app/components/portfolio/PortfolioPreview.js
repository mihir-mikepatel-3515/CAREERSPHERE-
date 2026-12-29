"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, ExternalLink, Maximize2, Minimize2, Send, X } from "lucide-react";
import PortfolioLayouts from "./PortfolioLayouts";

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

function fmtDateRange(item) {
  const start = text(item?.startDate);
  const end = item?.isCurrent ? "Present" : text(item?.endDate);
  if (start && end) return `${start} — ${end}`;
  return start || end || "";
}

export default function PortfolioPreview({
  profile: suppliedProfile = {},
  template = "swiss-grid",
  customizations = {},
  isLiveSite = false,
  isMiniature = false,
  viewport = "desktop",
}) {
  const profile=useMemo(()=>Object.fromEntries(Object.entries(suppliedProfile).map(([key,rows])=>
    [key,Array.isArray(rows)?rows.filter(row=>row&&!row.isDeleted&&row.includeInPortfolio!==false):rows]
  )),[suppliedProfile]);
  const resolvedTplId = resolvePortfolioTemplateId(template);
  const tplMeta = getPortfolioTemplateMeta(resolvedTplId);

  const themeMode =
    customizations.themeMode && customizations.themeMode !== "default"
      ? customizations.themeMode
      : tplMeta.defaultTheme || "light";
  const accentColor = text(customizations.accentColor) || tplMeta.defaultAccent || "#2563eb";
  const fontStyle = text(customizations.fontStyle) || tplMeta.fontFamily || "sans";

  const info = profile.personalInfo || {};
  const name = text(info.fullName) || (isMiniature?"Your Name":"");
  const headline = text(customizations.tagline) || text(profile.professionalHeadline || info.headline);
  const about = text(customizations.about) || text(profile.professionalSummary);
  const location = !customizations.showLocation ? "" : [text(info.city), text(info.country)].filter(Boolean).join(", ") || text(info.location);
  const email = customizations.showEmail === true ? text(info.email) : "";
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
    () => [...(profile.projects||[]),...(customizations.selectedProjects||[])].filter((p) => p?.includeInPortfolio!==false && !p?.isDeleted && (p?.projectName || p?.name || p?.title)),
    [profile.projects,customizations.selectedProjects]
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
    ].filter((a) => !a?.isDeleted && (typeof a === "string" ? a.trim() : a?.title || a?.achievementTitle || a?.description)),
    [profile.measurableAchievements, profile.achievements]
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
    if(!customizations.showSocial || !visible.includes("contact"))return [];
    const social = {...profile.socialLinks,...Object.fromEntries(Object.entries(customizations.social||{}).filter(([,url])=>url))};
    const wizardLinks = Array.isArray(profile.portfolioLinks)
      ? profile.portfolioLinks
          .map((item) => [
            text(item?.customPlatform || item?.platform || "Link"),
            safeExternalHref(item?.url),
          ])
          .filter(([, href]) => Boolean(href))
      : [];
    const legacyLinks = [
      ["GitHub", safeExternalHref(social.github || info.github)],
      ["LinkedIn", safeExternalHref(social.linkedin || info.linkedin)],
      ["Website", safeExternalHref(social.website || info.portfolio)],
    ].filter(([, href]) => Boolean(href));
    const seen = new Set();
    return [...wizardLinks, ...legacyLinks].filter(([, href]) => {
      if (seen.has(href)) return false;
      seen.add(href);
      return true;
    });
  }, [info.github, info.linkedin, info.portfolio, profile.portfolioLinks, profile.socialLinks,customizations.showSocial,customizations.social,visible]);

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
      const candidate = text(customizations.projectImages?.[key]) || text(project?.image || project?.imageUrl || project?.coverImage);
      return safeExternalHref(candidate) || (candidate.startsWith("data:image/") ? candidate : "");
    },
    [customizations.projectImages]
  );

  const [activeTag, setActiveTag] = useState("All");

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
      if (!ref || customizations.showPhoto !== true) {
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
    window.location.href="mailto:"+encodeURIComponent(email)+"?subject="+encodeURIComponent("Inquiry from "+contactForm.name)+"&body="+encodeURIComponent(contactForm.message+"\n"+contactForm.email);
    setContactSent("Continue in your email application.");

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
          <Send size={14} /> Open email app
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

  const history=(rows,title,subtitle)=>rows.length>0&&<div className="kit-history">{rows.map((x,i)=>
    <article key={i}><small>{fmtDateRange(x)||text(x.issueDate||x.publicationDate)}</small>
      <div><h3>{title(x)}</h3><strong>{subtitle(x)}</strong>
      {getList(x.responsibilities||x.description||x.impact||x.quote||x.referenceText).map((line,n)=><p key={n}>{line}</p>)}</div>
    </article>)}</div>;
  const honors=achievements;
  const credentials=[...certifications,...publications];
  const stack=[...new Set([...skills,...languages])];
  const records={
    experience:show("experience")&&history([...experience].sort((a,b)=>text(b.startDate).localeCompare(text(a.startDate))),x=>text(x.jobTitle),x=>text(x.company)),
    education:show("education")&&history(education,x=>text(x.degree),x=>[x.institution,x.fieldOfStudy].filter(Boolean).join(" · ")),
    certifications:show("certifications")&&history(credentials,x=>text(x.certificateName||x.title||x.name),x=>text(x.issuingOrganization||x.publisher)),
    testimonials:show("testimonials")&&history(honors,x=>text(x.title||x.achievementTitle||x.name||x),()=>null),
    skills:show("skills")&&stack.length>0&&<div className="kit-stack">{stack.map(skill=><span key={skill}>{skill}</span>)}</div>,
    contact:show("contact")&&!!(email||phone||location||links.length)&&<>
      {email&&<a href={"mailto:"+email}>{email}</a>} {phone&&<a href={"tel:"+phone}>{phone}</a>} {location}
      {renderSocialLinks()}{email&&renderContactForm(true)}</>
  };

  return (
    <div
      className={rootClasses}
      style={{ "--wx-accent": accentColor,"--kit-radius":customizations.cardRadius||undefined }}
      data-template-id={resolvedTplId}
    >
      <PortfolioLayouts design={resolvedTplId} settings={customizations} name={name} headline={headline}
        photo={photoUrl} about={show("about")&&about} availability={availability} records={records}
        projects={show("projects")?(filteredProjects.length?filteredProjects:baseProjects):[]} openProject={openProject}
        getImage={getProjectImg} getDescription={getProjectDesc} tags={projectTags} activeTag={activeTag}
        setTag={setActiveTag} social={renderSocialLinks()} miniature={isMiniature}/>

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
              {selectedCaseStudy.highlights&&<p>{text(selectedCaseStudy.highlights)}</p>}
              {selectedCaseStudy.caseStudy&&<p>{text(selectedCaseStudy.caseStudy)}</p>}
              {safeExternalHref(selectedCaseStudy.sourceUrl)&&<a href={safeExternalHref(selectedCaseStudy.sourceUrl)} target="_blank" rel="noreferrer">Source code ↗</a>}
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
