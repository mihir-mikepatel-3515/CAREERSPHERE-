"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Compass,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";

import { getCurrentMember } from "@/lib/memberAuth";
import { getProfileData } from "@/lib/profileManager";
import { useToast } from "@/context/ToastContext";

const PATHWAYS = [
  {
    id: "frontend",
    role: "Senior Frontend Engineer",
    coreSkills: ["React", "TypeScript", "Next.js", "CSS", "Performance Optimization", "Testing"],
    learningFocus: "Focus on accessible component architecture and Core Web Vitals optimization.",
  },
  {
    id: "fullstack",
    role: "Full Stack Product Engineer",
    coreSkills: ["React", "Node.js", "SQL", "REST API", "Authentication", "System Design"],
    learningFocus: "Strengthen database indexing, API security, and end-to-end deployment pipelines.",
  },
  {
    id: "data",
    role: "Data & Business Analyst",
    coreSkills: ["SQL", "Python", "Excel", "Data Visualization", "Reporting", "Stakeholder Management"],
    learningFocus: "Build portfolio case studies combining SQL cohorts with business KPI storytelling.",
  },
  {
    id: "operations",
    role: "Operations & Project Lead",
    coreSkills: ["Project Management", "Process Improvement", "Agile", "Communication", "Reporting"],
    learningFocus: "Document measurable SLA, turnaround time, and cross-team delivery improvements.",
  },
];

const DEFAULT_PLAN = [
  { id: "p-30-1", horizon: "30 Days", text: "Complete Master Profile to 20%+ and publish online portfolio", done: false },
  { id: "p-60-1", horizon: "60 Days", text: "Close top 2 missing skill gaps and add 1 quantified case study", done: false },
  { id: "p-90-1", horizon: "90 Days", text: "Tailor targeted resumes and complete 5 mock interview rounds", done: false },
];

export default function CareerDevelopmentPage() {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [selectedPathId, setSelectedPathId] = useState("frontend");
  const [planItems, setPlanItems] = useState(DEFAULT_PLAN);
  const [horizon, setHorizon] = useState("30 Days");
  const [goalText, setGoalText] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      const p = getProfileData();
      setProfile(p);

      const member = getCurrentMember();
      if (member?.id) {
        try {
          const saved = JSON.parse(
            localStorage.getItem(`careersphere-career-plan-${member.id}`) || "null"
          );
          if (Array.isArray(saved)) {
            setPlanItems(saved);
          }
        } catch {}
      }
    });
  }, []);

  function savePlan(next) {
    setPlanItems(next);
    const member = getCurrentMember();
    if (member?.id) {
      localStorage.setItem(`careersphere-career-plan-${member.id}`, JSON.stringify(next));
    }
  }

  const profileSkills = useMemo(() => {
    const tech = Array.isArray(profile?.technicalSkills) ? profile.technicalSkills : [];
    const soft = Array.isArray(profile?.softSkills) ? profile.softSkills : [];
    return [...tech, ...soft]
      .map((s) => (typeof s === "string" ? s : s?.skillName || s?.name || ""))
      .filter(Boolean);
  }, [profile]);

  const activePath = PATHWAYS.find((p) => p.id === selectedPathId) || PATHWAYS[0];

  const gapReport = useMemo(() => {
    const lowerSkills = profileSkills.map((s) => s.toLowerCase());
    const have = activePath.coreSkills.filter((req) =>
      lowerSkills.some((s) => s.includes(req.toLowerCase()) || req.toLowerCase().includes(s))
    );
    const missing = activePath.coreSkills.filter((req) => !have.includes(req));
    return { have, missing };
  }, [activePath, profileSkills]);

  function handleAddGoal(e) {
    e.preventDefault();
    if (!goalText.trim()) return;
    savePlan([
      ...planItems,
      { id: `p-${Date.now()}`, horizon, text: goalText.trim(), done: false },
    ]);
    setGoalText("");
    toast.success("Career milestone added to your plan.");
  }

  return (
    <div className="cs-page cs-practice-tools">
      <div className="cs-page-heading">
        <div>
          <p className="cs-eyebrow">CAREERSPHERE · CAREER DEVELOPMENT</p>
          <h1>Career Pathways &amp; 30/60/90-Day Plan</h1>
          <p>
            Compare your approved Master Profile skills against target pathways and track personal growth milestones.
          </p>
        </div>
        <Link href="/candidate/profile?mode=manual" className="cs-secondary-button">
          Update Master Skills
        </Link>
      </div>

      <section className="cs-panel" style={{ display: "grid", gap: 16 }}>
        <div className="cs-panel-heading">
          <div>
            <h2><Compass size={18} style={{ display: "inline", marginRight: 6 }} /> Skills Gap Analysis</h2>
            <p>Choose a role to compare its core skills with your Master Profile.</p>
          </div>
        </div>

        <div className="resume-segmented-row">
          {PATHWAYS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={selectedPathId === p.id}
              className={`resume-segment-btn ${selectedPathId === p.id ? "is-active" : ""}`}
              onClick={() => setSelectedPathId(p.id)}
            >
              {p.role}
            </button>
          ))}
        </div>

        <div className="cs-job-score-card">
          <div className="cs-job-score-head">
            <div>
              <strong>Target Role: {activePath.role}</strong>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
                {activePath.learningFocus}
              </p>
            </div>
            <span className="cs-job-score-badge">
              {gapReport.have.length}/{activePath.coreSkills.length} Skills Ready
            </span>
          </div>

          {gapReport.have.length > 0 && (
            <div className="cs-job-kw-group">
              <strong>Verified in your Master Profile</strong>
              <div className="cs-job-kw-chips is-matched">
                {gapReport.have.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            </div>
          )}

          {gapReport.missing.length > 0 && (
            <div className="cs-job-kw-group">
              <strong>Skills to Strengthen / Learn</strong>
              <div className="cs-job-kw-chips is-missing">
                {gapReport.missing.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="cs-panel" style={{ display: "grid", gap: 16 }}>
        <div className="cs-panel-heading">
          <div>
            <h2><Target size={18} style={{ display: "inline", marginRight: 6 }} /> 30 / 60 / 90-Day Action Plan</h2>
            <p>Save personal career milestones directly in your workspace.</p>
          </div>
        </div>

        <form onSubmit={handleAddGoal} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <select
            className="resume-select-input"
            style={{ width: 130 }}
            aria-label="Goal timeframe" value={horizon}
            onChange={(e) => setHorizon(e.target.value)}
          >
            <option value="30 Days">30 Days</option>
            <option value="60 Days">60 Days</option>
            <option value="90 Days">90 Days</option>
          </select>
          <input
            type="text"
            aria-label="New career goal" value={goalText}
            onChange={(e) => setGoalText(e.target.value)}
            placeholder="Add a learning milestone or application goal..."
            style={{
              flex: "1 1 260px",
              padding: "9px 12px",
              borderRadius: 9,
              border: "1px solid var(--border-subtle)",
            }}
          />
          <button type="submit" className="cs-primary-button">
            <Plus size={15} /> Add Goal
          </button>
        </form>

        <div style={{ display: "grid", gap: 10 }}>
          {planItems.map((item) => (
            <div key={item.id} className="cs-notif-item" style={{ padding: 12, flexWrap: "wrap", overflowWrap: "anywhere" }}>
              <input
                type="checkbox" aria-label={item.text}
                checked={Boolean(item.done)}
                onChange={() =>
                  savePlan(
                    planItems.map((p) => (p.id === item.id ? { ...p, done: !p.done } : p))
                  )
                }
              />
              <span className="cs-chip-link">{item.horizon}</span>
              <span
                style={{
                  flex: 1,
                  textDecoration: item.done ? "line-through" : "none",
                  color: item.done ? "var(--text-secondary)" : "var(--text-primary)",
                  fontSize: 14,
                }}
              >
                {item.text}
              </span>
              <button
                type="button"
                className="cs-notif-read-btn"
                onClick={() => savePlan(planItems.filter((p) => p.id !== item.id))}
                aria-label={`Remove goal ${item.text}`}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        <div className="resume-editor-note">
          <span>
            <Sparkles size={14} style={{ display: "inline", marginRight: 5 }} />
            Completed {planItems.filter((i) => i.done).length} of {planItems.length} goals.
          </span>
          <Link href="/resources" className="resume-inline-reset">
            <CheckCircle2 size={13} /> Explore Career Guides →
          </Link>
        </div>
      </section>
    </div>
  );
}
