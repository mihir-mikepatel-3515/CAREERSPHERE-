
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";

import {
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";

import ProfileReviewPanel from "@/app/components/profile/ProfileReviewPanel";
import MasterProfileWizard from "@/app/components/profile/MasterProfileWizard";

import PersonalInformationForm from "@/app/components/profile/PersonalInformationForm";
import ProfileAllSectionsView from "@/app/components/profile/ProfileAllSectionsView";
import { PendingApplicationReturn } from "@/app/components/jobs/ProfileCompletionGate";
import ProfessionalHeadlineForm from "@/app/components/profile/ProfessionalHeadlineForm";
import ProfessionalSummaryStep from "@/app/components/profile/ProfessionalSummaryStep";
import WorkExperienceForm from "@/app/components/profile/WorkExperienceForm";
import EducationForm from "@/app/components/profile/EducationForm";
import InternshipsTrainingForm from "@/app/components/profile/InternshipsTrainingForm";
import CareerGapsTransitionsForm from "@/app/components/profile/CareerGapsTransitionsForm";
import TechnicalSkillsForm from "@/app/components/profile/TechnicalSkillsForm";
import SoftSkillsForm from "@/app/components/profile/SoftSkillsForm";
import IndustryExperienceForm from "@/app/components/profile/IndustryExperienceForm";
import ManagementLeadershipForm from "@/app/components/profile/ManagementLeadershipForm";
import ProjectsForm from "@/app/components/profile/ProjectsForm";
import CertificationsForm from "@/app/components/profile/CertificationsForm";

import {
  AchievementsForm,
  MeasurableAchievementsForm,
  PublicationsResearchForm,
  VolunteerExperienceForm,
  LanguagesForm,
  ProfessionalMembershipsForm,
  CareerPreferencesForm,
  PortfolioLinksForm,
  AdditionalInformationForm,
  ReferencesForm,
  CustomResumeSectionsForm,
  SupportingDocumentsForm,
} from "@/app/components/profile/AdditionalProfileForms";

import {
  MASTER_PROFILE_ARRAY_SECTIONS,
  getProfileData,
  saveProfileData,
  calculateProfileCompletion,
  canAccessResume,
  getProfileProposals,
  approveProfileProposal,
  clarifyAndApproveProfileProposal,
  rejectProfileProposal,
  approveAllEligibleProposals,
  addProfileRecord,
  updateProfileRecord,
  deleteProfileRecord,
} from "@/lib/profileManager";

import { MASTER_PROFILE_STEPS } from "@/lib/profileSteps";
import { getProfileDraft, saveProfileDraft, clearProfileDraft } from "@/lib/profileDraft";

// --------------------------------------------------
// PROFILE SECTION FIELD MAPPING
// --------------------------------------------------



// --------------------------------------------------
// MAIN PROFILE PAGE
// --------------------------------------------------

export default function CandidateProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const profileMode = searchParams.get("mode") || "";
  const requestedSection = searchParams.get("section") || "";
  const highlightMissing = searchParams.get("missing") === "true";
  const { updateProfile: syncAuthProfile } = useAuth();

  const [profile, setProfile] = useState(null);
  const profileLoaded = profile !== null;
  const [proposals, setProposals] = useState([]);
  const [reviewing, setReviewing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [pageMessage, setPageMessage] = useState("");

  const [requestedStepId, setRequestedStepId] = useState("");
  const [requestedStepData, setRequestedStepData] = useState(null);
  const [remainingQueueIds, setRemainingQueueIds] = useState(null);
  const [wizardOpenKey, setWizardOpenKey] = useState(0);
  const [wizardFullscreen, setWizardFullscreen] = useState(false);
  const [reviewModalFullscreen, setReviewModalFullscreen] = useState(false);
  const [showManualForm, setShowManualForm] = useState(
    () => profileMode === "manual"
  );
  const [prevProfileMode, setPrevProfileMode] = useState(profileMode);

  if (prevProfileMode !== profileMode) {
    setPrevProfileMode(profileMode);
    if (profileMode === "manual") {
      setRemainingQueueIds(null);
      setWizardOpenKey((k) => k + 1);
      setShowManualForm(true);
    }
  }

  const availableSteps = useMemo(
    () => MASTER_PROFILE_STEPS.filter((step) => step.implemented),
    []
  );

  useEffect(() => {
    if (profileMode !== "manual" || !requestedSection) return;
    const step = availableSteps.find((item) => item.id === requestedSection);
    if (!step) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setRemainingQueueIds(null);
      setRequestedStepData(null);
      setRequestedStepId(step.id);
      setWizardOpenKey((key) => key + 1);
      setShowManualForm(true);
    });
    return () => { cancelled = true; };
  }, [availableSteps, profileMode, requestedSection]);

  const activeWizardSteps = useMemo(() => {
    if (!remainingQueueIds) return availableSteps;
    const queued = availableSteps.filter((step) =>
      remainingQueueIds.includes(step.id)
    );
    return queued.length > 0 ? queued : availableSteps;
  }, [availableSteps, remainingQueueIds]);
  const clearRequestedStep = useCallback(() => {
    setRequestedStepId("");
    setRequestedStepData(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    function syncProfileFromStorage() {
      if (cancelled) return;
      setProfile(getProfileData());
      setProposals(getProfileProposals());
    }

    queueMicrotask(() => {
      if (cancelled) return;
      setProfile(getProfileData());
      setProposals(getProfileProposals());
    });

    window.addEventListener("storage", syncProfileFromStorage);
    window.addEventListener("focus", syncProfileFromStorage);
    window.addEventListener("careersphere-user-data-ready", syncProfileFromStorage);
    window.addEventListener("careersphere-profile-updated", syncProfileFromStorage);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", syncProfileFromStorage);
      window.removeEventListener("focus", syncProfileFromStorage);
      window.removeEventListener("careersphere-user-data-ready", syncProfileFromStorage);
      window.removeEventListener("careersphere-profile-updated", syncProfileFromStorage);
    };
  }, []);

  useEffect(() => {
    if (!showManualForm || !profileLoaded) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setShowManualForm(false);
        setRemainingQueueIds(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showManualForm, profileLoaded]);

  useEffect(() => {
    if (!showManualForm || !profileLoaded) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showManualForm, profileLoaded]);

  if (!profile) {
    return (
      <div className="cs-page">
        <p>Loading your profile...</p>
      </div>
    );
  }

  const pendingProposals = proposals.filter(
    (proposal) => proposal.status === "PENDING"
  );

  function refreshProposals() {
    setProposals(getProfileProposals());
  }

  function refreshProfile() {
    const latestProfile = getProfileData();

    setProfile(latestProfile);

    return latestProfile;
  }

  // --------------------------------------------------
  // SAVE REPEATABLE SECTION
  // --------------------------------------------------

  function saveRepeatableSection(currentProfile, formData, section) {
    const existingRecords = Array.isArray(currentProfile[section])
      ? currentProfile[section]
      : [];

    if (!Array.isArray(formData?.[section])) {
      return {
        success: false,
        message: `Unable to save ${section}: the section data is missing.`,
      };
    }

    const nextRecords = formData[section].filter(
      (record) => record && typeof record === "object" && !Array.isArray(record)
    );

    const nextIds = new Set(
      nextRecords.map((record) => record.id).filter(Boolean)
    );

    for (const record of nextRecords) {
      const existingRecord = existingRecords.find(
        (item) => item.id === record.id
      );

      const { id, ...recordChanges } = record;

      if (existingRecord) {
        const hasChanges =
          JSON.stringify(existingRecord) !== JSON.stringify(record);

        if (hasChanges) {
          const result = updateProfileRecord(
            section,
            id,
            recordChanges
          );

          if (!result?.success) {
            return {
              success: false,
              message:
                result?.message || `Unable to update ${section}.`,
            };
          }
        }
      } else {
        const result = addProfileRecord(section, record);

        if (!result?.success) {
          return {
            success: false,
            message:
              result?.message || `Unable to add ${section}.`,
          };
        }
      }
    }

    for (const existingRecord of existingRecords) {
      if (!nextIds.has(existingRecord.id)) {
        const result = deleteProfileRecord(
          section,
          existingRecord.id
        );

        if (!result?.success) {
          return {
            success: false,
            message:
              result?.message || `Unable to remove ${section}.`,
          };
        }
      }
    }

    return {
      success: true,
      profile: getProfileData(),
    };
  }

  // --------------------------------------------------
  // SAVE WIZARD STEP
  // --------------------------------------------------

  async function handleSaveWizardStep({ step, formData }) {
    const currentProfile = getProfileData();

    if (!currentProfile || !step) {
      return {
        success: false,
        message: "Unable to load your profile.",
      };
    }

    let updatedProfile = { ...currentProfile };

    // Step IDs remain UI identifiers; the step's schema section is the
    // canonical key and the schema decides whether that key is repeatable.
    const repeatableSection = MASTER_PROFILE_ARRAY_SECTIONS.includes(step.section)
      ? step.section
      : null;

    if (repeatableSection) {
      const result = saveRepeatableSection(
        currentProfile,
        formData,
        repeatableSection
      );

      if (!result.success) {
        setPageMessage(result.message);

        return {
          success: false,
          message: result.message,
        };
      }

      updatedProfile = result.profile || getProfileData();
    } else {
      switch (step.id) {
        case "personal-information":
          updatedProfile.personalInfo = {
            ...(currentProfile.personalInfo || {}),
            ...(formData.personalInfo || {}),
          };
          break;

        case "professional-headline": {
          const headline = formData.professionalHeadline || "";

          updatedProfile.professionalHeadline = headline;

          updatedProfile.personalInfo = {
            ...(currentProfile.personalInfo || {}),
            headline,
          };
          break;
        }

        case "professional-summary":
          updatedProfile.professionalSummary =
            formData.professionalSummary || "";
          break;

        case "career-preferences":
          updatedProfile.careerPreferences = {
            ...(currentProfile.careerPreferences || {}),
            ...(formData.careerPreferences || {}),
          };
          break;

        default:
          return {
            success: false,
            message: "This section is not available yet.",
          };
      }

      const result = saveProfileData(updatedProfile);

      if (!result?.success) {
        setPageMessage(
          result?.message || "Unable to save this section."
        );

        return {
          success: false,
          message:
            result?.message || "Unable to save this section.",
        };
      }

      updatedProfile = result.profile || getProfileData();
    }

    const finalSavedProfile = updatedProfile || getProfileData();
    syncAuthProfile(finalSavedProfile);
    setProfile(finalSavedProfile);

    // Keep draft aligned with approved profile so reopening Edit Profile never restores stale data.
    const existingDraft = getProfileDraft() || {};
    saveProfileDraft({
      ...existingDraft,
      formData: finalSavedProfile,
    });

    const nextPct = calculateProfileCompletion(finalSavedProfile);
    setPageMessage(`Saved! ${step.title} updated (Profile completion: ${nextPct}%).`);

    return { success: true };
  }

  // --------------------------------------------------
  // CLARIFY & APPROVE / REJECT PROPOSALS
  // --------------------------------------------------

  function handleClarifyAndApprove(proposalId, proposedValue) {
    const result = clarifyAndApproveProfileProposal(proposalId, proposedValue);
    if (!result?.success) {
      setPageMessage(result?.message || "Please complete the required information.");
      return false;
    }
    clearProfileDraft();
    refreshProfile();
    refreshProposals();
    setPageMessage("Clarification saved and this profile field was approved.");
    return true;
  }

  // --------------------------------------------------
  // APPROVE / REJECT PROPOSALS
  // --------------------------------------------------

  function handleApproveProposal(proposalId) {
    try {
      const result = approveProfileProposal(proposalId);

      if (result?.success === false) {
        setPageMessage(
          result.message || "Unable to approve this change."
        );
        return;
      }

      clearProfileDraft();
      refreshProfile();
      refreshProposals();

      setPageMessage(
        "The selected profile change has been approved."
      );
    } catch (error) {
      console.error("Proposal approval error:", error);

      setPageMessage(
        "Unable to approve this change. Please try again."
      );
    }
  }

  function handleRejectProposal(proposalId) {
    try {
      const result = rejectProfileProposal(proposalId);

      if (result?.success === false) {
        setPageMessage(
          result.message || "Unable to reject this change."
        );
        return;
      }

      refreshProposals();

      setPageMessage(
        "The suggested change has been rejected."
      );
    } catch (error) {
      console.error("Proposal rejection error:", error);

      setPageMessage(
        "Unable to reject this change. Please try again."
      );
    }
  }

  function handleApproveAll() {
    if (reviewing) return;

    setReviewing(true);
    setPageMessage("");

    try {
      const result = approveAllEligibleProposals();

      clearProfileDraft();
      refreshProfile();
      refreshProposals();

      if (!result?.success) {
        const failedCount = result?.failed?.length || 0;

        setPageMessage(
          result?.message ||
            `Approval could not be completed. ${failedCount} suggestion(s) need attention.`
        );

        if (result?.failed?.length) {
          console.error(
            "Suggestions that could not be approved:",
            result.failed
          );
        }

        return;
      }

      const approvedCount = result.approvedCount || 0;
      const failed = result.failed || [];

      if (failed.length > 0) {
        const failedNames = failed
          .map((item) => item.field || item.id)
          .join(", ");

        setPageMessage(
          `${approvedCount} suggestions approved. ${failed.length} could not be approved: ${failedNames}. Check the browser console for details.`
        );
      } else {
        setPageMessage(
          `Success! ${approvedCount} suggestions approved and saved to your profile.`
        );
      }
    } catch (error) {
      console.error("Approve all error:", error);

      setPageMessage(
        error.message || "Unable to approve all changes. Please try again."
      );
    } finally {
      setReviewing(false);
    }
  }

  // --------------------------------------------------
  // FINAL SAVE + RESUME BUILDER REDIRECT
  // --------------------------------------------------

  function handleSaveProfileAndContinue() {


    if (savingProfile) return;

    setSavingProfile(true);
    setPageMessage("");

    try {
      const latestProfile = getProfileData();

      const saveResult = saveProfileData(latestProfile);

      if (!saveResult?.success) {
        setPageMessage(
          saveResult?.message ||
            "Your profile could not be saved. Please try again."
        );
        return;
      }

      const savedProfile = saveResult.profile || getProfileData();

      setProfile(savedProfile);

      const savedCompletion =
        calculateProfileCompletion(savedProfile);

      if (canAccessResume(savedProfile)) {
        setPageMessage(
          "Your profile has been saved. Opening Resume Builder..."
        );

        router.push("/candidate/resume");
        return;
      }

     const remaining = 20 - savedCompletion;

setPageMessage(
  `Your approved profile information has been saved successfully. You are ${savedCompletion}% complete. Add ${remaining}% more profile information to unlock Resume Builder.`
);


    } catch (error) {
      console.error("Final profile save error:", error);

      setPageMessage(
        "Something went wrong while saving your profile. Please try again."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  // --------------------------------------------------
  // WIZARD SECTION RENDERER
  // --------------------------------------------------

  function renderProfileStep({ step, data, onChange }) {
    switch (step.id) {
      case "personal-information":
        return (
          <PersonalInformationForm
            value={data.personalInfo || {}}
            onChange={(personalInfo) =>
              onChange({ personalInfo })
            }
            remainingOnly={Boolean(remainingQueueIds)}
            baselineValue={profile?.personalInfo || {}}
          />
        );

      case "professional-headline":
        return (
          <ProfessionalHeadlineForm
            value={data.professionalHeadline || ""}
            onChange={(professionalHeadline) =>
              onChange({ professionalHeadline })
            }
          />
        );

      case "professional-summary":
        return (
          <ProfessionalSummaryStep
            value={data.professionalSummary || ""}
            onChange={(professionalSummary) =>
              onChange({ professionalSummary })
            }
          />
        );

      case "work-experience":
        return (
          <WorkExperienceForm
            value={data.workExperience || []}
            onChange={(workExperience) =>
              onChange({ workExperience })
            }
          />
        );

      case "education":
        return (
          <EducationForm
            formData={data}
            onChange={onChange}
          />
        );

      case "internships-training":
        return (
          <InternshipsTrainingForm
            formData={data}
            onChange={onChange}
          />
        );

      case "career-gaps-transitions":
        return (
          <CareerGapsTransitionsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "technical-skills":
        return (
          <TechnicalSkillsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "soft-skills":
        return (
          <SoftSkillsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "industry-experience":
        return (
          <IndustryExperienceForm
            formData={data}
            onChange={onChange}
          />
        );

      case "management-leadership":
        return (
          <ManagementLeadershipForm
            formData={data}
            onChange={onChange}
          />
        );

      case "projects":
        return (
          <ProjectsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "certifications":
        return (
          <CertificationsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "achievements":
        return (
          <AchievementsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "measurable-achievements":
        return (
          <MeasurableAchievementsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "publications-research":
        return (
          <PublicationsResearchForm
            formData={data}
            onChange={onChange}
          />
        );

      case "volunteer-experience":
        return (
          <VolunteerExperienceForm
            formData={data}
            onChange={onChange}
          />
        );

      case "languages":
        return (
          <LanguagesForm
            formData={data}
            onChange={onChange}
          />
        );

      case "professional-memberships":
        return (
          <ProfessionalMembershipsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "career-preferences":
        return (
          <CareerPreferencesForm
            formData={data}
            onChange={onChange}
            remainingOnly={Boolean(remainingQueueIds)}
            baselineValues={profile?.careerPreferences || {}}
          />
        );

      case "portfolio-links":
        return (
          <PortfolioLinksForm
            formData={data}
            onChange={onChange}
          />
        );

      case "additional-information":
        return (
          <AdditionalInformationForm
            formData={data}
            onChange={onChange}
          />
        );

      case "references":
        return (
          <ReferencesForm
            formData={data}
            onChange={onChange}
          />
        );

      case "custom-resume-sections":
        return (
          <CustomResumeSectionsForm
            formData={data}
            onChange={onChange}
          />
        );

      case "supporting-documents":
        return (
          <SupportingDocumentsForm
            formData={data}
            onChange={onChange}
          />
        );

      default:
        return (
          <section className="cs-panel">
            <p>This section is not available yet.</p>
          </section>
        );
    }
  }

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------


  function closeManualModal() {
    setShowManualForm(false);
    setRemainingQueueIds(null);
  }

  return (
    <div className="cs-page cs-profile-compact-page">
      <PendingApplicationReturn />
      {pageMessage && (
        <div className="cs-profile-page-message" role="status">
          {pageMessage}
        </div>
      )}

      <ProfileAllSectionsView
        profile={profile}
        steps={availableSteps}
        completion={calculateProfileCompletion(profile)}
        onEditAll={() => {
          setProfile(getProfileData());
          setRemainingQueueIds(null);
          setRequestedStepData(null);
          setRequestedStepId("personal-information");
          setWizardOpenKey((k) => k + 1);
          setShowManualForm(true);
        }}
        onEditSection={(stepId) => {
          setProfile(getProfileData());
          setRemainingQueueIds(null);
          setRequestedStepData(null);
          setRequestedStepId(stepId);
          setWizardOpenKey((k) => k + 1);
          setShowManualForm(true);
        }}
      />

      {pendingProposals.length > 0 && typeof document !== "undefined" && createPortal(
        <div className="cs-wizard-modal-overlay">
          <section
            className={`cs-wizard-modal ${reviewModalFullscreen ? "cs-modal-fullscreen" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="Review Extracted Career Suggestions"
          >
            <header className="cs-wizard-modal-header">
              <div>
                <p className="cs-eyebrow">PENDING AI / DOCUMENT REVIEW</p>
                <h2>Review Suggested Profile Updates ({pendingProposals.length})</h2>
              </div>
              <div className="cs-modal-header-actions">
                <button
                  type="button"
                  className="cs-wizard-modal-close"
                  onClick={() => setReviewModalFullscreen((v) => !v)}
                  aria-label={reviewModalFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                >
                  {reviewModalFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
              </div>
            </header>
            <div
              className="cs-wizard-modal-body"
              data-highlight-missing={highlightMissing ? "true" : undefined}
            >
              {highlightMissing && (
                <div className="auth-message is-success" role="status" style={{ marginBottom: 14 }}>
                  Showing your first incomplete section. Fill in the missing details below and save.
                </div>
              )}
              <ProfileReviewPanel
                proposals={proposals}
                onApprove={handleApproveProposal}
                onReject={handleRejectProposal}
                onApproveAll={handleApproveAll}
                onClarifyAndApprove={handleClarifyAndApprove}
                onRefresh={refreshProposals}
                reviewing={reviewing}
                statusMessage={pageMessage}
              />
            </div>
          </section>
        </div>,
        document.body
      )}

      {/* POPUP MODAL CARD FOR PRE-POPULATED MANUAL PROFILE EDITING */}
      {showManualForm && profileLoaded && typeof document !== "undefined" && createPortal(
        <div
          className="cs-wizard-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              if (wizardFullscreen) {
                setWizardFullscreen(false);
              } else {
                closeManualModal();
              }
            }
          }}
        >
          <section
            className={`cs-wizard-modal ${wizardFullscreen ? "cs-modal-fullscreen" : ""}`}
            id="cs-master-profile-wizard"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cs-wizard-modal-title"
          >
            <header className="cs-wizard-modal-header">
              <div>
                <p className="cs-eyebrow">
                  {remainingQueueIds ? "REMAINING PROFILE SECTIONS" : "MASTER CAREER PROFILE"}
                </p>
                <h2 id="cs-wizard-modal-title">
                  {remainingQueueIds
                    ? "Enter Remaining Profile Information"
                    : "Edit Your Saved Career Profile"}
                </h2>
              </div>

              <div className="cs-modal-header-actions">
                <button
                  type="button"
                  className="cs-wizard-modal-close"
                  onClick={() => setWizardFullscreen((v) => !v)}
                  aria-label={wizardFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                  title={wizardFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                >
                  {wizardFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                <button
                  type="button"
                  className="cs-wizard-modal-close"
                  onClick={() => {
                    setWizardFullscreen(false);
                    closeManualModal();
                  }}
                  aria-label="Close profile form"
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>
            </header>

            <div
              className="cs-wizard-modal-body"
              data-highlight-missing={highlightMissing ? "true" : undefined}
            >
              {highlightMissing && (
                <div className="auth-message is-success" role="status" style={{ marginBottom: 14 }}>
                  Showing your first incomplete section. Fill in the missing details below and save.
                </div>
              )}
              <MasterProfileWizard
                key={`wizard-${wizardOpenKey}-${remainingQueueIds ? remainingQueueIds.join(",") : "all"}`}
                steps={activeWizardSteps}
                initialData={profile}
                onSaveStep={handleSaveWizardStep}
                renderStep={renderProfileStep}
                requestedStepId={requestedStepId}
                onRequestedStepHandled={clearRequestedStep}
                requestedStepData={requestedStepData}
                onBuildResume={() => {
                  closeManualModal();
                  handleSaveProfileAndContinue();
                }}
                restoreStepPosition={false}
                onDone={() => {
                  closeManualModal();
                  setPageMessage("Profile sections saved. Review your updated completion above.");
                }}
              />
            </div>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
