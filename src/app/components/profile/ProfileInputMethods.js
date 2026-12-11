
"use client";

import { useState } from "react";

import {
  ClipboardPenLine,
  ChevronDown,
} from "lucide-react";

import AIProfileAssistant from "./AIProfileAssistant";
import DocumentUpload from "./DocumentUpload";

export default function ProfileInputMethods({
  onAnalyzeText,
  onDocumentSelected,
  children,
  showManualForm: controlledShowManualForm,
  onShowManualFormChange,
}) {
  const [internalShowManualForm, setInternalShowManualForm] =
    useState(false);

  const isControlled = controlledShowManualForm !== undefined;

  const showManualForm = isControlled
    ? controlledShowManualForm
    : internalShowManualForm;

  function setShowManualForm(nextValue) {
    const value =
      typeof nextValue === "function"
        ? nextValue(showManualForm)
        : nextValue;

    if (!isControlled) {
      setInternalShowManualForm(value);
    }

    onShowManualFormChange?.(value);
  }

  async function handleAIAnalysis(proposals) {
    if (typeof onAnalyzeText !== "function") {
      throw new Error("Profile review handler is not connected.");
    }

    await onAnalyzeText(proposals, "AI_TEXT");
  }

  async function handleDocumentAnalysis(proposals) {
    if (typeof onAnalyzeText !== "function") {
      throw new Error("Profile review handler is not connected.");
    }

    await onAnalyzeText(proposals, "DOCUMENT_UPLOAD");
  }

  return (
    <div className="cs-profile-input-methods">
      <AIProfileAssistant onAnalyze={handleAIAnalysis} />

      <div className="cs-input-method-divider">
        <span>OR USE ANOTHER METHOD</span>
      </div>

      <div className="cs-profile-input-grid">
        <DocumentUpload
          onFileSelected={onDocumentSelected}
          onAnalyze={handleDocumentAnalysis}
        />

        <section className="cs-manual-panel">
          <div className="cs-input-method-heading">
            <div className="cs-manual-icon">
              <ClipboardPenLine size={23} />
            </div>

            <div>
              <h2>Fill Information Manually</h2>
              <p>
                Enter your personal and professional details
                directly into profile forms.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="cs-manual-toggle"
            onClick={() =>
              setShowManualForm((current) => !current)
            }
            aria-expanded={showManualForm}
          >
            <span>
              <ClipboardPenLine size={17} />

              {showManualForm
                ? "Hide Profile Forms"
                : "Open Profile Forms"}
            </span>

            <ChevronDown
              size={18}
              className={
                showManualForm ? "cs-chevron-open" : ""
              }
            />
          </button>
        </section>
      </div>

      {showManualForm && (
        <section className="cs-manual-form-area">
          {children}
        </section>
      )}
    </div>
  );
}
