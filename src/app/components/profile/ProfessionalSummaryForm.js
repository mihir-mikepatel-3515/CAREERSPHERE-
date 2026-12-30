
"use client";

import VoiceInput from "@/app/components/speech/VoiceInput";
import { FileText } from "lucide-react";

export default function ProfessionalSummaryForm({
  value,
  onChange,
}) {
  return (
    <section className="cs-panel cs-form-panel">
      <div className="cs-form-section-heading">
        <div className="cs-form-heading-icon">
          <FileText size={20} />
        </div>
        <div>
          <h2>Professional Summary</h2>
          <p>Introduce your professional background.</p>
        </div>
      </div>

      <div className="cs-field">
        <label htmlFor="professionalSummary">
          About You
        </label>

        <VoiceInput value={value || ""} onChange={onChange} multiline ariaLabel="Voice Input for professional summary">
          <textarea
            id="professionalSummary"
            rows={5}
            value={value || ""}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Describe your experience, strengths, career goals and professional achievements..."
          />
        </VoiceInput>

        <span className="cs-field-hint">
          This summary can later be used by the AI Resume Builder.
        </span>
      </div>
    </section>
  );
}
