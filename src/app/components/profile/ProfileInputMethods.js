
"use client";

import { useState } from "react";

import {
  ClipboardPenLine,
  ChevronDown,
} from "lucide-react";

import AIProfileAssistant from "./AIProfileAssistant";
import DocumentUpload from "./DocumentUpload";
import AIProviderSelector from "../ai/AIProviderSelector";

export default function ProfileInputMethods({
  onAnalyzeText,
  onAnalyzeDocument,
  onDocumentSelected,
  children,
  variant = "",
  showManualForm: controlledShowManualForm,
  onShowManualFormChange,
}) {
  const [internalShowManualForm, setInternalShowManualForm] =
    useState(false);
  const [aiSelection, setAISelection] = useState({ provider: "", model: "" });
  const [providerStatus, setProviderStatus] = useState({ message: "", error: false });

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
      throw new Error(
        "AI profile review handler is not connected."
      );
    }

    await onAnalyzeText(proposals, "AI_TEXT");
  }

  async function handleDocumentAnalysis(proposals) {
    const documentHandler =
      typeof onAnalyzeDocument === "function"
        ? onAnalyzeDocument
        : onAnalyzeText;

    if (typeof documentHandler !== "function") {
      throw new Error(
        "Document review handler is not connected."
      );
    }

    await documentHandler(proposals, "DOCUMENT_UPLOAD");
  }

  return (
    <div
      id="cs-profile-input-methods"
      className={`cs-profile-input-methods${variant ? ` is-${variant}` : ""}`}
    >
      <AIProfileAssistant
        onAnalyze={handleAIAnalysis}
        aiSelection={aiSelection}
        providerStatus={providerStatus}
        placeholder={variant === "dashboard-compact" ? "Ask anything, paste your career info, or describe your experience..." : undefined}
        composerToolbar={(
          <AIProviderSelector
            onChange={setAISelection}
            onStatusChange={setProviderStatus}
            variant="composer"
          />
        )}
      />

      <div className="cs-input-method-divider">
        <span>OR USE ANOTHER METHOD</span>
      </div>

      <div className="cs-profile-input-grid">
        <DocumentUpload
          onFileSelected={onDocumentSelected}
          onAnalyze={handleDocumentAnalysis}
          aiSelection={aiSelection}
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
                directly into your master career profile.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="cs-manual-toggle"
            onClick={() =>
              setShowManualForm(
                (current) => !current
              )
            }
            aria-expanded={showManualForm}
          >
            <span>
              <ClipboardPenLine size={17} />

              {showManualForm
                ? "Close Profile Form"
                : "Open Profile Forms"}
            </span>

            <ChevronDown
              size={18}
              className={
                showManualForm
                  ? "cs-chevron-open"
                  : ""
              }
            />
          </button>
        </section>
      </div>

      {children}
    </div>
  );
}
