"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bot,
  BriefcaseBusiness,
  Check,
  MessageSquareText,
  Plus,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";

import VoiceInput from "@/app/components/speech/VoiceInput";
import AIProviderSelector from "@/app/components/ai/AIProviderSelector";
import { getCurrentMember } from "@/lib/memberAuth";
import { generateCareerSphereAI } from "@/lib/aiClient";

const AGENTS = [
  {
    id: "career-coach",
    label: "Career Coach",
    description: "Plan your next career move",
    icon: BriefcaseBusiness,
    instructions:
      "You are a practical career coach. Help the user make clear, realistic career decisions. Ask focused questions when context is missing, explain trade-offs, and end with useful next steps.",
    starters: [
      "Help me plan my next career move",
      "What skills should I build for my target role?",
      "Help me prepare for a career change",
    ],
  },
  {
    id: "resume-expert",
    label: "Resume Expert",
    description: "Improve resumes and applications",
    icon: MessageSquareText,
    instructions:
      "You are a resume and job-application specialist. Help users write concise, specific, truthful application materials. Never invent experience, credentials, employers, dates, or measurable results. Ask for missing facts or use clearly marked placeholders.",
    starters: [
      "Help me improve a resume bullet",
      "Tailor my resume for a job description",
      "Write a professional summary from my experience",
    ],
  },
  {
    id: "interview-coach",
    label: "Interview Coach",
    description: "Practice answers and interviews",
    icon: UserRound,
    instructions:
      "You are an interview coach. Help the user prepare clear, truthful answers with relevant examples. Ask one practice question at a time when running a mock interview, then give specific feedback and a stronger answer structure without inventing facts.",
    starters: [
      "Run a mock interview for my target role",
      "Help me answer ‘Tell me about yourself’",
      "How should I explain a career gap?",
    ],
  },
  {
    id: "job-search",
    label: "Job Search Agent",
    description: "Build a focused job-search plan",
    icon: Sparkles,
    instructions:
      "You are a job-search planning assistant. Help users define target roles, improve outreach, organize applications, and prepare follow-ups. Do not claim to browse or apply to jobs; give the user a practical plan they can act on.",
    starters: [
      "Make me a weekly job-search plan",
      "Draft a message to a recruiter",
      "Help me compare two job opportunities",
    ],
  },
  {
    id: "general",
    label: "General Assistant",
    description: "Ask anything about your career",
    icon: Bot,
    instructions:
      "You are a helpful career assistant. Answer clearly and accurately, ask for context when needed, and distinguish suggestions from verified facts.",
    starters: [
      "Help me set a career goal for this month",
      "Review a message before I send it",
      "Explain a job title or skill I keep seeing",
    ],
  },
];

const EMPTY_THREADS = {};

function createMessage(role, content, metadata = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    ...metadata,
  };
}

export default function AIChatClientPage() {
  const [memberId, setMemberId] = useState("");
  const [activeAgentId, setActiveAgentId] = useState("career-coach");
  const [threads, setThreads] = useState(EMPTY_THREADS);
  const [selection, setSelection] = useState({ provider: "", model: "" });
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const member = getCurrentMember();
      const id = member?.id || "";
      setMemberId(id);

      if (id) {
        try {
          const saved = JSON.parse(
            localStorage.getItem(`careersphere-ai-agent-chat-${id}`) || "{}"
          );
          const savedAgent = AGENTS.some((agent) => agent.id === saved.activeAgentId)
            ? saved.activeAgentId
            : "career-coach";
          setActiveAgentId(savedAgent);
          setThreads(
            saved.threads && typeof saved.threads === "object" && !Array.isArray(saved.threads)
              ? saved.threads
              : EMPTY_THREADS
          );
        } catch {
          setThreads(EMPTY_THREADS);
        }
      }
      setStorageReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!storageReady || !memberId) return;
    try {
      localStorage.setItem(
        `careersphere-ai-agent-chat-${memberId}`,
        JSON.stringify({ activeAgentId, threads })
      );
    } catch {
      // Keep the chat usable when browser storage is unavailable or full.
    }
  }, [activeAgentId, memberId, storageReady, threads]);

  const onProviderChange = useCallback((next) => {
    setSelection(next);
  }, []);

  const activeAgent = useMemo(
    () => AGENTS.find((agent) => agent.id === activeAgentId) || AGENTS[0],
    [activeAgentId]
  );
  const messages = Array.isArray(threads[activeAgent.id])
    ? threads[activeAgent.id]
    : [];

  function updateThread(agentId, nextMessages) {
    setThreads((current) => ({
      ...current,
      [agentId]: nextMessages.slice(-80),
    }));
  }

  async function sendMessage(value = draft) {
    const content = String(value || "").trim();
    if (!content || loading) return;
    const userMessage = createMessage("user", content);
    const conversation = [...messages, userMessage].slice(-20);
    updateThread(activeAgent.id, [...messages, userMessage]);
    setDraft("");
    setError("");
    setLoading(true);

    try {
      const result = await generateCareerSphereAI({
        feature: "general",
        selection,
        system: `${activeAgent.instructions}\n\nYou are part of CareerSphere. Keep advice supportive, specific, and easy to act on.`,
        messages: conversation.map(({ role, content: messageContent }) => ({
          role,
          content: messageContent,
        })),
        maxOutputTokens: 1400,
      });
      updateThread(activeAgent.id, [
        ...messages,
        userMessage,
        createMessage("assistant", result.text, {
          provider: result.provider,
          model: result.model,
        }),
      ]);
    } catch (sendError) {
      updateThread(activeAgent.id, messages);
      setDraft(content);
      setError(sendError.message || "The AI assistant could not reply.");
    } finally {
      setLoading(false);
    }
  }

  function startNewChat() {
    updateThread(activeAgent.id, []);
    setError("");
  }

  return (
    <section className="cs-page cs-agent-chat-page">
      <header className="cs-agent-chat-heading">
        <div>
          <p className="cs-eyebrow">CAREERSPHERE AI</p>
          <h1>AI Agent Studio</h1>
          <p>Choose an agent for the task, then switch models whenever you like.</p>
        </div>
        <button
          type="button"
          className="cs-agent-new-chat"
          onClick={startNewChat}
          disabled={loading || messages.length === 0}
        >
          <Plus size={16} /> New chat
        </button>
      </header>

      <div className="cs-agent-chat-layout">
        <aside className="cs-agent-sidebar" aria-label="Choose an AI agent">
          <div className="cs-agent-sidebar-title">
            <span>YOUR AGENTS</span>
            <small>{AGENTS.length} available</small>
          </div>
          <div className="cs-agent-options">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              const active = agent.id === activeAgent.id;
              return (
                <button
                  type="button"
                  key={agent.id}
                  className={`cs-agent-option${active ? " is-active" : ""}`}
                  onClick={() => {
                    setActiveAgentId(agent.id);
                    setError("");
                  }}
                  disabled={loading}
                  aria-pressed={active}
                >
                  <span className="cs-agent-option-icon"><Icon size={17} /></span>
                  <span className="cs-agent-option-copy">
                    <strong>{agent.label}</strong>
                    <small>{agent.description}</small>
                  </span>
                  {active && <Check size={15} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <div className="cs-agent-provider-box">
            <div className="cs-agent-provider-heading">
              <Sparkles size={15} />
              <span>Model choice</span>
            </div>
            <AIProviderSelector
              onChange={onProviderChange}
              disabled={loading}
              freeTierOnly
            />
            <p className="cs-agent-free-note">
              Free-tier limits vary by provider and model. OpenRouter is restricted to free models and its free router.
            </p>
          </div>
        </aside>

        <div className="cs-agent-chat-panel">
          <div className="cs-agent-chat-topbar">
            <div className="cs-agent-current">
              <span className="cs-agent-current-icon"><activeAgent.icon size={18} /></span>
              <div>
                <strong>{activeAgent.label}</strong>
                <span>{activeAgent.description}</span>
              </div>
            </div>
            <span className="cs-agent-chat-saved">Chats stay in this browser</span>
          </div>

          <div className="cs-agent-messages" aria-live="polite" aria-relevant="additions text">
            {messages.length === 0 ? (
              <div className="cs-agent-empty-state">
                <span className="cs-agent-empty-icon"><activeAgent.icon size={24} /></span>
                <h2>What would you like help with?</h2>
                <p>{activeAgent.description}. Pick a prompt or write your own.</p>
                <div className="cs-agent-starters">
                  {activeAgent.starters.map((starter) => (
                    <button
                      type="button"
                      key={starter}
                      onClick={() => sendMessage(starter)}
                      disabled={loading}
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="cs-agent-message-list">
                {messages.map((message) => (
                  <article
                    className={`cs-agent-message is-${message.role}`}
                    key={message.id}
                  >
                    <span className="cs-agent-message-icon">
                      {message.role === "assistant" ? <activeAgent.icon size={15} /> : <UserRound size={15} />}
                    </span>
                    <div className="cs-agent-message-body">
                      <strong>{message.role === "assistant" ? activeAgent.label : "You"}</strong>
                      <p>{message.content}</p>
                      {message.role === "assistant" && message.model && (
                        <small>Answered with {message.provider} · {message.model}</small>
                      )}
                    </div>
                  </article>
                ))}
                {loading && (
                  <article className="cs-agent-message is-assistant">
                    <span className="cs-agent-message-icon"><activeAgent.icon size={15} /></span>
                    <div className="cs-agent-message-body">
                      <strong>{activeAgent.label}</strong>
                      <p className="cs-agent-thinking">Thinking…</p>
                    </div>
                  </article>
                )}
              </div>
            )}
          </div>

          {error && <p className="cs-agent-chat-error" role="alert">{error}</p>}
          <form
            className="cs-agent-composer"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <VoiceInput value={draft} onChange={setDraft} multiline disabled={loading} ariaLabel={`Voice Input for ${activeAgent.label}`}>
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={`Message ${activeAgent.label}…`}
                aria-label={`Message ${activeAgent.label}`}
                rows={2}
                maxLength={6000}
                disabled={loading}
              />
            </VoiceInput>
            <div className="cs-agent-composer-footer">
              <span>Review AI suggestions before using them.</span>
              <button type="submit" disabled={loading || !draft.trim()}>
                <Send size={15} /> {loading ? "Replying…" : "Send"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
