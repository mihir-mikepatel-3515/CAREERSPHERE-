"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BriefcaseBusiness, Check, ChevronLeft, ChevronRight,
  Download, FileText, Globe, Mail, MapPin, Pause, Play, Search, Sparkles, UserRound,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useWebsite } from "@/context/Website";
import s from "./Workflow.module.css";

const duration = 5000;
const icons = { profile: UserRound, documents: FileText, portfolio: Globe, jobs: BriefcaseBusiness };

function Identity() {
  return <div className={s.identity}>
    <b>AP</b>
    <div><strong>Aarav Patel</strong><small>Frontend Developer · Ahmedabad</small></div>
  </div>;
}

function Profile() {
  return <>
    <Identity />
    <div className={s.panel}>
      <div className={s.line}><strong>Profile strength</strong><Sparkles size={17} /></div>
      <div className={s.meter}><div /></div>
      {["Personal information", "Work experience", "Technical skills"].map((label, i) =>
        <div className={s.entry} key={label} style={{ "--order": i }}>
          <Check size={16} />{label}
        </div>)}
    </div>
  </>;
}

function Documents() {
  return <div className={s.documents}>
    <div className={s.templates}>
      <strong>Templates</strong>
      <span>Resume</span><span>Academic CV</span>
      <small><Download size={14} /> PDF</small>
    </div>
    <div className={s.paperStack}>
      {["Resume", "Academic CV"].map((format, index) =>
        <div className={s.sheet} key={format}>
          <span>Aarav Patel</span><span>{format}</span>
          {[index ? "Education" : "Experience", index ? "Research" : "Projects", "Skills"].map(title =>
            <div key={title}><b>{title}</b><i /><i /></div>)}
        </div>)}
    </div>
  </div>;
}

function Portfolio() {
  return <>
    <div className={s.panel}>
      <div className={s.line}><Mail size={18} /><strong>Cover letter</strong><Check size={16} /></div>
      <small>Dear Hiring Manager,</small>
      <i /><i />
    </div>
    <div className={s.site}>
      <div className={s.line}><strong>Online portfolio</strong><span className={s.badge}>● Live</span></div>
      <Identity />
      <div className={s.address}>/p/aarav-patel <ArrowUpRight size={15} /></div>
    </div>
  </>;
}

function Jobs() {
  return <>
    <div className={s.query}><Search size={16} />Frontend Developer<span>Remote</span></div>
    <div className={s.results}>
      {["Frontend Developer", "React Developer", "UI Engineer"].map((role, i) =>
        <div className={s.job} key={role}>
          <BriefcaseBusiness size={18} />
          <div><strong>{role}</strong><small><MapPin size={12} />{["Gujarat · On-site", "India · Remote", "Global · Remote"][i]}</small></div>
          <ArrowRight size={16} />
        </div>)}
    </div>
  </>;
}

const previews = { profile: Profile, documents: Documents, portfolio: Portfolio, jobs: Jobs };

function Stage({ id, videoSrc, running }) {
  const player = useRef(null);
  const [failed, setFailed] = useState(false);
  const Preview = previews[id];
  useEffect(() => {
    const video = player.current;
    if (!video) return;
    if (!running) {
      video.pause();
      return;
    }
    let current = true;
    video.play().catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [running]);

  if (videoSrc && !failed) {
    return <video ref={player} src={videoSrc} muted playsInline preload="metadata" onError={() => setFailed(true)} />;
  }
  return <div className={s.scene}><Preview /></div>;
}

export default function Workflow({ steps }) {
  const { ready, isAuthenticated, currentUser } = useAuth();
  const { eyebrow, title, accent, description } = useWebsite();
  const startHref = currentUser?.role === "admin" ? "/admin/dashboard" : isAuthenticated ? "/candidate/dashboard" : "/register";
  const section = useRef(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [selectedStill, setSelectedStill] = useState(false);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);
  const running = playing && visible && !hover;
  const current = steps[index];

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    function syncVisibility() {
      setVisible(inView && !document.hidden);
    }
    function syncMotion() {
      if (motion.matches) setPlaying(false);
    }
    function onOtherDemoPlay(event) {
      if (event?.detail && event.detail !== "workflow") {
        setPlaying(false);
      }
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        syncVisibility();
      },
      { threshold: 0.25 }
    );
    observer.observe(section.current);
    syncMotion();
    motion.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("cs-demo-play", onOtherDemoPlay);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("cs-demo-play", onOtherDemoPlay);
    };
  }, []);

  function move(offset, manual = false) {
    if (manual) {
      setPlaying(false);
      setSelectedStill(true);
    } else {
      setSelectedStill(!playing);
    }
    setIndex(previous => (previous + offset + steps.length) % steps.length);
  }

  return <section ref={section} aria-labelledby="workflow-eyebrow workflow-title" className={s.workflow}
    style={{ "--cycle": duration + "ms", "--play-state": running ? "running" : "paused" }}>
    <div className={s.showcase}>
      <div className={s.leftCol}>
        <header className={s.introHeader}>
          <span id="workflow-eyebrow" className={s.eyebrow}>{eyebrow}</span>
          <h1 id="workflow-title">{title} <span>{accent}</span></h1>
          <p>{description}</p>
        </header>
        <div className={s.ctaRow}>
          {ready ? <Link className={s.start} href={startHref} prefetch={false}>{isAuthenticated ? "Open Dashboard →" : "Get Started Free →"}</Link>
            : <span className={s.start} aria-busy="true">Get Started Free →</span>}
        </div>
        <div className={s.steps} role="group" aria-label="Walkthrough steps">
          {steps.map(({ id, title, description }, i) => {
            const Icon = icons[id];
            const selected = i === index;
            return <button type="button" key={id} aria-pressed={selected} aria-controls="workflow-stage"
              onClick={() => { setPlaying(false); setSelectedStill(true); setIndex(i); }}>
              <span className={s.icon}><Icon size={19} /></span>
              <span><strong>{title}</strong><small>{description}</small></span>
              {selected && <span className={s.timer} aria-hidden="true" onAnimationEnd={() => move(1)} />}
            </button>;
          })}
        </div>
      </div>
      <div className={s.frame}>
        <div className={s.chrome}><span /><span /><span /><b>CareerSphere</b><small>Demo</small></div>
        <div id="workflow-stage" className={s.stage} data-still={selectedStill} aria-hidden="true"
          onPointerEnter={event => { if (event.pointerType === "mouse") setHover(true); }}
          onPointerLeave={() => setHover(false)}>
          <Stage key={current.id} {...current} running={running} />
        </div>
        <div className={s.controls}>
          <span aria-live={playing ? "off" : "polite"}>{index + 1} / {steps.length}</span>
          <button type="button" aria-label="Previous step" onClick={() => move(-1, true)}><ChevronLeft size={19} /></button>
          <button type="button" onClick={() => {
            const nextPlaying = !playing;
            if (nextPlaying) window.dispatchEvent(new CustomEvent("cs-demo-play", { detail: "workflow" }));
            setSelectedStill(false);
            setPlaying(nextPlaying);
          }}>
            {playing ? <Pause size={15} /> : <Play size={15} />}{playing ? "Pause" : "Play"}
          </button>
          <button type="button" aria-label="Next step" onClick={() => move(1, true)}><ChevronRight size={19} /></button>
        </div>
      </div>
    </div>
    <p className={s.audience}>Built for Students · Graduates · Professionals · Job Seekers · Academics</p>
  </section>;
}
