"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  MessageSquare,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";

import { getCurrentMember } from "@/lib/memberAuth";
import { getProfileData } from "@/lib/profileManager";
import { getAllJobs } from "@/services/jobService";
import { useToast } from "@/context/ToastContext";

const INTERVIEW_TYPES = [
  { id: "behavioral", label: "Behavioral (STAR)" },
  { id: "technical", label: "Technical & Skills" },
  { id: "hr", label: "HR & Motivation" },
];

function generateQuestions(role, mode, profile) {
  const title = role || profile?.professionalHeadline || "this role";
  const topSkill =
    profile?.technicalSkills?.[0]?.skillName ||
    profile?.softSkills?.[0]?.skillName ||
    "your core domain";

  if (mode === "technical") {
    return [
      `Walk me through a complex technical challenge you solved using ${topSkill} for ${title}.`,
      `How do you validate quality, reliability, and performance before shipping work in ${title}?`,
      `Explain a trade-off you had to make between speed and maintainability on a recent project.`,
    ];
  }
  if (mode === "hr") {
    return [
      `Why are you interested in a ${title} opportunity right now, and how does it fit your career goals?`,
      `Tell me about feedback you received from a teammate or manager that changed how you work.`,
      `What environment and team communication style help you do your best work?`,
    ];
  }
  return [
    `Tell me about a time you took ownership of a difficult problem relevant to ${title}. What was the measurable outcome?`,
    `Describe a situation where priorities shifted unexpectedly. How did you align stakeholders and deliver?`,
    `Share an example where you mentored or collaborated across teams to achieve a tight deadline.`,
  ];
}

function evaluateAnswer(answer, role) {
  const clean = String(answer || "").trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  const hasMetrics = /(\d+%|\d+\+|hours|days|revenue|users|saved|improved|reduced)/i.test(clean);
  const hasAction = /\b(built|led|designed|created|implemented|coordinated|analyzed|delivered)\b/i.test(clean);
  const roleMentioned = role
    ? clean.toLowerCase().includes(role.toLowerCase().split(" ")[0])
    : true;

  const tips = [];
  if (words < 35) tips.push("Expand with brief context (Situation) and what specifically you owned (Action).");
  if (!hasAction) tips.push("Use strong first-person action verbs (built, led, implemented, improved).");
  if (!hasMetrics) tips.push("Add one concrete result or number (e.g., % improvement, time saved, team size).");
  if (!roleMentioned && role) tips.push(`Connect the takeaway explicitly back to ${role}.`);

  const score = Math.min(
    100,
    (words >= 35 ? 40 : Math.round(words * 1.1)) +
      (hasAction ? 25 : 10) +
      (hasMetrics ? 25 : 5) +
      (roleMentioned ? 10 : 0)
  );

  return {
    score,
    words,
    tips: tips.length > 0 ? tips : ["Strong, well-structured answer with clear ownership and outcomes."],
  };
}

export default function InterviewStudioPage() {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [targetRole, setTargetRole] = useState("");
  const [mode, setMode] = useState("behavioral");
  const [questions, setQuestions] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const p = getProfileData();
      setProfile(p);
      getAllJobs().then((rows) => { if (!cancelled) setJobs(rows); }).catch(() => { if (!cancelled) setJobs([]); });
      const defaultRole = p?.professionalHeadline || "Software & Operations Specialist";
      setTargetRole(defaultRole);
      setQuestions(generateQuestions(defaultRole, "behavioral", p));

      const member = getCurrentMember();
      if (member?.id) {
        try {
          const raw = JSON.parse(
            localStorage.getItem(`careersphere-interviews-${member.id}`) || "[]"
          );
          if (Array.isArray(raw)) setSessions(raw);
        } catch {}
      }
    });
    return () => { cancelled = true; };
  }, []);

  function persistSessions(next) {
    setSessions(next);
    const member = getCurrentMember();
    if (member?.id) {
      localStorage.setItem(`careersphere-interviews-${member.id}`, JSON.stringify(next));
    }
  }

  function handleGenerate(nextRole = targetRole, nextMode = mode) {
    setQuestions(generateQuestions(nextRole, nextMode, profile));
    setActiveIdx(0);
    setFeedback(null);
    setAnswer("");
  }

  function handleCheckAnswer() {
    const res = evaluateAnswer(answer, targetRole);
    setFeedback(res);
  }

  function handleSaveSession() {
    if (!answer.trim()) return;
    const evaluation = evaluateAnswer(answer, targetRole);
    const entry = {
      id: `INT-${Date.now()}`,
      role: targetRole || "General Practice",
      mode,
      question: questions[activeIdx],
      answer: answer.trim(),
      score: evaluation.score,
      savedAt: new Date().toISOString(),
    };
    persistSessions([entry, ...sessions]);
    setFeedback(evaluation);
    toast.success(`Practice answer saved (score: ${evaluation.score}%).`);
  }

  return (
    <div className="cs-page cs-practice-tools">
      <div className="cs-page-heading">
        <div>
          <p className="cs-eyebrow">CAREERSPHERE · INTERVIEW STUDIO</p>
          <h1>Interview Practice &amp; Feedback</h1>
          <p>Practice role-specific questions with structured STAR feedback and save practice history.</p>
        </div>
      </div>

      <div className="resume-split-editor">
        <div className="resume-editor-panel">
          <div className="resume-editor-body">
            <div className="resume-editor-field">
              <label htmlFor="int-job-pick">Practice for CareerSphere Job (optional)</label>
              <select
                id="int-job-pick"
                className="resume-select-input"
                onChange={(e) => {
                  const j = jobs.find((item) => String(item.id) === e.target.value);
                  if (j) {
                    setTargetRole(j.title);
                    handleGenerate(j.title, mode);
                  }
                }}
              >
                <option value="">Choose a role...</option>
                {jobs.slice(0, 15).map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} — {j.company}
                  </option>
                ))}
              </select>
            </div>

            <div className="resume-editor-field">
              <label htmlFor="int-role">Target Job Title</label>
              <input
                id="int-role"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Frontend Developer"
              />
            </div>

            <div className="resume-editor-field">
              <label>Interview Type</label>
              <div className="resume-segmented-row">
                {INTERVIEW_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={mode === t.id}
                    className={`resume-segment-btn ${mode === t.id ? "is-active" : ""}`}
                    onClick={() => {
                      setMode(t.id);
                      handleGenerate(targetRole, t.id);
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" className="cs-secondary-button" onClick={() => handleGenerate()}>
              <RotateCcw size={15} /> Refresh Questions
            </button>

            <div className="resume-sections-control">
              <strong>Practice Prompts</strong>
              <div className="resume-section-toggle-list">
                {questions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-pressed={activeIdx === idx}
                    className={`resume-section-toggle ${activeIdx === idx ? "is-visible" : ""}`}
                    onClick={() => {
                      setActiveIdx(idx);
                      setFeedback(null);
                    }}
                  >
                    <span style={{ textAlign: "left" }}>
                      Q{idx + 1}. {q.slice(0, 64)}...
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <section className="cs-panel" style={{ display: "grid", gap: 16 }}>
          <div>
            <span className="cs-eyebrow">QUESTION {activeIdx + 1} OF {questions.length}</span>
            <h2 style={{ marginTop: 6 }}>{questions[activeIdx]}</h2>
          </div>

          <div className="resume-editor-field">
            <label htmlFor="int-answer">Your Answer (STAR: Situation, Task, Action, Result)</label>
            <VoiceInput value={answer} onChange={(next) => { setAnswer(next); setFeedback(null); }} multiline ariaLabel="Voice Input for interview answer">
              <textarea
                id="int-answer"
                rows={7}
                value={answer}
                onChange={(e) => { setAnswer(e.target.value); setFeedback(null); }}
                placeholder="Type your response here to evaluate clarity, action verbs, and measurable outcomes..."
              />
            </VoiceInput>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="cs-primary-button" disabled={!answer.trim()} onClick={handleCheckAnswer}>
              <Sparkles size={15} /> Analyze Answer
            </button>
            <button type="button" className="cs-secondary-button" disabled={!answer.trim()} onClick={handleSaveSession}>
              <Save size={15} /> Save Practice Session
            </button>
          </div>

          {feedback && (
            <div className="cs-job-score-card">
              <div className="cs-job-score-head">
                <strong>Feedback ({feedback.words} words)</strong>
                <span className="cs-job-score-badge">{feedback.score}% Readiness</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-secondary)", fontSize: 13.5 }}>
                {feedback.tips.map((tip, i) => (
                  <li key={i} style={{ marginBottom: 4 }}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          {sessions.length > 0 && (
            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 14 }}>
              <strong style={{ display: "block", marginBottom: 10 }}>
                <MessageSquare size={15} style={{ display: "inline", marginRight: 6 }} />
                Saved Practice History ({sessions.length})
              </strong>
              <div style={{ display: "grid", gap: 8 }}>
                {sessions.slice(0, 5).map((s) => (
                  <div key={s.id} className="cs-notif-item" style={{ padding: 12 }}>
                    <CheckCircle2 size={16} style={{ color: "var(--accent-primary)" }} />
                    <div style={{ flex: 1 }}>
                      <strong>{s.role} · {s.score}%</strong>
                      <p>{s.question}</p>
                    </div>
                    <button
                      type="button"
                      className="cs-notif-read-btn"
                      aria-label={`Delete practice session for ${s.role}`}
                      onClick={() => persistSessions(sessions.filter((item) => item.id !== s.id))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
