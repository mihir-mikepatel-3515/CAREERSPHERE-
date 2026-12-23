import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import s from "./Focus.module.css";

export function NextStep({ message, href, action }) {
  return <aside className={s.nextStep}>
    <Sparkles size={18} aria-hidden="true" />
    <span>{message}</span>
    <Link href={href}>{action} <ArrowRight size={15} /></Link>
  </aside>;
}

export function Empty({ icon: Icon, children, href, action }) {
  return <div className={s.empty}>
    <Icon size={28} aria-hidden="true" />
    <p>{children}</p>
    <Link href={href}>{action} →</Link>
  </div>;
}

export function Strength({ label, percent, hint, onHint }) {
  return <div className={s.strength}>
    <strong>{label} · {percent}%</strong>
    <progress aria-label={label} max="100" value={percent} />
    {hint && <button type="button" onClick={onHint}>{hint} →</button>}
  </div>;
}

export function Journey({ progress, documentReady, letter, published, applied }) {
  const ready = progress.resumeUnlocked;
  const portfolioReady = progress.portfolioUnlocked;
  const milestones = [
    ["Build Master Profile", progress.percentage + "% complete", "profile", ready],
    ["Create ATS Resume / CV", documentReady ? "Document saved" : "Choose a template", "resume", documentReady],
    ["Cover Letter & Portfolio", [letter && "Letter created", published && "Portfolio live"].filter(Boolean).join(" · ") || "Prepare your materials", letter ? "portfolio" : "cover-letters", letter && published],
    ["Find & Apply", applied ? "Application confirmed" : "Explore jobs", "jobs", applied],
  ];
  const pending = milestones.findIndex(item => !item[3]);
  const active = pending < 0 ? 3 : pending;
  const destination = active === 2 && letter && !portfolioReady ? "profile" : milestones[active][2];
  const action = ["Build Master Profile", "Create Resume", !letter ? "Create Cover Letter" :
    portfolioReady ? "Publish Portfolio" : "Reach 80% for Portfolio", "Find Jobs"][active];
  return <section className={s.box} aria-label="Career journey">
    <h2>Your career journey</h2>
    <div className={s.journey}>
      {milestones.map(([title, detail, path, done], index) =>
        <Link key={title} href={"/candidate/" + path} aria-current={index === active ? "step" : undefined}>
          <b>{done ? <Check size={17} aria-label="Ready" /> : index + 1}</b>
          <strong>{title}</strong><small>{detail}</small>
        </Link>)}
    </div>
    <Link className={s.primary} style={{justifySelf:"start"}} href={"/candidate/" + destination}>Continue: {action} →</Link>
  </section>;
}
