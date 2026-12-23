"use client";

import {
  AchievementGlyph,
  BulletList,
  ContactIcon,
  ContactInlineBar,
  ProfileAvatar,
  SegmentedSkillMeter,
} from "./EnhancvShared";

function AdditionalCvBlocks({ d }) {
  const showVol = d.volunteering.length > 0;
  const showPubs = d.publications.length > 0;
  const showCustom = d.isVisible("custom") && d.customSections.length > 0;
  if (!showVol && !showPubs && !showCustom) return null;

  return (
    <>
      {showVol && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title">LEADERSHIP &amp; VOLUNTEERING</h3>
          {d.volunteering.map((v) => (
            <div key={v.id} className="ecv-entry">
              <div className="ecv-entry-head">
                <strong>{v.role || v.organization}</strong>
                {v.dates && <time className="ecv-entry-date">{v.dates}</time>}
              </div>
              {v.organization && v.role && <div className="ecv-accent-text">{v.organization}</div>}
              {v.description && <p className="ecv-entry-summary">{v.description}</p>}
            </div>
          ))}
        </section>
      )}
      {showPubs && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title">PUBLICATIONS</h3>
          {d.publications.map((p) => (
            <div key={p.id} className="ecv-entry">
              <div className="ecv-entry-head">
                <strong>{p.title}</strong>
                {p.date && <time className="ecv-entry-date">{p.date}</time>}
              </div>
              {p.venue && <div className="ecv-muted">{p.venue}</div>}
              {p.description && <p className="ecv-body-copy">{p.description}</p>}
              {p.url && <div className="ecv-muted">{p.url}</div>}
            </div>
          ))}
        </section>
      )}
      {showCustom &&
        d.customSections.map((sec) => (
          <section key={sec.id} className="ecv-sec">
            <h3 className="ecv-sec-title">{sec.title.toUpperCase()}</h3>
            <BulletList bullets={sec.bullets} />
          </section>
        ))}
    </>
  );
}

/* 16. Classic Single Column (Johnatan Carillo / Scarlett Anderson) */
export function EnhancvClassicSlate({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-classic-single">
      <header className="ecv-header ecv-header-left">
        <h1>{d.fullName}</h1>
        {d.headline && <p className="ecv-headline">{d.headline}</p>}
        {d.contactItems.length > 0 && (
          <div className="ecv-classic-contact">
            {d.contactItems.map((c, i) => (
              <span key={i} className="ecv-accent-text">{c.label}</span>
            ))}
          </div>
        )}
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">SUMMARY</h3>
          <p className="ecv-body-copy">{d.summary}</p>
        </section>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">EXPERIENCE</h3>
          {d.experiences.map((exp) => (
            <article key={exp.id} className="ecv-entry">
              <div className="ecv-entry-head">
                <div>
                  <strong className="ecv-accent-text">{exp.role}</strong>
                  {exp.company && <div className="ecv-accent-text is-soft">{exp.company}</div>}
                </div>
                <div className="ecv-right-stack">
                  {exp.location && <span>{exp.location}</span>}
                  {exp.dates && <time>{exp.dates}</time>}
                </div>
              </div>
              <BulletList bullets={exp.bullets} />
            </article>
          ))}
        </section>
      )}

      {d.achievements.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">KEY ACHIEVEMENTS</h3>
          <div className="ecv-grid-two-equal">
            {d.achievements.map((a) => (
              <div key={a.id} className="ecv-entry">
                <strong className="ecv-accent-text">{a.title}</strong>
                {a.description && <p className="ecv-body-copy">{a.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {d.isVisible("projects") && d.projects.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">PROJECTS</h3>
          {d.projects.map((p) => (
            <div key={p.id} className="ecv-entry">
              <strong className="ecv-accent-text">{p.title}</strong>
              <BulletList bullets={p.bullets} />
            </div>
          ))}
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">SKILLS</h3>
          <p className="ecv-body-copy">{d.skills.map((s) => s.name).join(", ")}</p>
        </section>
      )}

      {d.isVisible("languages") && d.languages.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">LANGUAGES</h3>
          <div className="ecv-grid-three-equal">
            {d.languages.map((l) => (
              <div key={l.id}>
                <strong className="ecv-accent-text">{l.name}</strong>{" "}
                {l.levelText && <span className="ecv-muted">({l.levelText})</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">EDUCATION</h3>
          {d.education.map((edu) => (
            <div key={edu.id} className="ecv-entry-head">
              <div>
                <strong className="ecv-accent-text">{edu.degree}</strong>
                {edu.institution && <div className="ecv-muted">{edu.institution}</div>}
              </div>
              <div className="ecv-right-stack">
                {edu.location && <span>{edu.location}</span>}
                {edu.dates && <time>{edu.dates}</time>}
              </div>
            </div>
          ))}
        </section>
      )}

      {d.isVisible("certifications") && d.certifications.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title is-gray-caps">COURSES &amp; CERTIFICATIONS</h3>
          <div className="ecv-grid-two-equal">
            {d.certifications.map((c) => (
              <div key={c.id} className="ecv-entry">
                <strong className="ecv-accent-text">{c.title}</strong>
                {c.issuer && <p className="ecv-body-copy">{c.issuer}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 17. Systems Photo Grid w/ 5-Block Segmented Skill Meters (Melissa Harper IT Systems Admin) */
export function EnhancvPhotoCardSwiss({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-systems-photo">
      <header className="ecv-header ecv-header-split-photo ecv-mb-10">
        <div>
          <h1 className="ecv-big-clean">{d.fullName}</h1>
          {d.headline && <p className="ecv-headline ecv-accent-text">{d.headline}</p>}
          {d.isVisible("summary") && d.summary && (
            <p className="ecv-body-copy ecv-mt-6">{d.summary}</p>
          )}
        </div>
        <ProfileAvatar photoUrl={d.photoUrl} initials={d.initials} shape="rounded" size={86} />
      </header>

      <div className="ecv-mb-12">
        <ContactInlineBar items={d.contactItems} badgeIcons />
      </div>

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec ecv-thick-rule">
          <h3 className="ecv-sec-title">WORK EXPERIENCE</h3>
          {d.experiences.map((exp) => (
            <div key={exp.id} className="ecv-date-gutter-row">
              <div className="ecv-date-gutter">
                {exp.dates && <div>{exp.dates}</div>}
                {exp.location && <div className="ecv-muted">{exp.location}</div>}
              </div>
              <div className="ecv-gutter-body">
                <strong>{exp.role}</strong>
                {exp.company && <div className="ecv-accent-text">{exp.company}</div>}
                <BulletList bullets={exp.bullets} />
              </div>
            </div>
          ))}
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec ecv-thick-rule">
          <h3 className="ecv-sec-title">EDUCATION</h3>
          {d.education.map((edu) => (
            <div key={edu.id} className="ecv-date-gutter-row">
              <div className="ecv-date-gutter">
                {edu.dates && <div>{edu.dates}</div>}
                {edu.location && <div className="ecv-muted">{edu.location}</div>}
              </div>
              <div className="ecv-gutter-body">
                <strong>{edu.degree}</strong>
                {edu.institution && <div className="ecv-accent-text">{edu.institution}</div>}
              </div>
            </div>
          ))}
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec ecv-thick-rule">
          <h3 className="ecv-sec-title">TECHNICAL SKILLS</h3>
          <div className="ecv-grid-four-skills">
            {d.skills.slice(0, 12).map((s, i) => (
              <div key={i} className="ecv-segmented-skill-cell">
                <span>{s.name}</span>
                {s.level ? <SegmentedSkillMeter level={s.level} /> : null}
              </div>
            ))}
          </div>
        </section>
      )}

      {d.isVisible("projects") && d.projects.length > 0 && (
        <section className="ecv-sec ecv-thick-rule">
          <h3 className="ecv-sec-title">PROJECTS</h3>
          {d.projects.map((p) => (
            <div key={p.id} className="ecv-entry">
              <strong>{p.title}</strong>
              <BulletList bullets={p.bullets} />
            </div>
          ))}
        </section>
      )}

      {d.isVisible("certifications") && d.certifications.length > 0 && (
        <section className="ecv-sec ecv-thick-rule">
          <h3 className="ecv-sec-title">CERTIFICATIONS</h3>
          <BulletList bullets={d.certifications.map((c) => `${c.title}${c.issuer ? ` · ${c.issuer}` : ""}`)} />
        </section>
      )}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 18. Timeline Dot Track (Amara Okonkwo Academic/Intl) */
export function EnhancvTimelineAccent({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-timeline">
      <header className="ecv-header ecv-header-left">
        <h1 className="ecv-upper-bold ecv-accent-text">{d.fullName}</h1>
        {d.headline && <p className="ecv-headline">{d.headline}</p>}
        <ContactInlineBar items={d.contactItems} />
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">SUMMARY</h3>
          <p className="ecv-body-copy">{d.summary}</p>
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">EDUCATION</h3>
          {d.education.map((edu) => (
            <div key={edu.id} className="ecv-tl-row">
              <div className="ecv-tl-dates">
                {edu.dates && <strong>{edu.dates}</strong>}
                {edu.location && <span>{edu.location}</span>}
              </div>
              <div className="ecv-tl-spine"><span className="ecv-tl-dot" /></div>
              <div className="ecv-tl-body">
                <div className="ecv-tl-head-row">
                  <div>
                    <div className="ecv-tl-org">{edu.institution || edu.degree}</div>
                    <strong className="ecv-accent-text">{edu.degree}</strong>
                  </div>
                  {edu.institution && (
                    <span className="ecv-org-seal">{edu.institution.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                {edu.gpa && <div className="ecv-muted">GPA {edu.gpa}</div>}
                <BulletList bullets={edu.details} />
              </div>
            </div>
          ))}
        </section>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">EXPERIENCE</h3>
          {d.experiences.map((exp) => (
            <div key={exp.id} className="ecv-tl-row">
              <div className="ecv-tl-dates">
                {exp.dates && <strong>{exp.dates}</strong>}
                {exp.location && <span>{exp.location}</span>}
              </div>
              <div className="ecv-tl-spine"><span className="ecv-tl-dot" /></div>
              <div className="ecv-tl-body">
                <div className="ecv-tl-head-row">
                  <div>
                    {exp.company && <div className="ecv-tl-org">{exp.company}</div>}
                    <strong className="ecv-accent-text">{exp.role}</strong>
                  </div>
                  {exp.company && (
                    <span className="ecv-org-seal">{exp.company.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <BulletList bullets={exp.bullets} />
              </div>
            </div>
          ))}
        </section>
      )}

      {d.achievements.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">AWARDS &amp; HONORS</h3>
          <div className="ecv-grid-three-equal">
            {d.achievements.map((a, idx) => (
              <div key={a.id} className="ecv-ach-row">
                <span className="ecv-ach-icon"><AchievementGlyph index={idx} size={13} /></span>
                <strong>{a.title}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {(d.isVisible("skills") && d.skills.length > 0) || (d.isVisible("languages") && d.languages.length > 0) ? (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">LANGUAGES &amp; SKILLS</h3>
          {d.isVisible("skills") && d.skills.length > 0 && (
            <div className="ecv-mb-6">
              <div className="ecv-muted">Technical</div>
              <p className="ecv-body-copy">{d.skills.map((s) => s.name).join(", ")}</p>
            </div>
          )}
          {d.isVisible("languages") && d.languages.length > 0 && (
            <div>
              <div className="ecv-muted">Languages</div>
              <p className="ecv-body-copy">{d.languages.map((l) => `${l.name} (${l.levelText})`).join(", ")}</p>
            </div>
          )}
        </section>
      ) : null}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 19. Monogram Header + Gray Section Bands (Word_3 Mila Allen) */
export function EnhancvMonogramHeader({ d }) {
  const monogram = `${d.firstName[0] || "C"} | ${d.lastName?.[0] || "S"}`.toUpperCase();
  return (
    <div className="ecv-doc ecv-tpl-monogram">
      <header className="ecv-header is-centered">
        <div className="ecv-mono-mark">{monogram}</div>
        <h1 className="ecv-mono-name">{d.fullName.toUpperCase()}</h1>
        {d.headline && <p className="ecv-headline">{d.headline.toUpperCase()}</p>}
        <div className="ecv-mono-contact-line">
          {d.contactItems.map((c) => c.label).join("   |   ")}
        </div>
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec">
          <h3 className="ecv-gray-band-title">S U M M A R Y</h3>
          <p className="ecv-body-copy is-centered is-italic">{d.summary}</p>
        </section>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-gray-band-title">E X P E R I E N C E</h3>
          {d.experiences.map((exp) => (
            <article key={exp.id} className="ecv-entry">
              <strong>{exp.role}</strong>
              <div className="ecv-muted">
                {[exp.company, exp.location, exp.dates].filter(Boolean).join("  |  ")}
              </div>
              <BulletList bullets={exp.bullets} />
            </article>
          ))}
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-gray-band-title">S K I L L S</h3>
          <p className="ecv-body-copy is-centered">{d.skills.map((s) => s.name).join("  ·  ")}</p>
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-gray-band-title">E D U C A T I O N</h3>
          <div className="ecv-grid-two-equal">
            {d.education.map((edu) => (
              <div key={edu.id}>
                <strong>{edu.degree}</strong>
                <div className="ecv-muted">{[edu.institution, edu.location].filter(Boolean).join(" | ")}</div>
                {edu.dates && <div className="ecv-muted">{edu.dates}</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 20. Academic Serif Double-Rule (Benjamin Garcia Finance / Abigail Hall Academic / Lina Alvarez) */
export function EnhancvDoubleRuleSerif({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-double-serif">
      <header className="ecv-header is-centered">
        <h1 className="ecv-serif-display">{d.fullName}</h1>
        {d.headline && <p className="ecv-headline ecv-serif-bold">{d.headline}</p>}
        <div className="ecv-double-rule-contact">
          <ContactInlineBar items={d.contactItems} separator="  |  " />
        </div>
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec ecv-serif-underlined">
          <h3 className="ecv-sec-title">Summary</h3>
          <p className="ecv-body-copy">{d.summary}</p>
        </section>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec ecv-serif-underlined">
          <h3 className="ecv-sec-title">Experience</h3>
          {d.experiences.map((exp) => (
            <article key={exp.id} className="ecv-entry">
              <div className="ecv-entry-head">
                <strong className="ecv-accent-text">{exp.role}</strong>
                {exp.dates && <time className="ecv-entry-date">{exp.dates}</time>}
              </div>
              {exp.company && (
                <div className="ecv-entry-subhead">
                  <span className="ecv-accent-text">{exp.company}</span>
                  {exp.location && <span className="ecv-muted"> | {exp.location}</span>}
                </div>
              )}
              <BulletList bullets={exp.bullets} />
            </article>
          ))}
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec ecv-serif-underlined">
          <h3 className="ecv-sec-title">Education</h3>
          {d.education.map((edu) => (
            <div key={edu.id} className="ecv-entry-head ecv-mb-6">
              <div>
                <strong className="ecv-accent-text">{edu.institution || edu.degree}</strong>
                <div>{edu.degree}</div>
              </div>
              <div className="ecv-right-stack">
                {edu.location && <span>{edu.location}</span>}
                {edu.dates && <time>{edu.dates}</time>}
              </div>
            </div>
          ))}
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec ecv-serif-underlined">
          <h3 className="ecv-sec-title">Skills &amp; Expertise</h3>
          <p className="ecv-body-copy">{d.skills.map((s) => s.name).join(" • ")}</p>
        </section>
      )}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 21. Retail Classic Framed Split (Jane Doe) */
export function EnhancvFramedSerifSplit({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-framed-split">
      <header className="ecv-framed-top">
        <div className="ecv-framed-left">
          <h1 className="ecv-serif-display ecv-accent-text">{d.fullName.toUpperCase()}</h1>
          {d.headline && <p className="ecv-headline ecv-muted">{d.headline}</p>}
          {d.isVisible("summary") && d.summary && (
            <p className="ecv-body-copy ecv-mt-8">{d.summary}</p>
          )}
        </div>
        <div className="ecv-framed-right">
          {d.contactItems.map((c, i) => (
            <div key={i} className="ecv-rail-icon-line">
              <span>{c.label}</span>
              <span className="ecv-boxed-icon"><ContactIcon kind={c.kind} size={10} /></span>
            </div>
          ))}
        </div>
      </header>

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-framed-center-title">Professional Experience</h3>
          {d.experiences.map((exp) => (
            <article key={exp.id} className="ecv-entry">
              <strong className="ecv-accent-text">{exp.role}</strong>
              <div className="ecv-entry-head">
                <strong>{[exp.company, exp.location].filter(Boolean).join(", ")}</strong>
                {exp.dates && <em className="ecv-muted">{exp.dates}</em>}
              </div>
              <BulletList bullets={exp.bullets} />
            </article>
          ))}
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-framed-center-title">Education</h3>
          {d.education.map((edu) => (
            <div key={edu.id} className="ecv-entry-head ecv-mb-6">
              <div>
                <strong className="ecv-accent-text">{edu.degree}</strong>
                <div>{[edu.institution, edu.location].filter(Boolean).join(", ")}</div>
              </div>
              {edu.dates && <em className="ecv-muted">{edu.dates}</em>}
            </div>
          ))}
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-framed-center-title">Key Skills</h3>
          <p className="ecv-body-copy is-centered">{d.skills.map((s) => s.name).join("  ·  ")}</p>
        </section>
      )}

      {d.isVisible("certifications") && d.certifications.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-framed-center-title">Certifications</h3>
          <BulletList bullets={d.certifications.map((c) => `${c.title}${c.issuer ? ` – ${c.issuer}` : ""}`)} style="dash" />
        </section>
      )}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 22. Tech Condensed Heavy Bar (G_Docs_Tech Ethan Roberts) */
export function EnhancvGoogleTechBar({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-gdocs-tech">
      <div className="ecv-stacked-small-top">
        {d.location && <div className="ecv-muted">{d.location}</div>}
        {d.phone && <div className="ecv-accent-text">{d.phone}</div>}
        {d.email && <div className="ecv-accent-text">{d.email.toUpperCase()}</div>}
        {d.links[0] && <div className="ecv-accent-text">{d.links[0].short}</div>}
      </div>

      <header className="ecv-header ecv-heavy-charcoal-bottom">
        <h1 className="ecv-condensed-title">{d.fullName}</h1>
        {d.headline && <p className="ecv-headline ecv-muted">{d.headline}</p>}
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec">
          <h3 className="ecv-condensed-sec">SUMMARY</h3>
          <p className="ecv-mono-copy">{d.summary}</p>
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-condensed-sec">SKILLS</h3>
          <p className="ecv-mono-copy">{d.skills.map((s) => s.name).join("  •  ")}</p>
        </section>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-condensed-sec">EXPERIENCE</h3>
          {d.experiences.map((exp) => (
            <article key={exp.id} className="ecv-entry">
              <div className="ecv-mono-heading">
                <strong className="ecv-accent-text">
                  {[exp.company, exp.location].filter(Boolean).join(", ")}
                </strong>
                {exp.role && <em> — {exp.role}</em>}
              </div>
              {exp.dates && <div className="ecv-muted">{exp.dates.toUpperCase()}</div>}
              <BulletList bullets={exp.bullets} />
            </article>
          ))}
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-condensed-sec">EDUCATION</h3>
          {d.education.map((edu) => (
            <div key={edu.id} className="ecv-entry">
              <div className="ecv-mono-heading">
                <strong className="ecv-accent-text">{edu.institution || edu.degree}</strong>
                {edu.institution && edu.degree && <em> — {edu.degree}</em>}
              </div>
              {edu.dates && <div className="ecv-muted">{edu.dates}</div>}
            </div>
          ))}
        </section>
      )}

      {d.isVisible("certifications") && d.certifications.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-condensed-sec">AWARDS &amp; CERTIFICATIONS</h3>
          <BulletList bullets={d.certifications.map((c) => `${c.title}${c.date ? ` (${c.date})` : ""}`)} />
        </section>
      )}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 23. Modern Top Color Stripe (G_Docs_College / G_Docs_Basic / Scholarship) */
export function EnhancvGoogleCollegeStripe({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-gdocs-stripe">
      <div className="ecv-top-stripe-bar" />
      <header className="ecv-header">
        <h1 className="ecv-clean-light">{d.fullName}</h1>
        {d.headline && <p className="ecv-headline ecv-accent-text">{d.headline}</p>}
        <div className="ecv-stacked-small-top ecv-muted">
          {d.location && <div>{d.location}</div>}
          {d.phone && <div>{d.phone}</div>}
          {d.email && <div>{d.email}</div>}
          {d.links[0] && <div>{d.links[0].short}</div>}
        </div>
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">OBJECTIVE</h3>
          <p className="ecv-body-copy">{d.summary}</p>
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">SKILLS</h3>
          <p className="ecv-body-copy">{d.skills.map((s) => s.name).join(" • ")}</p>
        </section>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">EDUCATION</h3>
          {d.education.map((edu) => (
            <div key={edu.id} className="ecv-entry">
              <div>
                <strong>{[edu.institution, edu.location].filter(Boolean).join(", ")}</strong>
                {edu.degree && <em className="ecv-muted"> - {edu.degree}</em>}
              </div>
              {(edu.dates || edu.gpa) && (
                <div className="ecv-muted">{[edu.dates, edu.gpa ? `GPA ${edu.gpa}` : ""].filter(Boolean).join(" · ")}</div>
              )}
              <BulletList bullets={edu.details} />
            </div>
          ))}
        </section>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">EXPERIENCE</h3>
          {d.experiences.map((exp) => (
            <article key={exp.id} className="ecv-entry">
              <div>
                <strong>{[exp.company, exp.location].filter(Boolean).join(", ")}</strong>
                {exp.role && <em className="ecv-muted"> - {exp.role}</em>}
              </div>
              {exp.dates && <div className="ecv-muted">{exp.dates.toUpperCase()}</div>}
              <BulletList bullets={exp.bullets} />
            </article>
          ))}
        </section>
      )}

      {d.achievements.length > 0 && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title ecv-accent-text">AWARDS</h3>
          <BulletList bullets={d.achievements.map((a) => `${a.title}${a.description ? ` — ${a.description}` : ""}`)} />
        </section>
      )}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}

/* 24. Finance Quad Grid (Daniel Wright Senior Accountant) */
export function EnhancvEditorialQuad({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-quad">
      <header className="ecv-framed-top">
        <div>
          <h1 className="ecv-accent-text">{d.fullName}</h1>
          {d.headline && <p className="ecv-headline">{d.headline}</p>}
        </div>
        <div className="ecv-right-stack">
          {d.location && <span>{d.location}</span>}
          {d.email && <span>{d.email}</span>}
          {d.phone && <span>{d.phone}</span>}
          {d.links[0] && <span>{d.links[0].short}</span>}
        </div>
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec ecv-rule-top">
          <h3 className="ecv-sec-title">SUMMARY</h3>
          <p className="ecv-body-copy">{d.summary}</p>
        </section>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <section className="ecv-sec ecv-rule-top">
          <h3 className="ecv-sec-title">PROFESSIONAL SKILLS</h3>
          <div className="ecv-grid-two-equal">
            {d.skills.slice(0, 8).map((s, i) => (
              <div key={i} className="ecv-quad-skill">
                <strong>{s.name}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <section className="ecv-sec ecv-rule-top">
          <h3 className="ecv-sec-title">WORK EXPERIENCE</h3>
          {d.experiences.map((exp) => (
            <article key={exp.id} className="ecv-entry">
              <strong className="ecv-entry-role">{exp.role}</strong>
              {exp.company && <div className="ecv-accent-text">{exp.company}</div>}
              {(exp.dates || exp.location) && (
                <div className="ecv-muted">{[exp.dates, exp.location].filter(Boolean).join(" / ")}</div>
              )}
              <BulletList bullets={exp.bullets} style="dash" />
            </article>
          ))}
        </section>
      )}

      {(d.isVisible("education") && d.education.length > 0) || (d.isVisible("certifications") && d.certifications.length > 0) ? (
        <section className="ecv-sec ecv-rule-top">
          <div className="ecv-grid-two-equal">
            {d.isVisible("education") && d.education.length > 0 && (
              <div>
                <h3 className="ecv-sec-title">EDUCATION</h3>
                {d.education.map((edu) => (
                  <div key={edu.id} className="ecv-entry">
                    <strong>{edu.degree}</strong>
                    <div className="ecv-muted">{[edu.institution, edu.location].filter(Boolean).join(" – ")}</div>
                    {edu.dates && <div className="ecv-muted">{edu.dates}</div>}
                  </div>
                ))}
              </div>
            )}
            {d.isVisible("certifications") && d.certifications.length > 0 && (
              <div>
                <h3 className="ecv-sec-title">CERTIFICATIONS</h3>
                {d.certifications.map((c) => (
                  <div key={c.id} className="ecv-entry">
                    <strong>{c.title}</strong>
                    <div className="ecv-muted">{[c.issuer, c.date].filter(Boolean).join(", ")}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      <AdditionalCvBlocks d={d} />
    </div>
  );
}
