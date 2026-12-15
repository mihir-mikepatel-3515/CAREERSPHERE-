
"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  CloudOff,
  Save,
  SkipForward,
} from "lucide-react";

import {
  getProfileDraft,
  saveProfileDraft,
} from "@/lib/profileDraft";
import { scrollAndFocusTarget } from "@/lib/scrollToField";

function mergeSavedWithDraft(savedProfile = {}, draftFormData = {}) {
  const saved = savedProfile && typeof savedProfile === "object" ? savedProfile : {};
  const draft = draftFormData && typeof draftFormData === "object" ? draftFormData : {};
  const merged = { ...saved };

  for (const [key, draftVal] of Object.entries(draft)) {
    const savedVal = saved[key];
    if (Array.isArray(savedVal)) {
      if (savedVal.length === 0 && Array.isArray(draftVal) && draftVal.length > 0) {
        merged[key] = draftVal;
      }
      continue;
    }
    if (savedVal && typeof savedVal === "object") {
      const nextObj = { ...savedVal };
      if (draftVal && typeof draftVal === "object") {
        for (const [nestedKey, nestedVal] of Object.entries(draftVal)) {
          const hasSavedNested =
            typeof savedVal[nestedKey] === "boolean"
              ? savedVal[nestedKey]
              : Boolean(String(savedVal[nestedKey] ?? "").trim());
          if (!hasSavedNested && nestedVal !== undefined && nestedVal !== "") {
            nextObj[nestedKey] = nestedVal;
          }
        }
      }
      merged[key] = nextObj;
      continue;
    }
    const hasSavedPrimitive =
      typeof savedVal === "boolean" ? savedVal : Boolean(String(savedVal ?? "").trim());
    if (!hasSavedPrimitive && draftVal !== undefined && draftVal !== "") {
      merged[key] = draftVal;
    }
  }

  return merged;
}

export default function MasterProfileWizard({
  steps = [],
  initialData = {},
  renderStep,
  onSaveStep,
  requestedStepId = "",
  onRequestedStepHandled,
  requestedStepData = null,
  onBuildResume,
  restoreStepPosition = true,
  onDone,
}) {
  const [formData, setFormData] = useState(initialData);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [completedSteps, setCompletedSteps] = useState([]);
  const [skippedSteps, setSkippedSteps] = useState([]);

  const [loaded, setLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState("loading");
  const [lastSaved, setLastSaved] = useState(null);
  const [isOnline, setIsOnline] = useState(true);

  const currentStep = steps[currentIndex];
  const totalSteps = steps.length;

  const progress = totalSteps
    ? Math.round(
        (completedSteps.length / totalSteps) * 100
      )
    : 0;

  const initialDataRef = useRef(initialData);
  const stepsRef = useRef(steps);
  const restoreStepPositionRef = useRef(restoreStepPosition);

  useEffect(() => {
    stepsRef.current = steps;
  }, [steps]);

  useEffect(() => {
    initialDataRef.current = initialData;
  }, [initialData]);

  // Restore draft only cleanly without overwriting saved/approved Master Profile fields.
  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      if (!restoreStepPositionRef.current) {
        setFormData({ ...(initialDataRef.current || {}) });
        setCompletedSteps([]);
        setSkippedSteps([]);
        setCurrentIndex(0);
        setLastSaved(null);
        setSaveStatus("ready");
        setLoaded(true);
        return;
      }

      const draft = getProfileDraft();

      if (draft) {
        setFormData(
          mergeSavedWithDraft(initialDataRef.current || {}, draft.formData || {})
        );

        setCompletedSteps(draft.completedSteps || []);
        setSkippedSteps(draft.skippedSteps || []);

        const restoredIndex = stepsRef.current.findIndex(
          (step) => step.id === draft.currentStepId
        );

        setCurrentIndex(restoredIndex >= 0 ? restoredIndex : 0);

        setLastSaved(draft.updatedAt || null);
      }

      setSaveStatus("ready");
      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Open a section selected from the profile checklist.
  useEffect(() => {
    if (!loaded || !requestedStepId) return;

    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      const requestedIndex = steps.findIndex(
        (step) => step.id === requestedStepId
      );

      if (requestedIndex >= 0) {
        setCurrentIndex(requestedIndex);
        if (requestedStepData && typeof requestedStepData === "object") {
          setFormData((current) => ({ ...current, ...requestedStepData }));
        }
      }

      onRequestedStepHandled?.();
    });

    return () => {
      cancelled = true;
    };
  }, [requestedStepId, loaded, steps, onRequestedStepHandled, requestedStepData]);

  // Monitor internet connection.
  useEffect(() => {
    function updateConnection() {
      setIsOnline(navigator.onLine);
    }

    updateConnection();

    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);

    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  // Automatically save the draft after changes.
  useEffect(() => {
    if (!loaded || !currentStep) return;

    const timeout = setTimeout(() => {
      setSaveStatus("saving");

      const result = saveProfileDraft({
        formData,
        currentStepId: currentStep.id,
        completedSteps,
        skippedSteps,
      });

      if (result.success) {
        setSaveStatus("saved");
        setLastSaved(result.updatedAt);
      } else {
        setSaveStatus("error");
      }
    }, 700);

    return () => clearTimeout(timeout);
  }, [
    formData,
    currentIndex,
    currentStep,
    completedSteps,
    skippedSteps,
    loaded,
  ]);

  function updateFormData(updatedData) {
    setSaveStatus("saving");
    setFormData((current) => ({
      ...current,
      ...updatedData,
    }));
  }

  async function handleSaveOnly() {
    if (!currentStep || !currentStep.implemented || !onSaveStep) {
      return;
    }

    setSaveStatus("saving");
    try {
      const result = await onSaveStep({
        step: currentStep,
        formData,
      });

      if (!result || result.success === false) {
        setSaveStatus("error");
        return;
      }

      const nextCompleted = [
        ...new Set([...completedSteps, currentStep.id]),
      ];
      setCompletedSteps(nextCompleted);
      setSkippedSteps(skippedSteps.filter((id) => id !== currentStep.id));

      saveProfileDraft({
        formData,
        currentStepId: currentStep.id,
        completedSteps: nextCompleted,
        skippedSteps,
      });

      setLastSaved(new Date().toISOString());
      setSaveStatus("saved");
    } catch (error) {
      console.error("Section save error:", error);
      setSaveStatus("error");
    }
  }

  async function handleSaveAndContinue() {
    if (!currentStep || !currentStep.implemented || !onSaveStep) {
      return;
    }

    setSaveStatus("saving");

    try {
      const result = await onSaveStep({
        step: currentStep,
        formData,
      });

      if (!result || result.success === false) {
        setSaveStatus("error");
        return;
      }

      const nextCompleted = [
        ...new Set([
          ...completedSteps,
          currentStep.id,
        ]),
      ];

      const nextSkipped = skippedSteps.filter(
        (id) => id !== currentStep.id
      );

      setCompletedSteps(nextCompleted);
      setSkippedSteps(nextSkipped);

      const nextIndex = Math.min(
        currentIndex + 1,
        totalSteps - 1
      );

      saveProfileDraft({
        formData,
        currentStepId:
          steps[nextIndex]?.id || currentStep.id,
        completedSteps: nextCompleted,
        skippedSteps: nextSkipped,
      });

      setLastSaved(new Date().toISOString());
      setSaveStatus("saved");

      if (currentIndex < totalSteps - 1) {
        setCurrentIndex(nextIndex);
      } else {
        onDone?.();
      }
    } catch (error) {
      console.error("Unable to save wizard section:", error);
      setSaveStatus("error");
    }
  }


  async function handleBuildResume() {
    if (currentStep?.implemented && onSaveStep) {
      const result = await onSaveStep({ step: currentStep, formData });
      if (!result || result.success === false) return;
    }
    onBuildResume?.();
  }

  function handleSkip() {
    if (!currentStep) return;

    const nextSkipped = [
      ...new Set([
        ...skippedSteps,
        currentStep.id,
      ]),
    ];

    const nextCompleted = completedSteps.filter(
      (id) => id !== currentStep.id
    );

    setSkippedSteps(nextSkipped);
    setCompletedSteps(nextCompleted);

    const nextIndex = Math.min(
      currentIndex + 1,
      totalSteps - 1
    );

    const result = saveProfileDraft({
      formData,
      currentStepId:
        steps[nextIndex]?.id || currentStep.id,
      completedSteps: nextCompleted,
      skippedSteps: nextSkipped,
    });

    setSaveStatus(result.success ? "saved" : "error");

    if (result.success) {
      setLastSaved(result.updatedAt);
    }

    if (currentIndex < totalSteps - 1) {
      setCurrentIndex(nextIndex);
    } else {
      onDone?.();
    }
  }

  function goPrevious() {
    setCurrentIndex((index) =>
      Math.max(0, index - 1)
    );
  }

  useEffect(() => {
    scrollAndFocusTarget(".cs-wizard-content", { block: "start" });
  }, [currentIndex, requestedStepId]);

  if (!loaded) {
    return (
      <section className="cs-panel">
        <p>Restoring your saved profile...</p>
      </section>
    );
  }

  if (!totalSteps || !currentStep) {
    return (
      <section className="cs-panel">
        <p>No profile sections are available.</p>
      </section>
    );
  }

  return (
    <div className="cs-master-wizard">
      {/* WIZARD HEADER */}
      <section className="cs-panel cs-wizard-header">
        <div className="cs-wizard-topline">
          <div>
            <p className="cs-eyebrow">
              {restoreStepPosition ? "MASTER CAREER PROFILE" : "REMAINING PROFILE DETAILS"}
            </p>
            <h2>{currentIndex + 1}. {currentStep.title}</h2>
          </div>

          <div className="cs-wizard-save-status">
            {isOnline ? (
              <Cloud size={17} />
            ) : (
              <CloudOff size={17} />
            )}

            <span>
              {!isOnline
                ? "Offline – saving locally"
                : saveStatus === "saving"
                  ? "Saving draft..."
                  : saveStatus === "saved"
                    ? "Draft saved"
                    : saveStatus === "error"
                      ? "Save failed"
                      : "Ready"}
            </span>
          </div>
        </div>

        <div className="cs-wizard-progress-info">
          <span>
            Step {currentIndex + 1} of {totalSteps}
          </span>

          <strong>
            {progress}% of wizard steps completed
          </strong>
        </div>

        <div className="cs-progress-track">
          <div
            className="cs-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="cs-form-helper">
          {completedSteps.length} completed ·{" "}
          {skippedSteps.length} skipped ·{" "}
          {totalSteps -
            completedSteps.length -
            skippedSteps.length}{" "}
          remaining
        </p>

        {lastSaved && (
          <p className="cs-wizard-last-saved">
            Last saved: {new Date(lastSaved).toLocaleString()}
          </p>
        )}
      </section>

      {/* CURRENT SECTION */}
      <section
        className="cs-wizard-content"
        onClick={(event) => {
          const trigger = event.target?.closest?.("button");
          if (!trigger) return;
          window.requestAnimationFrame(() => {
            const activeForm = event.currentTarget?.querySelector?.(
              "form, .cs-work-form, .cs-education-form, .cs-record-form, .cs-extra-form"
            );
            if (activeForm) {
              scrollAndFocusTarget(activeForm, { block: "nearest", highlight: true });
            }
          });
        }}
      >
        {renderStep({
          step: currentStep,
          data: formData,
          onChange: updateFormData,
        })}
      </section>

      {/* WIZARD FOOTER */}
      <section className="cs-panel cs-wizard-footer">
        <button
          type="button"
          className="cs-secondary-button"
          onClick={goPrevious}
          disabled={currentIndex === 0}
        >
          <ArrowLeft size={17} />
          Previous
        </button>

        <div className="cs-wizard-footer-right">
          <button
            type="button"
            className="cs-secondary-button"
            onClick={handleSaveOnly}
            disabled={!currentStep.implemented || !onSaveStep}
          >
            <Save size={17} />
            Save Section
          </button>

          <button
            type="button"
            className="cs-secondary-button"
            onClick={handleSkip}
          >
            <SkipForward size={17} />
            Skip for Now
          </button>

          {currentIndex === totalSteps - 1 && onBuildResume && (
            <button
              type="button"
              className="cs-primary-button cs-wizard-build-resume"
              onClick={handleBuildResume}
            >
              Build Resume <ArrowRight size={17} />
            </button>
          )}

          <button
            type="button"
            className="cs-primary-button"
            onClick={handleSaveAndContinue}
            disabled={!currentStep.implemented || !onSaveStep}
          >
            {currentIndex === totalSteps - 1
              ? "Save Section"
              : "Save & Continue"}

            <ArrowRight size={17} />
          </button>
        </div>
      </section>
    </div>
  );
}
