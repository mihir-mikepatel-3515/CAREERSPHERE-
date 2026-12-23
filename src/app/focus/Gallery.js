"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Columns2, Palette, ChevronDown } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Workflow from "./Workflow";
import HeroDemo from "./HeroDemo";
import TemplateCarousel from "./TemplateCarousel";
import PortfolioHeroDemo from "./PortfolioHeroDemo";
import PortfolioCarousel from "./PortfolioCarousel";
import { PORTFOLIO_TEMPLATES } from "@/data/portfolioTemplates";
import PortfolioPreview from "@/app/components/portfolio/PortfolioPreview";
import v from "./Welcome.module.css";
import { useWebsite } from "@/context/Website";
import Link from "next/link";
import Footer from "@/app/components/layout/Footer";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import StudioPaper from "./StudioPaper";
import {palette} from "./StudioTools";
import s from "./Focus.module.css";

const choices = [
  ["classic-slate", "Classic", "Simple, single-column work history"],
  ["modern-cyan-banner", "Modern", "Bright heading and spacious sections"],
  ["executive-navy-sidebar", "Executive", "Navy sidebar for senior roles"],
  ["google-tech-bar", "Technical", "Compact technical experience"],
  ["timeline-accent", "Fresher", "A timeline for projects and placements"],
  ["google-college-stripe", "Student", "Education and campus projects"],
  ["botanical-editorial", "Creative", "An editorial layout with personality"],
  [
    "high-performer-photo",
    "Contemporary",
    "Portrait with clear section dividers",
  ],
  ["dark-sidebar-left", "Skills First", "Skills in a prominent left column"],
  ["double-rule-serif", "Academic CV", "Serif type for academic records"],
  ["swiss-rules", "Professional CV", "Structured experience with fine rules"],
  ["navy-top-banner", "International CV", "Strong title and contact header"],
];
export const designs = choices.map(([key, name, description]) => ({
  ...RESUME_TEMPLATES.find((t) => t.id === "enhancv-" + key),
  name,
  description,
  type: name.endsWith("CV") ? "cv" : "resume",
}));
for(const template of RESUME_TEMPLATES){
  if(!designs.some(x=>x.id===template.id))designs.push({...template,type:/serif|pulse|editorial-quad|sky-sidebar/.test(template.id)?"cv":"resume"});
}
export const sample = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex@example.org",
    location: "Ahmedabad, India",
  },
  professionalHeadline: "Product Designer",
  professionalSummary:
    "I design digital tools that make public services easier to use.",
  workExperience: [
    {
      jobTitle: "Product Designer",
      company: "Design Studio",
      startDate: "2022",
      isCurrent: true,
      responsibilities:
        "Led user research and prototyping for an accessible transit app.\nCreated a shared component library.",
    },
  ],
  education: [
    { degree: "BA Design", institution: "School of Design", endDate: "2021" },
  ],
  technicalSkills: ["Research", "Illustration", "Figma", "Prototyping"],
  projects: [
    {
      projectName: "City map",
      description: "Accessible wayfinding for local commuters.",
    },
  ],
};

export function Gallery({ type, choose, small = false, profile,selected }) {
  const [preview,setPreview]=useState(null);
  const [filter,setFilter]=useState("All styles");
  const [colors,setColors]=useState({});
  const { hiddenTemplates=[] }=useWebsite();
  const active=designs.filter(d=>!hiddenTemplates.includes(d.id)&&(!type||type===d.type));
  const options=small?[...active.filter(d=>d.type==="resume").slice(0,4),...active.filter(d=>d.type==="cv").slice(0,2)]:
    active.filter(d=>filter==="All styles"||filter===d.category||filter===(d.twoColumn?"Double Column":"Single Column")||(filter==="ATS-Friendly"&&!d.twoColumn));
  const source=profile?.personalInfo?.fullName?profile:sample;
  return <>
    {!small&&<div className={s.row}>{["All styles","Single Column","Double Column","Modern","Minimal","Technical","Executive","Academic","Creative","Professional","ATS-Friendly"].map(t=>
      <button key={t} aria-pressed={filter===t} onClick={()=>setFilter(t)}>{t}</button>)}</div>}
    <div className={s.gallery+" "+v.samples}>
    {options.map(d=>{
      const design={...d,accent:colors[d.id]};
      return <article key={d.id} className={v.tile}>
        <button onClick={()=>setPreview(design)} aria-label={"Preview "+d.name}>
          <Sheet design={design} profile={source}/>
          <strong>{selected===d.id?"✓ ":""}{d.name}</strong>
        </button>
        <small>{d.category} · {d.twoColumn?"Double":"Single"} column</small>
        {!small&&<div className={s.row}>{palette(d.id).map(color=>
          <button key={color} style={{background:color,width:22,height:22,padding:0,borderRadius:"50%"}} aria-label={d.name+" "+color} onClick={()=>setColors({...colors,[d.id]:color})}/>)}</div>}
        {choose?<button className={s.line} onClick={()=>choose(d.id,design.accent)} aria-label={"Use "+d.name}>Use This Template →</button>:<Link href={url(design)}>Use This Template →</Link>}
      </article>
    })}
    {!options.length&&<button className={s.line} onClick={()=>setFilter("All styles")}>No matching designs · Clear style filter</button>}
    </div>
    {preview&&<Preview design={preview} profile={source} choose={choose} close={()=>setPreview(null)}/>}
  </>;
}
const LANDING_FAQS = [
  {
    q: "Is CareerSphere free to use?",
    a: "Yes. You can build your Master Profile, create ATS-ready resumes, academic CVs, and cover letters, publish an online portfolio, and search jobs on CareerSphere without paid plans.",
  },
  {
    q: "How does the Master Profile work?",
    a: "You enter or extract your career details once into your Master Profile and approve every change before saving. Your approved profile then populates your resumes, CVs, cover letters, and portfolio automatically.",
  },
  {
    q: "Are CareerSphere resumes ATS-friendly?",
    a: "CareerSphere formats resumes and CVs with clean semantic headings, selectable text, and structured sections designed for standard Applicant Tracking Systems.",
  },
  {
    q: "Can I download my resume, CV, and cover letter as a PDF?",
    a: "Yes. Once your Master Profile reaches 50% completion, you can export your saved resumes, CVs, and cover letters as downloadable PDF files.",
  },
  {
    q: "Can I publish my own online portfolio?",
    a: "Yes. After reaching 50% Master Profile completion, you can customize your Online Portfolio, publish a shareable link, or download a self-contained HTML copy.",
  },
  {
    q: "How much of my Master Profile must I complete before using the Career Kit?",
    a: "You need at least 50% Master Profile completion to unlock the Resume / CV Builder, Cover Letter Builder, and Online Portfolio. Job search is always open.",
  },
];

function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <section className={v.faqSection} aria-labelledby="landing-faq-title">
      <h2 id="landing-faq-title">Frequently Asked Questions</h2>
      <div className={v.faqList}>
        {LANDING_FAQS.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `landing-faq-panel-${index}`;
          const btnId = `landing-faq-btn-${index}`;
          return (
            <div key={item.q} className={v.faqItem}>
              <button
                id={btnId}
                type="button"
                className={v.faqTrigger}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={isOpen ? v.faqChevronOpen : v.faqChevron}
                />
              </button>
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                hidden={!isOpen}
                className={v.faqPanel}
              >
                <p>{item.a}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Landing({ all = false, demos, initialFilter = "all" }) {
  const { currentUser } = useAuth();
  const buildHref =
    currentUser?.role === "admin"
      ? "/admin/dashboard"
      : currentUser
        ? "/candidate/resume"
        : "/register?next=%2Fcandidate%2Fresume";
  const importHref =
    currentUser?.role === "admin"
      ? "/admin/dashboard"
      : currentUser
        ? "/candidate/dashboard?mode=upload"
        : "/register?next=%2Fcandidate%2Fdashboard%3Fmode%3Dupload";
  const portfolioHref =
    currentUser?.role === "admin"
      ? "/admin/dashboard"
      : currentUser
        ? "/candidate/portfolio"
        : "/register?next=%2Fcandidate%2Fportfolio";
  const [templateFilter, setTemplateFilter] = useState(initialFilter);
  return (
    <div className={s.public}>
      <main className={all ? s.wrap : s.wrap + " " + v.home}>
        {all ? (
          <>
            <h1>Resume, CV and Portfolio templates</h1>
            <p>Choose a design to get started. You can change it later.</p>
            <div className={s.row} role="group" aria-label="Filter templates by document type">
              {[
                ["all", "All"],
                ["resume", "Resume"],
                ["cv", "CV"],
                ["portfolio", "Portfolio"],
              ].map(([key, text]) => (
                <button
                  key={key}
                  type="button"
                  className={templateFilter === key ? s.primary : s.line}
                  aria-pressed={templateFilter === key}
                  onClick={() => setTemplateFilter(key)}
                >
                  {text}
                </button>
              ))}
            </div>
            {templateFilter === "portfolio" ? (
              <div className={s.gallery + " " + v.samples}>
                {PORTFOLIO_TEMPLATES.map((tpl) => (
                  <article key={tpl.id} className={v.tile}>
                    <div className={v.portfolioMiniFrame} aria-hidden="true">
                      <PortfolioPreview profile={sample} template={tpl.id} isMiniature />
                    </div>
                    <strong>{tpl.name}</strong>
                    <small>{tpl.description}</small>
                    <Link href={`/candidate/portfolio?template=${encodeURIComponent(tpl.id)}`}>
                      Use This Template →
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <Gallery type={templateFilter === "all" ? undefined : templateFilter} />
            )}
          </>
        ) : (
          <>
            <div className={v.showcase}>
              <header>
                <h1>Land more interviews with <br />CareerSphere’s AI Resume Builder</h1>
                <p>
                  Build an ATS-ready resume from your Master Profile. Tailor it to a job, create a matching cover letter and publish your portfolio.
                </p>
                <div className={s.row}>
                  <Link className={s.primary} href={buildHref}>
                    Build My Resume →
                  </Link>
                  <Link href={importHref}>Import Existing Resume</Link>
                </div>
                <small>✓ Review every AI suggestion　 ✓ Download as PDF</small>
              </header>
              <HeroDemo />
            </div>
            <section className={v.collection} aria-label="Resume Templates">
              <h2>Pick a template and build your resume in minutes</h2>
              <TemplateCarousel />
              <ul className={v.benefits}>
                <li><CheckCircle2 />ATS-friendly layouts</li>
                <li><Palette />Custom fonts and colors</li>
                <li><Columns2 />One or two columns</li>
              </ul>
              <Link href="/templates">Browse Resume &amp; CV Templates →</Link>
            </section>
            <Workflow steps={demos} />
            <div className={v.showcase} aria-label="Online Portfolio Builder">
              <header>
                <h2>Your resume deserves its own website.</h2>
                <p>
                  Transform your professional experience into a beautiful, shareable online portfolio. No coding required.
                </p>
                <div className={s.row}>
                  <Link className={s.primary} href={portfolioHref}>
                    Create My Portfolio →
                  </Link>

                </div>
              </header>
              <PortfolioHeroDemo />
            </div>
            <section className={v.collection} aria-label="Portfolio Templates">
              <h2>Choose a style for your portfolio</h2>
              <PortfolioCarousel />
              <Link href="/templates?type=portfolio">Browse Portfolio Templates →</Link>
            </section>
            <section className={v.paths} aria-label="Explore career tools">
              {[
                ["Check your resume","Review wording, formatting and job keywords.","/candidate/ats"],
                ["Write a cover letter","Match your resume and address the hiring team.","/candidate/cover-letters"],
                ["Publish your work","Turn approved projects into a shareable site.","/candidate/portfolio"],
                ["Explore job openings","Search by role, location and remote options.","/jobs"]
              ].map(([title,detail,href])=><Link key={href} href={href}><strong>{title} →</strong><span>{detail}</span></Link>)}
            </section>
            <FaqAccordion />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
export function url(d) {
  return "/candidate/" + d.type + "?template=" + d.id+(d.accent?"&accent="+encodeURIComponent(d.accent):"");
}
export function Sheet({ design, profile = sample }) {
  const ref = useRef(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      entry.target.style.setProperty(
        "--ratio",
        String(entry.contentRect.width / 794),
      ),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={v.paper} inert aria-hidden="true">
      <div>
        <StudioPaper thumbnail template={design.id} profile={profile} customization={design.accent?{accentColor:design.accent}:{}} />
      </div>
    </div>
  );
}
export function Preview({ design, profile, close,choose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      closedby="any"
      className={v.dialog}
      ref={ref}
      onClose={close}
      aria-label={design.name + " preview"}
    >
      <div>
        <strong>{design.name}</strong>
        {choose?<button onClick={()=>choose(design.id,design.accent)}>Use This Template</button>:<Link href={url(design)}>Use Template</Link>}
        <button type="button" onClick={() => ref.current.close()}>
          Close
        </button>
      </div>
      <div style={{overflow:"auto"}}><StudioPaper template={design.id} profile={profile} customization={design.accent?{accentColor:design.accent}:{}} /></div>
    </dialog>
  );
}
