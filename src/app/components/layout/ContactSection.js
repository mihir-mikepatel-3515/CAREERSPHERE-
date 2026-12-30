"use client";

import { useId, useRef, useState } from "react";
import { Send, CircleCheck } from "lucide-react";
import SectionReveal from "./SectionReveal";
import RoyalSelect from "@/app/components/common/RoyalSelect";
import VoiceInput from "@/app/components/speech/VoiceInput";
import s from "./Support.module.css";

import { useSpeechSettings } from "@/context/SpeechSettingsContext";
import { isVoiceInputEnabled } from "@/lib/speech/speechSettings.mjs";
import { CONTACT_TOPICS } from "@/lib/contactTopics";

export default function ContactSection() {
  const { settings } = useSpeechSettings();
  const voiceEnabled = fieldId => isVoiceInputEnabled(settings, { moduleId: "contact", fieldId });
  const nameLabel = useId();
  const messageLabel = useId();
  const lock = useRef(false);
  const messageRef = useRef(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState("");
  const busy = status === "sending";
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (!topic) {
      setError("Please choose a topic.");
      return;
    }
    if (values.name.trim().length < 2 || values.message.trim().length < 10) {
      setError("Enter at least two characters for your name and ten for your message.");
      return;
    }
    lock.current = true;
    setError("");
    setStatus("sending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify(values), signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (response.status !== 201 || data.success !== true) {
        setError(response.status === 429 ? "Too many requests. Please wait a few minutes and retry." :
          response.status === 400 ? "Check your email, name and message length." : "We couldn't save your message. Please retry.");
        setStatus("failed");
        return;
      }
      form.reset();
      setTopic("");
      setMessage("");
      setStatus("saved");
    } catch {
      setStatus("failed");
      setError("We couldn't confirm delivery. Check your connection and retry.");
    } finally {
      lock.current = false;
    }
  }
  return <SectionReveal id="contact" aria-labelledby="contact-title" className={s.section}>
    <header className={s.heading}>
      <span>Contact us</span>
      <h2 id="contact-title">Have a question? Get in touch.</h2>
      <p>Tell us what you need help with. Please leave out passwords and sensitive details.</p>
    </header>
    <form className={s.form} onSubmit={submit} aria-busy={busy} onChange={() => {setStatus("");setError("");}}>
      <fieldset disabled={busy}>
        <label><span id={nameLabel}>Full Name</span>
          <VoiceInput fieldKey="contact.fullName" enabled={voiceEnabled("fullName")} disabled={busy}>
            <input name="name" aria-labelledby={nameLabel} required autoComplete="name" minLength={2} maxLength={100} />
          </VoiceInput>
        </label>
        <label>Email<input name="email" type="email" required autoComplete="email" maxLength={254} /></label>
        <label>Topic
          <RoyalSelect
            name="topic"
            variant="field"
            required
            disabled={busy}
            value={topic}
            placeholder="Choose a topic"
            ariaLabel="Topic"
            options={CONTACT_TOPICS}
            onChange={(nextTopic) => {
              setTopic(nextTopic);
              setStatus("");
              setError("");
            }}
          />
        </label>
        <label><span id={messageLabel}>Message</span>
          <VoiceInput
            fieldKey="contact.message"
            enabled={voiceEnabled("message")}
            value={message}
            onChange={value => {
              setMessage(value);
              setStatus("");
              setError("");
            }}
            inputRef={messageRef}
            multiline
            disabled={busy}
            ariaLabel="Voice Input for message"
          >
            <textarea
              ref={messageRef}
              name="message"
              aria-labelledby={messageLabel}
              required
              minLength={10}
              maxLength={4000}
              rows={5}
              placeholder="How can we help?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </VoiceInput>
        </label>
      </fieldset>
      <div className={s.actions}>
        <button className={s.primaryAction} disabled={busy} type="submit"><Send size={16} aria-hidden="true" />{busy ? "Sending…" : status === "failed" ? "Retry" : "Send Message"}</button>
        {error && <span role="alert">{error}</span>}
        {status === "saved" && <span className={s.success} role="status"><CircleCheck size={18} aria-hidden="true" />Thanks! We received your message.</span>}
      </div>
    </form>
  </SectionReveal>;
}
