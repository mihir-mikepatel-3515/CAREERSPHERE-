
"use client";

import VoiceInput from "@/app/components/speech/VoiceInput";
import {
  FileText,
  Lightbulb,
  Sparkles,
} from "lucide-react";

export default function ProfessionalSummaryStep({
  value = "",
  onChange,
}) {
  const summary = typeof value === "string" ? value : "";

  function updateSummary(nextValue) {
    onChange?.(nextValue);
  }

  return (
    <section className="cs-panel cs-form-panel">
      <div className="cs-form-section-heading">
        <div className="cs-form-heading-icon">
          <FileText size={20} />
        </div>

        <div>
          <h2>Professional Summary</h2>
          <p>
            Introduce your experience, strengths and professional goals.
          </p>
        </div>
      </div>

      <div className="cs-field">
        <label htmlFor="professional-summary">
          About Your Professional Career
        </label>

        <VoiceInput value={summary} onChange={updateSummary} multiline ariaLabel="Voice Input for professional summary">
          <textarea
            id="professional-summary"
            value={summary}
            onChange={(event) => updateSummary(event.target.value)}
            placeholder="Write about your professional experience, skills, achievements, industry knowledge and career goals..."
            rows={9}
            maxLength={2000}
          />
        </VoiceInput>

        <div className="cs-headline-counter">
          <span>
            Write naturally. You can improve this later.
          </span>

          <span>{summary.length}/2000</span>
        </div>
      </div>

      <div className="cs-headline-tips">
        <div className="cs-headline-tip-title">
          <Lightbulb size={17} />
          What can you include?
        </div>

        <ul>
          <li>Your professional background and years of experience.</li>
          <li>Your main responsibilities and areas of expertise.</li>
          <li>Your strongest skills and verified achievements.</li>
          <li>The type of professional opportunity you want.</li>
        </ul>
      </div>

      <div className="cs-summary-example">
        <div className="cs-headline-tip-title">
          <Sparkles size={17} />
          Example structure
        </div>

        <p>
          &ldquo;I am a [professional role] with experience in [industry
          or area]. My expertise includes [relevant skills]. I have
          worked on [responsibilities or projects] and am interested
          in opportunities involving [career direction].&rdquo;
        </p>

        <p className="cs-form-helper">
          Replace the examples with your own accurate information.
          This is a writing guide, not a ready-made claim.
        </p>
      </div>
    </section>
  );
}
