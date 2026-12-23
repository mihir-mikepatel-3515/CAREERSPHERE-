"use client";

import {
  AchievementGlyph,
  BotanicalCornerArt,
  BulletList,
  ContactIcon,
  ContactInlineBar,
  ContourWaveBackdrop,
  DateLocationRow,
  LanguageMeter,
  ProfileAvatar,
  ProgressSkillBar,
  PulseDividerRule,
} from "./EnhancvShared";

function ExperienceBlock({ d, useIcons = false, bulletStyle = "dot", companyInline = false }) {
  if (!d.isVisible("experience") || d.experiences.length === 0) return null;
  return (
    <section className="ecv-sec">
      <h3 className="ecv-sec-title">Experience</h3>
      {d.experiences.map((exp) => (
        <article key={exp.id} className="ecv-entry">
          {companyInline ? (
            <>
              <div className="ecv-entry-head">
                <strong className="ecv-entry-role">{exp.role}</strong>
                {exp.dates && <time className="ecv-entry-date">{exp.dates}</time>}
              </div>
              <div className="ecv-entry-subhead">
                {exp.company && <span className="ecv-accent-text">{exp.company}</span>}
                {exp.location && <span className="ecv-muted">{exp.location}</span>}
              </div>
            </>
          ) : (
            <>
              <div className="ecv-entry-head">
                <strong className="ecv-entry-role">{exp.role}</strong>
                {exp.dates && <time className="ecv-entry-date">{exp.dates}</time>}
              </div>
              {exp.company && <div className="ecv-accent-text">{exp.company}</div>}
              <DateLocationRow dates={!companyInline && exp.dates ? "" : exp.dates} location={exp.location} useIcons={useIcons} />
            </>
          )}
          {exp.summaryParagraph && <p className="ecv-entry-summary">{exp.summaryParagraph}</p>}
          <BulletList bullets={exp.bullets} style={bulletStyle} />
        </article>
      ))}
    </section>
  );
}

function CustomBlocks({ d }) {
  const showCustom = d.isVisible("custom") && d.customSections.length > 0;
  const showPubs = d.publications.length > 0;
  const showVol = d.volunteering.length > 0;
  if (!showCustom && !showPubs && !showVol) return null;

  return (
    <>
      {showVol && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title">Volunteering &amp; Leadership</h3>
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
          <h3 className="ecv-sec-title">Publications</h3>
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
            <h3 className="ecv-sec-title">{sec.title}</h3>
            <BulletList bullets={sec.bullets} />
          </section>
        ))}
    </>
  );
}

/* 1. Enhancv Signature Contour Split (Taylor Foster / Compact 1 & 2) */
export function EnhancvDoubleContour({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-contour">
      <ContourWaveBackdrop />
      <header className="ecv-header ecv-header-left">
        <h1>{d.fullName}</h1>
        {d.headline && <p className="ecv-headline ecv-accent-text">{d.headline}</p>}
        <ContactInlineBar items={d.contactItems} />
      </header>

      <div className="ecv-grid-58-42">
        <div className="ecv-col-main">
          {d.isVisible("summary") && d.summary && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">Summary</h3>
              <p className="ecv-body-copy">{d.summary}</p>
            </section>
          )}
          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">Education</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong className="ecv-entry-role">{edu.degree}</strong>
                  {edu.institution && <div className="ecv-accent-text">{edu.institution}</div>}
                  <div className="ecv-edu-meta-line">
                    {edu.dates && <span className="ecv-muted">{edu.dates}</span>}
                    {edu.location && <span className="ecv-muted">{edu.location}</span>}
                    {edu.gpa && <span className="ecv-gpa-box">GPA {edu.gpa}</span>}
                  </div>
                </div>
              ))}
            </section>
          )}
          <ExperienceBlock d={d} companyInline />
          <CustomBlocks d={d} />
        </div>

        <aside className="ecv-col-side">
          {d.achievements.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">Achievements</h3>
              {d.achievements.map((ach, idx) => (
                <div key={ach.id} className="ecv-ach-row">
                  <span className="ecv-ach-icon"><AchievementGlyph index={idx} size={13} /></span>
                  <div>
                    {ach.title && <strong>{ach.title}</strong>}
                    {ach.description && <p>{ach.description}</p>}
                  </div>
                </div>
              ))}
            </section>
          )}
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">Skills</h3>
              <div className="ecv-underline-tags">
                {d.skills.map((s, i) => <span key={i}>{s.name}</span>)}
              </div>
            </section>
          )}
          {d.isVisible("projects") && d.projects.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">Projects</h3>
              {d.projects.map((p) => (
                <div key={p.id} className="ecv-entry">
                  <strong>{p.title}</strong>
                  {p.technologies && <div className="ecv-accent-text">{p.technologies}</div>}
                  <BulletList bullets={p.bullets} />
                </div>
              ))}
            </section>
          )}
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">Certification</h3>
              {d.certifications.map((c) => (
                <div key={c.id} className="ecv-entry">
                  <strong>{c.title}</strong>
                  {(c.issuer || c.date) && (
                    <span className="ecv-accent-text">{[c.issuer, c.date].filter(Boolean).join(", ")}</span>
                  )}
                </div>
              ))}
            </section>
          )}
          {d.isVisible("languages") && d.languages.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">Languages</h3>
              {d.languages.map((l) => (
                <div key={l.id} className="ecv-lang-item">
                  <div className="ecv-lang-head">
                    <strong>{l.name}</strong>
                    <span>{l.levelText}</span>
                  </div>
                  {l.score > 0 && <LanguageMeter score={l.score} variant="bar" />}
                </div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/* 2. High Performer Photo (Vanessa Ford) */
export function EnhancvHighPerformerPhoto({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-high-performer">
      <ContourWaveBackdrop />
      <header className="ecv-header ecv-header-split-photo">
        <div>
          <h1 className="ecv-upper-thin">{d.fullName}</h1>
          {d.headline && <p className="ecv-headline ecv-accent-text">{d.headline}</p>}
          <ContactInlineBar items={d.contactItems} />
        </div>
        <ProfileAvatar photoUrl={d.photoUrl} initials={d.initials} shape="circle" size={78} />
      </header>

      <div className="ecv-grid-58-42">
        <div className="ecv-col-main">
          {d.isVisible("summary") && d.summary && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Summary</h3>
              <p className="ecv-body-copy">{d.summary}</p>
            </section>
          )}
          {d.isVisible("experience") && d.experiences.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Professional Experience</h3>
              {d.experiences.map((exp) => (
                <article key={exp.id} className="ecv-entry">
                  <strong className="ecv-entry-role">{exp.role}</strong>
                  <div className="ecv-hp-sub">
                    {exp.company && <span className="ecv-accent-text">{exp.company}</span>}
                    <DateLocationRow dates={exp.dates} location={exp.location} useIcons />
                  </div>
                  <BulletList bullets={exp.bullets} />
                </article>
              ))}
            </section>
          )}
          {d.isVisible("projects") && d.projects.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Selected Projects</h3>
              <table className="ecv-project-table">
                <thead>
                  <tr><th>Project</th><th>Details</th></tr>
                </thead>
                <tbody>
                  {d.projects.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.title}</strong></td>
                      <td>{p.bullets[0] || p.technologies || p.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Education</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong>{edu.degree}</strong>
                  <div className="ecv-hp-sub">
                    {edu.institution && <span className="ecv-accent-text">{edu.institution}</span>}
                    <DateLocationRow dates={edu.dates} location={edu.location} useIcons />
                  </div>
                </div>
              ))}
            </section>
          )}
          <CustomBlocks d={d} />
        </div>

        <aside className="ecv-col-side">
          {d.achievements.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Key Achievements</h3>
              {d.achievements.map((ach) => (
                <div key={ach.id} className="ecv-entry">
                  <strong className="ecv-accent-text">{ach.title}</strong>
                  {ach.description && <p className="ecv-body-copy">{ach.description}</p>}
                </div>
              ))}
            </section>
          )}
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Certifications</h3>
              {d.certifications.map((c, idx) => (
                <div key={c.id} className="ecv-badge-row">
                  <span className="ecv-circle-badge"><AchievementGlyph index={idx} size={12} /></span>
                  <div>
                    <strong>{c.title}</strong>
                    {c.issuer && <span className="ecv-muted">{c.issuer}</span>}
                  </div>
                </div>
              ))}
            </section>
          )}
          {d.isVisible("languages") && d.languages.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Languages</h3>
              {d.languages.map((l) => (
                <div key={l.id} className="ecv-lang-item">
                  <div className="ecv-lang-head">
                    <strong>{l.name}</strong>
                    <span>{l.levelText}</span>
                  </div>
                  {l.score > 0 && <LanguageMeter score={l.score} variant="bar" />}
                </div>
              ))}
            </section>
          )}
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Technical Skills</h3>
              <div className="ecv-underline-tags is-bold">
                {d.skills.map((s, i) => <span key={i}>{s.name}</span>)}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/* 3. Executive Navy Sidebar (Paul Cross) */
export function EnhancvExecutiveNavySidebar({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-exec-navy ecv-bleed-two-col">
      <div className="ecv-main-pane">
        <header className="ecv-header">
          <h1 className="ecv-serif-upper">{d.fullName}</h1>
          {d.headline && <p className="ecv-headline ecv-accent-text">{d.headline}</p>}
          <ContactInlineBar items={d.contactItems} />
        </header>

        {d.isVisible("summary") && d.summary && (
          <section className="ecv-sec ecv-rule-subtle">
            <h3 className="ecv-sec-title">Summary</h3>
            <p className="ecv-body-copy">{d.summary}</p>
          </section>
        )}

        {d.isVisible("experience") && d.experiences.length > 0 && (
          <section className="ecv-sec ecv-rule-subtle">
            <h3 className="ecv-sec-title">Experience</h3>
            {d.experiences.map((exp) => (
              <article key={exp.id} className="ecv-entry">
                <div className="ecv-entry-head">
                  <strong>{exp.role}</strong>
                  {exp.dates && <time className="ecv-entry-date">{exp.dates}</time>}
                </div>
                <div className="ecv-entry-head">
                  {exp.company && <span className="ecv-accent-text">{exp.company}</span>}
                  {exp.location && <span className="ecv-muted">{exp.location}</span>}
                </div>
                <BulletList bullets={exp.bullets} />
              </article>
            ))}
          </section>
        )}

        {d.isVisible("skills") && d.skills.length > 0 && (
          <section className="ecv-sec ecv-rule-subtle">
            <h3 className="ecv-sec-title">Skills</h3>
            <p className="ecv-body-copy">{d.skills.map((s) => s.name).join(" · ")}</p>
          </section>
        )}
        <CustomBlocks d={d} />
      </div>

      <aside className="ecv-navy-sidebar">
        <div className="ecv-navy-photo-wrap">
          <ProfileAvatar photoUrl={d.photoUrl} initials={d.initials} shape="circle" size={82} />
        </div>

        {d.achievements.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">Key Achievements</h3>
            {d.achievements.map((ach, i) => (
              <div key={ach.id} className="ecv-ach-row is-inverse">
                <span className="ecv-ach-icon"><AchievementGlyph index={i} size={13} /></span>
                <div>
                  <strong>{ach.title}</strong>
                  {ach.description && <p>{ach.description}</p>}
                </div>
              </div>
            ))}
          </section>
        )}

        {d.isVisible("languages") && d.languages.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">Languages</h3>
            {d.languages.map((l) => (
              <div key={l.id} className="ecv-lang-inline-row is-inverse">
                <strong>{l.name}</strong>
                <span>{l.levelText}</span>
                {l.score > 0 && <LanguageMeter score={l.score} variant="stripes" inverse />}
              </div>
            ))}
          </section>
        )}

        {d.isVisible("education") && d.education.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">Education</h3>
            {d.education.map((edu) => (
              <div key={edu.id} className="ecv-entry">
                <strong>{edu.degree}</strong>
                {edu.institution && <div className="ecv-side-sub">{edu.institution}</div>}
                <DateLocationRow dates={edu.dates} location={edu.location} />
              </div>
            ))}
          </section>
        )}

        {d.isVisible("certifications") && d.certifications.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">Training / Courses</h3>
            {d.certifications.map((c) => (
              <div key={c.id} className="ecv-entry">
                <strong>{c.title}</strong>
                {c.issuer && <div className="ecv-side-sub">{c.issuer}</div>}
              </div>
            ))}
          </section>
        )}
      </aside>
    </div>
  );
}

/* 4. Modern Cyan Banner (Aiden Williams) */
export function EnhancvModernCyanBanner({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-cyan-banner">
      <header className="ecv-top-banner">
        <h1>{d.fullName.toUpperCase()}</h1>
        {d.headline && <p className="ecv-banner-sub">{d.headline}</p>}
        <ContactInlineBar items={d.contactItems} inverse />
      </header>

      <div className="ecv-banner-body ecv-grid-58-42">
        <div className="ecv-col-main">
          {d.isVisible("summary") && d.summary && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Summary</h3>
              <p className="ecv-body-copy">{d.summary}</p>
            </section>
          )}
          {d.isVisible("experience") && d.experiences.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Experience</h3>
              {d.experiences.map((exp) => (
                <article key={exp.id} className="ecv-entry">
                  <strong>{exp.role}</strong>
                  {exp.company && <div className="ecv-accent-text">{exp.company}</div>}
                  <DateLocationRow dates={exp.dates} location={exp.location} useIcons />
                  <BulletList bullets={exp.bullets} />
                </article>
              ))}
            </section>
          )}
          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Education</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong>{edu.degree}</strong>
                  {edu.institution && <div className="ecv-accent-text">{edu.institution}</div>}
                  <DateLocationRow dates={edu.dates} location={edu.location} useIcons />
                </div>
              ))}
            </section>
          )}
          {d.isVisible("languages") && d.languages.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Languages</h3>
              <div className="ecv-lang-dots-grid">
                {d.languages.map((l) => (
                  <div key={l.id} className="ecv-lang-dots-row">
                    <div>
                      <strong>{l.name}</strong>
                      <span>{l.levelText}</span>
                    </div>
                    {l.score > 0 && <LanguageMeter score={l.score} variant="dots" />}
                  </div>
                ))}
              </div>
            </section>
          )}
          <CustomBlocks d={d} />
        </div>

        <aside className="ecv-col-side">
          {d.achievements.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Key Achievements</h3>
              {d.achievements.map((ach, i) => (
                <div key={ach.id} className="ecv-ach-row">
                  <span className="ecv-ach-icon"><AchievementGlyph index={i} size={13} /></span>
                  <div>
                    <strong>{ach.title}</strong>
                    {ach.description && <p>{ach.description}</p>}
                  </div>
                </div>
              ))}
            </section>
          )}
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Skills</h3>
              <div className="ecv-underline-tags">
                {d.skills.map((s, i) => <span key={i}>{s.name}</span>)}
              </div>
            </section>
          )}
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Training / Courses</h3>
              {d.certifications.map((c) => (
                <div key={c.id} className="ecv-entry">
                  <strong className="ecv-accent-text">{c.title}</strong>
                  {c.issuer && <p className="ecv-body-copy">{c.issuer}</p>}
                </div>
              ))}
            </section>
          )}
          {d.isVisible("projects") && d.projects.length > 0 && (
            <section className="ecv-sec ecv-thick-rule">
              <h3 className="ecv-sec-title">Projects</h3>
              {d.projects.map((p) => (
                <div key={p.id} className="ecv-entry">
                  <strong>{p.title}</strong>
                  <BulletList bullets={p.bullets} />
                </div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/* 5. Slate Studio Right Sidebar (Charlotte Jones UX Designer) */
export function EnhancvSlateSidebarRight({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-slate-right ecv-bleed-two-col">
      <div className="ecv-main-pane">
        <header className="ecv-header">
          <h1 className="ecv-stacked-two-line">{d.firstName}<br /><strong>{d.lastName}</strong></h1>
          {d.headline && <p className="ecv-headline ecv-accent-text">{d.headline}</p>}
          <div className="ecv-thin-line" />
        </header>
        {d.isVisible("summary") && d.summary && (
          <p className="ecv-body-copy ecv-mb-12">{d.summary}</p>
        )}
        {d.isVisible("experience") && d.experiences.length > 0 && (
          <section className="ecv-sec">
            <h3 className="ecv-tinted-bar-title">WORK EXPERIENCE</h3>
            {d.experiences.map((exp) => (
              <article key={exp.id} className="ecv-entry">
                <div className="ecv-entry-head">
                  <strong>{exp.role}</strong>
                  {exp.dates && <time className="ecv-entry-date">{exp.dates}</time>}
                </div>
                <div className="ecv-entry-head">
                  {exp.company && <span className="ecv-muted">{exp.company}</span>}
                  {exp.location && <span className="ecv-muted">{exp.location}</span>}
                </div>
                <BulletList bullets={exp.bullets} style="square" />
              </article>
            ))}
          </section>
        )}
        {d.isVisible("education") && d.education.length > 0 && (
          <section className="ecv-sec">
            <h3 className="ecv-tinted-bar-title">EDUCATION</h3>
            {d.education.map((edu) => (
              <div key={edu.id} className="ecv-entry">
                <div className="ecv-entry-head">
                  <strong>{edu.degree}</strong>
                  {edu.dates && <time className="ecv-entry-date">{edu.dates}</time>}
                </div>
                <div className="ecv-entry-head">
                  {edu.institution && <span className="ecv-muted">{edu.institution}</span>}
                  {edu.location && <span className="ecv-muted">{edu.location}</span>}
                </div>
              </div>
            ))}
          </section>
        )}
        <CustomBlocks d={d} />
      </div>

      <aside className="ecv-slate-sidebar">
        <div className="ecv-stacked-contacts is-inverse">
          {d.contactItems.map((item, idx) => (
            <div key={idx} className="ecv-boxed-contact-row">
              <span className="ecv-boxed-icon"><ContactIcon kind={item.kind} size={11} /></span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        {d.isVisible("projects") && d.projects.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">PROJECTS</h3>
            {d.projects.map((p) => (
              <div key={p.id} className="ecv-entry">
                <strong>{p.title}</strong>
                <BulletList bullets={p.bullets} />
              </div>
            ))}
          </section>
        )}

        {d.isVisible("skills") && d.skills.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">TECHNICAL SKILLS</h3>
            <div className="ecv-slate-pills">
              {d.skills.map((s, i) => <span key={i}>{s.name}</span>)}
            </div>
          </section>
        )}

        {d.isVisible("certifications") && d.certifications.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">TRAINING &amp; COURSES</h3>
            {d.certifications.map((c) => (
              <div key={c.id} className="ecv-entry">
                <strong>{c.title}</strong>
                {c.issuer && <div className="ecv-side-sub">{c.issuer}</div>}
              </div>
            ))}
          </section>
        )}

        {d.achievements.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">KEY ACHIEVEMENTS</h3>
            {d.achievements.map((ach) => (
              <div key={ach.id} className="ecv-entry">
                <strong>{ach.title}</strong>
                {ach.description && <p className="ecv-side-sub">{ach.description}</p>}
              </div>
            ))}
          </section>
        )}
      </aside>
    </div>
  );
}

/* 6. Midnight Rail Left Sidebar (Daniel Rivera UI/UX Designer) */
export function EnhancvDarkSidebarLeft({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-dark-left ecv-bleed-two-col">
      <aside className="ecv-navy-sidebar">
        <h1 className="ecv-side-name">{d.fullName}</h1>
        <div className="ecv-stacked-contacts is-inverse ecv-mt-8">
          {d.contactItems.map((item, idx) => (
            <div key={idx} className="ecv-side-contact-line">{item.label}</div>
          ))}
        </div>

        {d.isVisible("skills") && d.skills.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">SKILLS</h3>
            {d.technicalSkills.length > 0 && (
              <div className="ecv-skill-subgroup">
                <strong>Core Capabilities</strong>
                {d.technicalSkills.map((s, i) => <span key={i}>{s}</span>)}
              </div>
            )}
            {d.softSkills.length > 0 && (
              <div className="ecv-skill-subgroup">
                <strong>Collaboration &amp; Methods</strong>
                {d.softSkills.map((s, i) => <span key={i}>{s}</span>)}
              </div>
            )}
            {d.technicalSkills.length === 0 && d.softSkills.length === 0 && (
              <div className="ecv-skill-subgroup">
                {d.skills.map((s, i) => <span key={i}>{s.name}</span>)}
              </div>
            )}
          </section>
        )}

        {d.isVisible("certifications") && d.certifications.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">Training &amp; Courses</h3>
            {d.certifications.map((c) => (
              <div key={c.id} className="ecv-entry">
                <strong>{c.title}</strong>
                {c.issuer && <div className="ecv-side-sub">{c.issuer}</div>}
              </div>
            ))}
          </section>
        )}

        {d.isVisible("languages") && d.languages.length > 0 && (
          <section className="ecv-sec is-inverse">
            <h3 className="ecv-sec-title">Languages</h3>
            {d.languages.map((l) => (
              <div key={l.id} className="ecv-side-sub">{l.name} ({l.levelText})</div>
            ))}
          </section>
        )}
      </aside>

      <div className="ecv-main-pane">
        {d.headline && <p className="ecv-headline ecv-accent-text ecv-mb-12">{d.headline}</p>}
        {d.isVisible("summary") && d.summary && (
          <section className="ecv-sec ecv-rule-subtle">
            <h3 className="ecv-sec-title">Summary</h3>
            <p className="ecv-body-copy">{d.summary}</p>
          </section>
        )}
        <ExperienceBlock d={d} companyInline />
        {d.isVisible("education") && d.education.length > 0 && (
          <section className="ecv-sec ecv-rule-subtle">
            <h3 className="ecv-sec-title">Education</h3>
            {d.education.map((edu) => (
              <div key={edu.id} className="ecv-entry">
                <strong>{edu.degree}</strong>
                {edu.institution && <div className="ecv-accent-text">{edu.institution}</div>}
                {edu.dates && <span className="ecv-muted">{edu.dates}</span>}
              </div>
            ))}
          </section>
        )}
        <CustomBlocks d={d} />
      </div>
    </div>
  );
}

/* 7. Clinical Navy Top Banner (Emily Carter Healthcare) */
export function EnhancvNavyTopBanner({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-navy-banner">
      <header className="ecv-top-banner is-centered is-deep-navy">
        <h1>{d.fullName.toUpperCase()}</h1>
        {d.headline && <p className="ecv-banner-sub">{d.headline}</p>}
      </header>

      <div className="ecv-banner-body ecv-grid-32-68">
        <aside className="ecv-col-side ecv-right-aligned-rail">
          <section className="ecv-sec">
            <h3 className="ecv-sec-title">CONTACT</h3>
            {d.contactItems.map((c, i) => (
              <div key={i} className="ecv-rail-icon-line">
                <span>{c.label}</span>
                <ContactIcon kind={c.kind} size={11} />
              </div>
            ))}
          </section>

          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">EDUCATION</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong>{edu.degree}</strong>
                  {edu.institution && <div className="ecv-muted">{edu.institution}</div>}
                  {edu.dates && <div className="ecv-muted">{edu.dates}</div>}
                </div>
              ))}
            </section>
          )}

          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">CORE SKILLS</h3>
              {d.skills.map((s, i) => <div key={i} className="ecv-rail-line">{s.name}</div>)}
            </section>
          )}

          {d.references.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">REFERENCES</h3>
              {d.references.map((r) => (
                <div key={r.id} className="ecv-entry">
                  <strong>{r.name}</strong>
                  {r.role && <div className="ecv-muted">{r.role}</div>}
                  {r.contact && <div className="ecv-muted">{r.contact}</div>}
                </div>
              ))}
            </section>
          )}
        </aside>

        <div className="ecv-col-main">
          {d.isVisible("summary") && d.summary && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">PROFESSIONAL SUMMARY</h3>
              <p className="ecv-body-copy">{d.summary}</p>
            </section>
          )}
          <ExperienceBlock d={d} bulletStyle="square" companyInline />
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">CREDENTIALS</h3>
              <BulletList bullets={d.certifications.map((c) => c.title)} style="square" />
            </section>
          )}
          <CustomBlocks d={d} />
        </div>
      </div>
    </div>
  );
}

/* 8. Sky Pastel Sidebar Left (Michael Anderson Business Analyst) */
export function EnhancvSkySidebarLeft({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-sky-left ecv-bleed-two-col">
      <aside className="ecv-pastel-sidebar">
        <section className="ecv-sec">
          <h3 className="ecv-sec-title">CONTACT</h3>
          {d.phone && <div><strong>Phone:</strong><span>{d.phone}</span></div>}
          {d.email && <div><strong>Email:</strong><span>{d.email}</span></div>}
          {d.links[0] && <div><strong>{d.links[0].label}:</strong><span>{d.links[0].short}</span></div>}
          {d.location && <div><strong>Address:</strong><span>{d.location}</span></div>}
        </section>

        {d.isVisible("skills") && d.skills.length > 0 && (
          <section className="ecv-sec">
            <h3 className="ecv-sec-title">SKILLS</h3>
            <BulletList bullets={d.skills.map((s) => s.name)} />
          </section>
        )}

        {d.isVisible("education") && d.education.length > 0 && (
          <section className="ecv-sec">
            <h3 className="ecv-sec-title">EDUCATION</h3>
            {d.education.map((edu) => (
              <div key={edu.id} className="ecv-entry">
                <strong>{edu.degree}</strong>
                {edu.institution && <div>{edu.institution}</div>}
                {edu.dates && <span className="ecv-muted">{edu.dates}</span>}
              </div>
            ))}
          </section>
        )}

        {d.achievements.length > 0 && (
          <section className="ecv-sec">
            <h3 className="ecv-sec-title">PROFESSIONAL ACHIEVEMENTS</h3>
            {d.achievements.map((a) => (
              <div key={a.id} className="ecv-star-row">
                <span>★</span>
                <span>{a.title}{a.description ? `: ${a.description}` : ""}</span>
              </div>
            ))}
          </section>
        )}
      </aside>

      <div className="ecv-main-pane">
        <header className="ecv-header">
          <h1 className="ecv-upper-bold">{d.fullName}</h1>
          {d.headline && <p className="ecv-headline ecv-muted">{d.headline.toUpperCase()}</p>}
        </header>

        {d.isVisible("summary") && d.summary && (
          <section className="ecv-sec">
            <h3 className="ecv-sec-title">SUMMARY</h3>
            <p className="ecv-body-copy">{d.summary}</p>
            <div className="ecv-accent-thick-bar" />
          </section>
        )}

        <ExperienceBlock d={d} companyInline />
        {d.isVisible("projects") && d.projects.length > 0 && (
          <section className="ecv-sec">
            <h3 className="ecv-sec-title">PROJECTS</h3>
            {d.projects.map((p) => (
              <div key={p.id} className="ecv-entry">
                <strong>{p.title}</strong>
                <BulletList bullets={p.bullets} />
              </div>
            ))}
          </section>
        )}
        <CustomBlocks d={d} />
      </div>
    </div>
  );
}

/* 9. Editorial Botanical Serif (Zoey Walker) */
export function EnhancvBotanicalEditorial({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-botanical">
      <BotanicalCornerArt />
      <header className="ecv-header ecv-header-left">
        <h1 className="ecv-serif-display">{d.fullName}</h1>
        {d.headline && <p className="ecv-headline ecv-accent-text">{d.headline}</p>}
        <ContactInlineBar items={d.contactItems} />
      </header>

      <div className="ecv-grid-58-42">
        <div className="ecv-col-main">
          {d.isVisible("summary") && d.summary && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">SUMMARY</h3>
              <p className="ecv-body-copy">{d.summary}</p>
            </section>
          )}
          <ExperienceBlock d={d} companyInline />
          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">EDUCATION</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong className="ecv-serif-bold">{edu.degree}</strong>
                  <div className="ecv-accent-text">{edu.institution}</div>
                  {edu.dates && <span className="ecv-muted">{edu.dates}</span>}
                </div>
              ))}
            </section>
          )}
          <CustomBlocks d={d} />
        </div>

        <aside className="ecv-col-side">
          {d.isVisible("projects") && d.projects.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">PROJECTS</h3>
              {d.projects.map((p) => (
                <div key={p.id} className="ecv-entry">
                  <strong className="ecv-serif-bold">{p.title}</strong>
                  <BulletList bullets={p.bullets} />
                </div>
              ))}
            </section>
          )}
          {d.achievements.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">KEY ACHIEVEMENTS</h3>
              {d.achievements.map((a, i) => (
                <div key={a.id} className="ecv-ach-row">
                  <span className="ecv-ach-icon"><AchievementGlyph index={i} size={13} /></span>
                  <div>
                    <strong>{a.title}</strong>
                    {a.description && <p>{a.description}</p>}
                  </div>
                </div>
              ))}
            </section>
          )}
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">SKILLS</h3>
              <p className="ecv-body-copy">{d.skills.map((s) => s.name).join(", ")}</p>
            </section>
          )}
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">TRAINING &amp; COURSES</h3>
              {d.certifications.map((c) => (
                <div key={c.id} className="ecv-entry">
                  <strong>{c.title}</strong>
                  {c.issuer && <span className="ecv-muted">{c.issuer}</span>}
                </div>
              ))}
            </section>
          )}
          {d.isVisible("languages") && d.languages.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">LANGUAGES</h3>
              {d.languages.map((l) => (
                <div key={l.id} className="ecv-lang-dots-row">
                  <strong>{l.name}</strong>
                  <span>{l.levelText}</span>
                  {l.score > 0 && <LanguageMeter score={l.score} variant="pills" />}
                </div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/* 10. Engineering Geometric Corner Photo (Mark Smith) */
export function EnhancvPhotoSplitGeometric({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-geo-corner">
      <div className="ecv-geo-corner-shape" aria-hidden="true" />
      <header className="ecv-geo-header">
        <div className="ecv-geo-avatar-slot">
          <ProfileAvatar photoUrl={d.photoUrl} initials={d.initials} shape="circle" size={102} />
        </div>
        <div className="ecv-geo-title-slot">
          <h1>{d.fullName.toUpperCase()}</h1>
          {d.headline && <p className="ecv-geo-sub">{d.headline}</p>}
          <ContactInlineBar items={d.contactItems} badgeIcons />
        </div>
      </header>

      <div className="ecv-grid-32-68">
        <aside className="ecv-col-side">
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title ecv-accent-text">SKILLS</h3>
              <BulletList bullets={d.skills.map((s) => s.name)} />
            </section>
          )}
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title ecv-accent-text">CERTIFICATIONS</h3>
              {d.certifications.map((c) => (
                <div key={c.id} className="ecv-entry">
                  <strong>{c.title}</strong>
                  {c.issuer && <p className="ecv-body-copy">{c.issuer}</p>}
                </div>
              ))}
            </section>
          )}
          {d.isVisible("projects") && d.projects.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title ecv-accent-text">KEY PROJECTS</h3>
              {d.projects.map((p) => (
                <div key={p.id} className="ecv-entry">
                  <strong>{p.title}</strong>
                  <BulletList bullets={p.bullets} />
                </div>
              ))}
            </section>
          )}
        </aside>

        <div className="ecv-col-main">
          {d.isVisible("summary") && d.summary && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title ecv-accent-text">PROFESSIONAL SUMMARY</h3>
              <p className="ecv-body-copy">{d.summary}</p>
            </section>
          )}
          <ExperienceBlock d={d} companyInline />
          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title ecv-accent-text">EDUCATION</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong>{edu.degree}</strong>
                  {edu.institution && <div className="ecv-muted">{edu.institution}</div>}
                  {edu.dates && <strong className="ecv-entry-date">{edu.dates}</strong>}
                </div>
              ))}
            </section>
          )}
          <CustomBlocks d={d} />
        </div>
      </div>
    </div>
  );
}

/* 11. Split Masthead Vertical Bar (Word_1 Addison Harris) */
export function EnhancvSplitMasthead({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-split-masthead">
      <header className="ecv-masthead-bar">
        <div className="ecv-masthead-left">
          <h1>{d.fullName.toUpperCase()}</h1>
          {d.headline && <p>{d.headline.toUpperCase()}</p>}
        </div>
        <div className="ecv-masthead-right">
          {d.contactItems.map((c, i) => (
            <div key={i} className="ecv-rail-icon-line">
              <span>{c.label}</span>
              <span className="ecv-boxed-icon"><ContactIcon kind={c.kind} size={10} /></span>
            </div>
          ))}
        </div>
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec">
          <h3 className="ecv-sec-title">SUMMARY</h3>
          <p className="ecv-body-copy is-italic">{d.summary}</p>
        </section>
      )}

      <div className="ecv-grid-32-68">
        <aside className="ecv-col-side">
          {d.achievements.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">ACHIEVEMENTS</h3>
              {d.achievements.map((a) => (
                <div key={a.id} className="ecv-entry">
                  <strong>{a.title}</strong>
                  {a.description && <p className="ecv-body-copy">{a.description}</p>}
                </div>
              ))}
            </section>
          )}
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">SKILLS</h3>
              <BulletList bullets={d.skills.map((s) => s.name)} />
            </section>
          )}
          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">EDUCATION</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong>{edu.degree}</strong>
                  {edu.institution && <div className="ecv-muted">{edu.institution}</div>}
                  {edu.dates && <div className="ecv-muted">{edu.dates}</div>}
                </div>
              ))}
            </section>
          )}
        </aside>

        <div className="ecv-col-main">
          <ExperienceBlock d={d} companyInline />
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">CERTIFICATION</h3>
              {d.certifications.map((c) => (
                <div key={c.id} className="ecv-entry">
                  <strong>{c.title}</strong>
                  {c.issuer && <p className="ecv-body-copy">{c.issuer}</p>}
                </div>
              ))}
            </section>
          )}
          <CustomBlocks d={d} />
        </div>
      </div>
    </div>
  );
}

/* 12. Clinical Pulse Two-Column (Word_2 Taylor Foster Nurse) */
export function EnhancvPulseSidebar({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-pulse">
      <div className="ecv-grid-32-68">
        <aside className="ecv-col-side ecv-pulse-left">
          <div className="ecv-stacked-contacts">
            {d.contactItems.map((c, i) => (
              <div key={i} className="ecv-boxed-contact-row">
                <span className="ecv-pulse-icon"><ContactIcon kind={c.kind} size={11} /></span>
                <span>{c.label}</span>
              </div>
            ))}
          </div>

          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec ecv-rule-top">
              <h3 className="ecv-sec-title">SKILLS</h3>
              <BulletList bullets={d.skills.map((s) => s.name)} />
            </section>
          )}

          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec ecv-rule-top">
              <h3 className="ecv-sec-title">EDUCATION</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong>{edu.degree}</strong>
                  {edu.institution && <div className="ecv-muted">{edu.institution}</div>}
                  {edu.dates && <div className="ecv-muted">{edu.dates}</div>}
                </div>
              ))}
            </section>
          )}

          {d.isVisible("languages") && d.languages.length > 0 && (
            <section className="ecv-sec ecv-rule-top">
              <h3 className="ecv-sec-title">LANGUAGES</h3>
              <p className="ecv-body-copy">{d.languages.map((l) => l.name).join("  |  ")}</p>
            </section>
          )}

          {d.references.length > 0 && (
            <section className="ecv-sec ecv-rule-top">
              <h3 className="ecv-sec-title">REFERENCES</h3>
              {d.references.map((r) => (
                <div key={r.id} className="ecv-entry">
                  <strong>{r.name}</strong>
                  {r.company && <div className="ecv-muted">{r.company}</div>}
                  {r.contact && <div className="ecv-muted">{r.contact}</div>}
                </div>
              ))}
            </section>
          )}
        </aside>

        <div className="ecv-col-main">
          <header className="ecv-header">
            <h1 className="ecv-upper-spaced">{d.fullName}</h1>
            {d.headline && <p className="ecv-headline ecv-muted">{d.headline.toUpperCase()}</p>}
            <PulseDividerRule accentColor={d.accentColor} />
          </header>

          {d.isVisible("summary") && d.summary && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">SUMMARY</h3>
              <p className="ecv-body-copy is-italic">{d.summary}</p>
            </section>
          )}
          <ExperienceBlock d={d} companyInline />
          {d.achievements.length > 0 && (
            <section className="ecv-sec ecv-rule-top">
              <h3 className="ecv-sec-title">STRENGTHS</h3>
              {d.achievements.map((a) => (
                <div key={a.id} className="ecv-entry">
                  <strong>{a.title}</strong>
                  {a.description && <p className="ecv-body-copy">{a.description}</p>}
                </div>
              ))}
            </section>
          )}
          <CustomBlocks d={d} />
        </div>
      </div>
    </div>
  );
}

/* 13. Swiss Grid Horizontal Rules (Samantha Lee / Alexandra Miller) */
export function EnhancvSwissRules({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-swiss">
      <div className="ecv-swiss-row ecv-swiss-header">
        <div className="ecv-swiss-label">
          <h1>{d.firstName}<br />{d.lastName}</h1>
          {d.headline && <p className="ecv-accent-text">{d.headline}</p>}
        </div>
        <div className="ecv-swiss-content ecv-heavy-bar-top">
          {d.location && <div>{d.location}</div>}
          {d.phone && <div className="ecv-accent-text">{d.phone}</div>}
          {d.email && <div className="ecv-accent-text">{d.email}</div>}
          {d.links[0] && <div className="ecv-muted">{d.links[0].short}</div>}
        </div>
      </div>

      {d.isVisible("summary") && d.summary && (
        <div className="ecv-swiss-row">
          <div className="ecv-swiss-label"><span className="ecv-dash-mark">—</span><strong>Summary</strong></div>
          <div className="ecv-swiss-content ecv-heavy-bar-top"><p className="ecv-body-copy">{d.summary}</p></div>
        </div>
      )}

      {d.isVisible("skills") && d.skills.length > 0 && (
        <div className="ecv-swiss-row">
          <div className="ecv-swiss-label"><span className="ecv-dash-mark">—</span><strong>Skills</strong></div>
          <div className="ecv-swiss-content ecv-heavy-bar-top"><p className="ecv-body-copy">{d.skills.map((s) => s.name).join(" • ")}</p></div>
        </div>
      )}

      {d.isVisible("experience") && d.experiences.length > 0 && (
        <div className="ecv-swiss-row">
          <div className="ecv-swiss-label"><span className="ecv-dash-mark">—</span><strong>Experience</strong></div>
          <div className="ecv-swiss-content ecv-heavy-bar-top">
            {d.experiences.map((exp) => (
              <article key={exp.id} className="ecv-entry">
                <strong>{exp.company ? `${exp.company} / ` : ""}<span className="ecv-regular">{exp.role}</span></strong>
                <div className="ecv-muted">{[exp.dates, exp.location].filter(Boolean).join(", ")}</div>
                <BulletList bullets={exp.bullets} />
              </article>
            ))}
          </div>
        </div>
      )}

      {d.isVisible("education") && d.education.length > 0 && (
        <div className="ecv-swiss-row">
          <div className="ecv-swiss-label"><span className="ecv-dash-mark">—</span><strong>Education</strong></div>
          <div className="ecv-swiss-content ecv-heavy-bar-top">
            {d.education.map((edu) => (
              <div key={edu.id} className="ecv-entry">
                <strong>{edu.institution ? `${edu.institution} / ` : ""}<span className="ecv-regular">{edu.degree}</span></strong>
                <div className="ecv-muted">{[edu.dates, edu.location].filter(Boolean).join(", ")}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {d.isVisible("certifications") && d.certifications.length > 0 && (
        <div className="ecv-swiss-row">
          <div className="ecv-swiss-label"><span className="ecv-dash-mark">—</span><strong>Certifications</strong></div>
          <div className="ecv-swiss-content ecv-heavy-bar-top">
            <BulletList bullets={d.certifications.map((c) => `${c.title}${c.issuer ? ` — ${c.issuer}` : ""}`)} />
          </div>
        </div>
      )}
      <CustomBlocks d={d} />
    </div>
  );
}

/* 14. Boxed Operations Frame (Mateo Rivera Operations Manager) */
export function EnhancvFrameBox({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-frame-box ecv-bleed-two-col">
      <aside className="ecv-tinted-gray-rail">
        <div className="ecv-navy-photo-wrap">
          <ProfileAvatar photoUrl={d.photoUrl} initials={d.initials} shape="circle" size={96} />
        </div>
        {d.isVisible("summary") && d.summary && (
          <p className="ecv-body-copy ecv-mt-8">{d.summary}</p>
        )}
        {d.isVisible("certifications") && d.certifications.length > 0 && (
          <section className="ecv-sec ecv-rule-top">
            <h3 className="ecv-sec-title ecv-accent-text">CERTIFICATIONS &amp; AFFILIATIONS</h3>
            <BulletList bullets={d.certifications.map((c) => c.title)} />
          </section>
        )}
        {d.isVisible("education") && d.education.length > 0 && (
          <section className="ecv-sec ecv-rule-top">
            <h3 className="ecv-sec-title ecv-accent-text">EDUCATION</h3>
            {d.education.map((edu) => (
              <div key={edu.id} className="ecv-entry">
                <strong>{edu.degree}</strong>
                {edu.institution && <div>{edu.institution}</div>}
                {edu.dates && <div className="ecv-muted">{edu.dates}</div>}
              </div>
            ))}
          </section>
        )}
      </aside>

      <div className="ecv-main-pane">
        <header className="ecv-frame-header">
          <div>
            <h1 className="ecv-accent-text">{d.firstName.toUpperCase()}<br />{d.lastName.toUpperCase()}</h1>
            {d.headline && <p className="ecv-headline">{d.headline}</p>}
          </div>
          <div className="ecv-stacked-contacts">
            {d.contactItems.map((c, i) => (
              <div key={i} className="ecv-boxed-contact-row">
                <span className="ecv-accent-text"><ContactIcon kind={c.kind} size={11} /></span>
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        </header>

        <div className="ecv-frame-box-border">
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-frame-box-sec">
              <h3 className="ecv-sec-title ecv-accent-text">CORE COMPETENCIES</h3>
              <BulletList bullets={d.skills.map((s) => s.name)} />
            </section>
          )}
          {d.isVisible("experience") && d.experiences.length > 0 && (
            <section className="ecv-frame-box-sec">
              <h3 className="ecv-sec-title ecv-accent-text">EXPERIENCE</h3>
              {d.experiences.map((exp) => (
                <article key={exp.id} className="ecv-entry">
                  <strong>{exp.role.toUpperCase()}{exp.company ? ` – ${exp.company}` : ""}</strong>
                  {exp.dates && <div className="ecv-muted">{exp.dates}</div>}
                  <BulletList bullets={exp.bullets} />
                </article>
              ))}
            </section>
          )}
          <CustomBlocks d={d} />
        </div>
      </div>
    </div>
  );
}

/* 15. Bicolor Header & Skill Bars (Marcus Rivera Busser / Ethan Smith Accounting) */
export function EnhancvSplitBicolorName({ d }) {
  return (
    <div className="ecv-doc ecv-tpl-bicolor">
      <header className="ecv-header is-centered">
        <h1 className="ecv-bicolor-title">
          <span>{d.firstName.toUpperCase()} </span>
          <span className="ecv-accent-text">{d.lastName.toUpperCase()}</span>
        </h1>
        <div className="ecv-dual-bar-contact">
          <ContactInlineBar items={d.contactItems} separator="  |  " />
        </div>
      </header>

      {d.isVisible("summary") && d.summary && (
        <section className="ecv-sec ecv-rule-accent-bottom">
          <h3 className="ecv-sec-title">ABOUT ME</h3>
          <p className="ecv-body-copy">{d.summary}</p>
        </section>
      )}

      <div className="ecv-grid-32-68 ecv-vertical-accent-divider">
        <aside className="ecv-col-side">
          {d.isVisible("languages") && d.languages.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">LANGUAGES</h3>
              {d.languages.map((l) => (
                <div key={l.id}>{l.name} ({l.levelText})</div>
              ))}
            </section>
          )}
          {d.isVisible("certifications") && d.certifications.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">CERTIFICATIONS</h3>
              {d.certifications.map((c) => (
                <div key={c.id} className="ecv-entry">
                  <strong>{c.title}</strong>
                  {c.issuer && <div className="ecv-muted">{c.issuer}</div>}
                </div>
              ))}
            </section>
          )}
          {d.references.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">REFERENCES</h3>
              {d.references.map((r) => (
                <div key={r.id} className="ecv-entry">
                  <strong>{r.name}</strong>
                  {r.company && <div className="ecv-muted">{r.company}</div>}
                  {r.contact && <div className="ecv-muted">{r.contact}</div>}
                </div>
              ))}
            </section>
          )}
        </aside>

        <div className="ecv-col-main">
          <ExperienceBlock d={d} bulletStyle="circle" companyInline />
          {d.isVisible("projects") && d.projects.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">PROJECTS</h3>
              {d.projects.map((p) => (
                <div key={p.id} className="ecv-entry">
                  <strong>{p.title}</strong>
                  <BulletList bullets={p.bullets} style="circle" />
                </div>
              ))}
            </section>
          )}
          {d.isVisible("education") && d.education.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">EDUCATION</h3>
              {d.education.map((edu) => (
                <div key={edu.id} className="ecv-entry">
                  <strong>{edu.degree}</strong>
                  <div className="ecv-muted">{[edu.institution, edu.dates].filter(Boolean).join(" | ")}</div>
                </div>
              ))}
            </section>
          )}
          {d.isVisible("skills") && d.skills.length > 0 && (
            <section className="ecv-sec">
              <h3 className="ecv-sec-title">SKILLS</h3>
              {d.skills.slice(0, 8).map((s, i) => (
                <div key={i} className="ecv-skill-bar-row">
                  <span>{s.name}</span>
                  {s.level ? <ProgressSkillBar level={s.level} /> : null}
                </div>
              ))}
            </section>
          )}
          <CustomBlocks d={d} />
        </div>
      </div>
    </div>
  );
}
