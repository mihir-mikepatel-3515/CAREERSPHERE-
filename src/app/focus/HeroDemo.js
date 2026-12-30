"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  Check,
  Download,
  FileText,
  Globe,
  Mail,
  MousePointer2,
  Pause,
  Play,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getProfileData } from "@/lib/profileManager";
import s from "./HeroDemo.module.css";

const SCENES = [
  { id: "input", label: "1. Input", title: "Enter Career Information", duration: 4000 },
  { id: "extract", label: "2. Extract", title: "AI Information Extraction", duration: 3000 },
  { id: "review", label: "3. Approve", title: "Master Profile Review", duration: 3000 },
  { id: "generate", label: "4. Resume", title: "Resume Generation", duration: 4000 },
  { id: "customize", label: "5. Templates", title: "Template Customization", duration: 4000 },
  { id: "optimize", label: "6. AI Polish", title: "AI Optimization", duration: 5000 },
  { id: "ready", label: "7. Career Kit", title: "Career Ready", duration: 5000 },
];

const TYPED_TEXT =
  "I am Aarav Mehta, Full Stack Engineer in Bengaluru. 3+ years at TechNova building Next.js & Node.js apps. BTech CS from NIT (2022). Skills: React, TypeScript, PostgreSQL. Built CareerTrack app.";

const TEMPLATES = [
  { id: "single", name: "Single Column", accent: "#2563eb", twoCol: false, font: "Inter, sans-serif" },
  { id: "double", name: "Double Column", accent: "#0f766e", twoCol: true, font: "Inter, sans-serif" },
  { id: "modern", name: "Modern", accent: "#1d4ed8", twoCol: true, font: "Inter, sans-serif" },
  { id: "executive", name: "Executive", accent: "#1e293b", twoCol: true, font: "Georgia, serif" },
  { id: "technical", name: "Technical", accent: "#4338ca", twoCol: false, font: "ui-monospace, monospace" },
];

export default function HeroDemo() {
  const { currentUser } = useAuth();
  const rootRef = useRef(null);
  const tabId = useId();
  const [{ sceneIdx, sceneTick }, setScene] = useState({ sceneIdx: 0, sceneTick: 0 });
  const [playing, setPlaying] = useState(false);
  const [inView, setInView] = useState(true);
  const [identity, setIdentity] = useState({ name: "Your Name", role: "Product Designer", initials: "YN" });

  useEffect(() => {
    if (!currentUser?.id) {
      queueMicrotask(() => setIdentity({ name: "Your Name", role: "Product Designer", initials: "YN" }));
      return;
    }
    const p = getProfileData();
    const name = p?.personalInfo?.fullName?.trim() || currentUser.name?.trim() || "Your Name";
    const role = p?.professionalHeadline?.trim() || "Product Designer";
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "YN";
    queueMicrotask(() => setIdentity({ name, role, initials }));
  }, [currentUser?.id, currentUser?.name]);

  const activeScene = SCENES[sceneIdx];
  const isRunning = playing && inView;

  // Pause outside the viewport or while the tab is hidden.
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      if (motion.matches) {
        setPlaying(false);
        setScene({ sceneIdx: 3, sceneTick: 0 });
      }
    };
    syncMotion();
    motion.addEventListener("change", syncMotion);

    let visible = true;
    const syncVis = () => setInView(visible && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        syncVis();
      },
      { threshold: 0.15 }
    );
    if (rootRef.current) observer.observe(rootRef.current);
    function onOtherDemoPlay(event) {
      if (event?.detail && event.detail !== "studio") {
        setPlaying(false);
      }
    }
    window.addEventListener("cs-demo-play", onOtherDemoPlay);
    document.addEventListener("visibilitychange", syncVis);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      window.removeEventListener("cs-demo-play", onOtherDemoPlay);
      document.removeEventListener("visibilitychange", syncVis);
    };
  }, []);

  // Single 250ms ticker drives both scene progression and sub-animations cleanly
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      setScene(({ sceneIdx, sceneTick }) => {
        const nextTick = sceneTick + 1;
        if (nextTick * 250 >= SCENES[sceneIdx].duration) {
          return { sceneIdx: (sceneIdx + 1) % SCENES.length, sceneTick: 0 };
        }
        return { sceneIdx, sceneTick: nextTick };
      });
    }, 250);
    return () => clearInterval(id);
  }, [isRunning]);

  function selectScene(index) {
    setPlaying(false);
    setScene({ sceneIdx: index, sceneTick: 0 });
  }

  function handleSceneKey(event) {
    const last = SCENES.length - 1;
    const targets = {
      ArrowLeft: (sceneIdx + last) % SCENES.length,
      ArrowRight: (sceneIdx + 1) % SCENES.length,
      Home: 0,
      End: last,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const index = targets[event.key];
    selectScene(index);
    event.currentTarget.querySelectorAll('[role="tab"]')[index].focus();
  }

  const elapsedMs = sceneTick * 250;
  const typedLen = !isRunning
    ? TYPED_TEXT.length
    : Math.min(TYPED_TEXT.length, 28 + Math.floor((elapsedMs / 3200) * (TYPED_TEXT.length - 28)));
  const approved = !isRunning || (sceneIdx === 2 && elapsedMs >= 1400);
  const tplIdx = sceneIdx === 4 && isRunning ? Math.floor(elapsedMs / 750) % TEMPLATES.length : 0;
  const aiAccepted = !isRunning || (sceneIdx === 5 && elapsedMs >= 2000);
  const downloaded = !isRunning || (sceneIdx === 6 && elapsedMs >= 1000);
  const currentTpl = TEMPLATES[tplIdx];

  return (
    <section
      ref={rootRef}
      className={s.shell}
      aria-label="CareerSphere interactive product demonstration"
    >
      <div className={s.chrome}>
        <div className={s.dots} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className={s.chromeTitle}>CareerSphere Studio · {activeScene.title}</span>
        <button
          type="button"
          className={s.playBtn}
          onClick={() => {
            const next = !playing;
            if (next) window.dispatchEvent(new CustomEvent("cs-demo-play", { detail: "studio" }));
            setPlaying(next);
          }}
          aria-label={playing ? "Pause product demonstration" : "Play product demonstration"}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
          <span>{playing ? "Pause" : "Play"}</span>
        </button>
      </div>

      <div className={s.timeline} role="tablist" aria-label="Demonstration scenes" onKeyDown={handleSceneKey}>
        {SCENES.map((sc, i) => (
          <button
            key={sc.id}
            type="button"
            role="tab"
            id={`${tabId}-tab-${i}`}
            aria-controls={`${tabId}-panel`}
            tabIndex={i === sceneIdx ? 0 : -1}
            aria-selected={i === sceneIdx}
            className={`${s.stepBtn} ${i === sceneIdx ? s.stepBtnActive : ""}`}
            onClick={() => selectScene(i)}
          >
            {sc.label}
          </button>
        ))}
      </div>

      <div className={s.stage} role="tabpanel" id={`${tabId}-panel`}
        aria-labelledby={`${tabId}-tab-${sceneIdx}`} tabIndex={0}>
        {/* Scene 1: Enter Career Information */}
        {sceneIdx === 0 && (
          <div className={s.scene} key="input">
            <div className={s.cardHeader}>
              <Sparkles size={16} />
              <strong>Tell us about yourself</strong>
              <span className={s.uploadChip}>
                <Upload size={13} /> Upload Resume / CV
              </span>
            </div>
            <div className={s.typeBox}>
              <span>{TYPED_TEXT.slice(0, typedLen)}</span>
              {isRunning && <span className={s.caret} aria-hidden="true" />}
            </div>
            <div className={s.cardFooter}>
              <span className={s.mutedNote}>Natural language or existing PDF/DOCX</span>
              <span className={s.primaryPill}>Extract Profile →</span>
            </div>
          </div>
        )}

        {/* Scene 2: AI Information Extraction */}
        {sceneIdx === 1 && (
          <div className={s.scene} key="extract">
            <div className={s.cardHeader}>
              <Wand2 size={16} />
              <strong>Extracting Structured Career Profile…</strong>
              <span className={s.badgeAccent}>AI Categorization</span>
            </div>
            <div className={s.extractGrid}>
              {[
                ["Personal Info", "Aarav Mehta · Bengaluru", true],
                ["Professional Summary", "Full Stack Engineer (3+ yrs)", true],
                ["Work Experience", "TechNova Solutions · 2022–Present", true],
                ["Education", "BTech CS · NIT (2022)", true],
                ["Technical Skills", "React, TypeScript, Node.js, PostgreSQL", true],
                ["Projects", "CareerTrack web application", true],
                ["Certifications", "Blank · Review & add if needed", false],
                ["Achievements", "Blank · Review & add if needed", false],
              ].map(([cat, val, filled], i) => (
                <div
                  key={cat}
                  className={`${s.extractCard} ${!filled ? s.extractBlank : ""}`}
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <small>{cat}</small>
                  <span>{val}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Scene 3: Master Profile Review */}
        {sceneIdx === 2 && (
          <div className={s.scene} key="review">
            <div className={s.cardHeader}>
              <strong>Master Profile Review</strong>
              <span className={s.progressText}>
                {approved ? "86% complete" : "38% complete"}
              </span>
            </div>
            <div className={s.progressTrack}>
              <div
                className={s.progressFill}
                style={{ width: approved ? "86%" : "38%" }}
              />
            </div>
            <div className={s.reviewList}>
              <div className={s.reviewRow}>
                <div>
                  <small>Work Experience</small>
                  <strong>Software Engineer · TechNova Solutions</strong>
                </div>
                <span className={approved ? s.statusDone : s.statusPending}>
                  {approved ? "Approved" : "Pending"}
                </span>
              </div>
              <div className={s.reviewRow}>
                <div>
                  <small>Education</small>
                  <strong>BTech Computer Science · NIT</strong>
                </div>
                <span className={approved ? s.statusDone : s.statusPending}>
                  {approved ? "Approved" : "Pending"}
                </span>
              </div>
              <div className={s.reviewRow}>
                <div>
                  <small>Certifications</small>
                  <span className={s.mutedNote}>Optional · Blank until added</span>
                </div>
                <span className={s.statusOptional}>Optional</span>
              </div>
            </div>
            <div className={s.cardFooter}>
              <span className={s.mutedNote}>Single source of truth</span>
              <span className={`${s.primaryPill} ${approved ? s.pillConfirmed : ""}`}>
                {approved ? (
                  <>
                    <Check size={14} /> All Approved
                  </>
                ) : (
                  "Approve All"
                )}
              </span>
            </div>
            {!approved && (
              <span className={s.cursor} aria-hidden="true">
                <MousePointer2 size={18} />
              </span>
            )}
          </div>
        )}

        {/* Scene 4 & 5: Resume Generation & Template Customization */}
        {(sceneIdx === 3 || sceneIdx === 4) && (
          <div className={s.scene} key="resume">
            <div className={s.cardHeader}>
              <FileText size={16} />
              <strong>
                {sceneIdx === 3 ? "A4 Resume Generated" : `Template: ${currentTpl.name}`}
              </strong>
              {sceneIdx === 4 && (
                <div className={s.tplSwatches}>
                  {TEMPLATES.map((t, i) => (
                    <span
                      key={t.id}
                      className={`${s.swatch} ${i === tplIdx ? s.swatchActive : ""}`}
                      style={{ backgroundColor: t.accent }}
                    />
                  ))}
                </div>
              )}
            </div>
            <div
              className={`${s.a4Sheet} ${currentTpl.twoCol ? s.a4Double : s.a4Single}`}
              style={{ "--demo-accent": currentTpl.accent, fontFamily: currentTpl.font }}
            >
              <div className={s.a4Header}>
                <strong>{identity.name} ({identity.initials})</strong>
                <span>{identity.role}</span>
              </div>
              <div className={s.a4Body}>
                <div className={s.a4Main}>
                  <h6>EXPERIENCE</h6>
                  <p>
                    <b>Software Engineer</b> · TechNova Solutions (2022–Present)
                  </p>
                  <p className={s.a4Muted}>
                    Built Next.js &amp; Node.js web apps with PostgreSQL.
                  </p>
                  <h6>PROJECTS</h6>
                  <p>
                    <b>CareerTrack</b> · Job application organizer for graduates.
                  </p>
                </div>
                <div className={s.a4Side}>
                  <h6>EDUCATION</h6>
                  <p>BTech CS · NIT (2022)</p>
                  <h6>SKILLS</h6>
                  <div className={s.a4Chips}>
                    <span>React</span>
                    <span>TypeScript</span>
                    <span>Node.js</span>
                    <span>PostgreSQL</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scene 6: AI Optimization */}
        {sceneIdx === 5 && (
          <div className={s.scene} key="optimize">
            <div className={s.cardHeader}>
              <Sparkles size={16} />
              <strong>AI Optimization &amp; ATS Check</strong>
              <span className={s.badgeSuccess}>
                Illustrative sample score: {aiAccepted ? "92" : "78"} / 100
              </span>
            </div>
            <div className={s.splitAi}>
              <div className={s.aiPanel}>
                <small>AI Bullet Improvement</small>
                <p className={s.aiOld}>Built Next.js web apps at TechNova.</p>
                <p className={s.aiNew}>
                  Engineered scalable Next.js &amp; PostgreSQL apps, improving page load speed by 35%.
                </p>
                <div className={s.aiActions}>
                  <span className={aiAccepted ? s.statusDone : s.primaryPill}>
                    {aiAccepted ? "Accepted ✓" : "Accept"}
                  </span>
                  <span className={s.ghostPill}>Reject</span>
                </div>
              </div>
              <div className={s.aiChecklist}>
                <small>Keywords &amp; Grammar</small>
                <div className={s.checkItem}>
                  <Check size={13} /> Grammar verified
                </div>
                <div className={s.checkItem}>
                  <Check size={13} /> Action verbs added
                </div>
                <div className={s.checkItem}>
                  <Check size={13} /> Keywords: Next.js, TypeScript
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scene 7: Career Ready */}
        {sceneIdx === 6 && (
          <div className={s.scene} key="ready">
            <div className={s.cardHeader}>
              <strong>One Profile. Endless Career Opportunities.</strong>
              <span className={`${s.primaryPill} ${downloaded ? s.pillConfirmed : ""}`}>
                <Download size={13} /> {downloaded ? "PDF Downloaded ✓" : "Downloading PDF…"}
              </span>
            </div>
            <div className={s.kitGridDemo}>
              {[
                [FileText, "Resume / CV", "ATS-ready A4 PDF"],
                [Mail, "Cover Letter", "Role-matched draft"],
                [Globe, "Online Portfolio", "Shareable live site"],
                [BriefcaseBusiness, "Job Finder", "Matched openings"],
              ].map(([Icon, title, sub]) => (
                <div key={title} className={s.kitTileDemo}>
                  <Icon size={18} />
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

    </section>
  );
}
