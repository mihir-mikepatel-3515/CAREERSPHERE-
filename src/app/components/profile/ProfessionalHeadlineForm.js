
"use client";

import VoiceInput from "@/app/components/speech/VoiceInput";
import { BriefcaseBusiness, Lightbulb, Sparkles } from "lucide-react";

const SUGGESTIONS = [
  "Frontend Developer",
  "Full Stack Developer",
  "React.js Developer",
  "Software Engineer",
  "Food Service Supervisor",
  "Restaurant Manager",
  "Customer Service Professional",
  "Digital Marketing Specialist",
];

export default function ProfessionalHeadlineForm({
  value = "",
  onChange,
}) {
  const headline = typeof value === "string" ? value : "";

  function updateHeadline(nextValue) {
    onChange?.(nextValue);
  }

  return (
    <section className="cs-panel cs-form-panel">
      <div className="cs-form-section-heading">
        <div className="cs-form-heading-icon">
          <BriefcaseBusiness size={20} />
        </div>

        <div>
          <h2>Professional Headline</h2>
          <p>
            Describe your professional identity in one clear line.
          </p>
        </div>
      </div>

      <div className="cs-field">
        <label htmlFor="professional-headline">
          Your Professional Headline
        </label>

        <VoiceInput value={headline} onChange={updateHeadline} ariaLabel="Voice Input for professional headline">
          <input
            id="professional-headline"
            type="text"
            value={headline}
            onChange={(event) => updateHeadline(event.target.value)}
            placeholder="Example: Full Stack Developer | React.js | Node.js"
            maxLength={120}
          />
        </VoiceInput>

        <div className="cs-headline-counter">
          <span>
            Keep it specific and relevant to your career.
          </span>

          <span>{headline.length}/120</span>
        </div>
      </div>

      <div className="cs-headline-tips">
        <div className="cs-headline-tip-title">
          <Lightbulb size={17} />
          Tips for a strong headline
        </div>

        <ul>
          <li>Mention your professional role.</li>
          <li>Include your strongest relevant skills.</li>
          <li>Avoid unsupported claims or invented experience.</li>
        </ul>
      </div>

      <div className="cs-headline-suggestions">
        <div className="cs-headline-tip-title">
          <Sparkles size={17} />
          Example headlines
        </div>

        <div className="cs-headline-chip-list">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="cs-headline-chip"
              onClick={() => updateHeadline(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <p className="cs-form-helper">
          These are examples only. Choose one that accurately
          describes your professional background.
        </p>
      </div>
    </section>
  );
}
