
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  CheckCircle2,
  LockKeyhole,
  UserRound,
  MapPin,
  ClipboardPenLine,
  X,
  Maximize2,
  Minimize2,
  BriefcaseBusiness,
  ArrowUpRight,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";

import ProfileInputMethods from "@/app/components/profile/ProfileInputMethods";
import ProfileReviewPanel from "@/app/components/profile/ProfileReviewPanel";
import MasterProfileWizard from "@/app/components/profile/MasterProfileWizard";

import PersonalInformationForm from "@/app/components/profile/PersonalInformationForm";
import ProfileAllSectionsView from "@/app/components/profile/ProfileAllSectionsView";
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
  getProfileData,
  saveProfileData,
  calculateProfileCompletion,
  canAccessResume,
  getProfileProposals,
  createProfileProposals,
  approveProfileProposal,
  clarifyAndApproveProfileProposal,
  rejectProfileProposal,
  approveAllEligibleProposals,
  addProfileRecord,
  updateProfileRecord,
  deleteProfileRecord,
} from "@/lib/profileManager";

import { MASTER_PROFILE_STEPS } from "@/lib/profileSteps";
import { getProfilePhoto } from "@/lib/profilePhotoStorage";
import { getProfileDraft, saveProfileDraft, clearProfileDraft } from "@/lib/profileDraft";
import { getApplications } from "@/lib/storage";

// --------------------------------------------------
// PROFILE SECTION FIELD MAPPING
// --------------------------------------------------



const PROFILE_SECTION_MAP = {
  "personal-information": "personalInfo",
  "professional-headline": "professionalHeadline",
  "professional-summary": "professionalSummary",
  "work-experience": "workExperience",
  education: "education",
  "internships-training": "internshipsTraining",
  "career-gaps-transitions": "careerGapsTransitions",
  "technical-skills": "technicalSkills",
  "soft-skills": "softSkills",
  "industry-experience": "industryExperience",
  "management-leadership": "managementLeadership",
  projects: "projects",
  certifications: "certifications",
  achievements: "achievements",
  "measurable-achievements": "measurableAchievements",
  "publications-research": "publicationsResearch",
  "volunteer-experience": "volunteerExperience",
  languages: "languages",
  "professional-memberships": "professionalMemberships",
  "career-preferences": "careerPreferences",
  "portfolio-links": "portfolioLinks",
  "additional-information": "additionalInformation",
  references: "references",
  "custom-resume-sections": "customResumeSections",
  "supporting-documents": "supportingDocuments",
};

const REPEATABLE_SECTION_MAP = {
  "work-experience": "workExperience",
  education: "education",
  "internships-training": "internshipsTraining",
  "career-gaps-transitions": "careerGapsTransitions",
  "technical-skills": "technicalSkills",
  "soft-skills": "softSkills",
  "industry-experience": "industryExperience",
  "management-leadership": "managementLeadership",
  projects: "projects",
  certifications: "certifications",
  achievements: "achievements",
  "measurable-achievements": "measurableAchievements",
  "publications-research": "publicationsResearch",
  "volunteer-experience": "volunteerExperience",
  languages: "languages",
  "professional-memberships": "professionalMemberships",
  "portfolio-links": "portfolioLinks",
  "additional-information": "additionalInformation",
  references: "references",
  "custom-resume-sections": "customResumeSections",
  "supporting-documents": "supportingDocuments",
};

// --------------------------------------------------
// PROFILE SECTION STATUS
// --------------------------------------------------

function hasAnyProfileValue(value) {
  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) && value !== 0;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.some((item) => hasAnyProfileValue(item));
  }

  if (value && typeof value === "object") {
    return Object.entries(value).some(([key, item]) => {
      if (
        [
          "id",
          "createdAt",
          "updatedAt",
          "deletedAt",
        ].includes(key)
      ) {
        return false;
      }

      return hasAnyProfileValue(item);
    });
  }

  return false;
}

function isProfileSectionAdded(profile, step) {
  const section =
    PROFILE_SECTION_MAP[step.id] || step.section;

  if (!section) return false;

  return hasAnyProfileValue(profile?.[section]);
}

function isProfileSectionComplete(profile, step) {
  if (step.id === "personal-information") {
    const info = profile?.personalInfo || {};
    return (
      typeof info.fullName === "string" &&
      info.fullName.trim().length > 0 &&
      typeof info.email === "string" &&
      info.email.trim().length > 0 &&
      typeof info.mobile === "string" &&
      info.mobile.trim().length > 0 &&
      typeof info.location === "string" &&
      info.location.trim().length > 0
    );
  }

  if (step.id === "professional-headline") {
    const headline =
      profile?.professionalHeadline ||
      profile?.personalInfo?.headline ||
      "";
    return typeof headline === "string" && headline.trim().length > 0;
  }

  if (step.id === "technical-skills") {
    const list = Array.isArray(profile?.technicalSkills)
      ? profile.technicalSkills
      : [];
    return (
      list.filter((item) =>
        typeof item === "string"
          ? item.trim().length > 0
          : Boolean(String(item?.skillName || item?.name || "").trim())
      ).length >= 3
    );
  }

  if (step.id === "work-experience") {
    const list = Array.isArray(profile?.workExperience) ? profile.workExperience : [];
    return list.some(
      (item) =>
        String(item?.company || "").trim().length > 0 &&
        String(item?.jobTitle || "").trim().length > 0
    );
  }

  if (step.id === "education") {
    const list = Array.isArray(profile?.education) ? profile.education : [];
    return list.some(
      (item) =>
        String(item?.degree || "").trim().length > 0 &&
        String(item?.institution || "").trim().length > 0
    );
  }

  if (step.id === "projects") {
    const list = Array.isArray(profile?.projects) ? profile.projects : [];
    return list.some(
      (item) =>
        String(item?.projectName || "").trim().length > 0 &&
        String(item?.description || "").trim().length > 0
    );
  }

  return isProfileSectionAdded(profile, step);
}

// --------------------------------------------------
// MAIN PROFILE PAGE
// --------------------------------------------------

export default function CandidateProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const profileMode = searchParams.get("mode") || "";
  const { updateProfile: syncAuthProfile, currentUser } = useAuth();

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
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState(() =>
    profileMode === "upload" ? "input" : "all"
  );
  const [resolvedPhotoUrl, setResolvedPhotoUrl] = useState("");
  const [applications, setApplications] = useState([]);
  const [wizardFullscreen, setWizardFullscreen] = useState(false);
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
    } else if (profileMode === "upload") {
      setRemainingQueueIds(null);
      setActiveWorkspaceTab("input");
      setShowManualForm(false);
    }
  }

  const availableSteps = useMemo(
    () => MASTER_PROFILE_STEPS.filter((step) => step.implemented),
    []
  );

  const remainingSteps = useMemo(() => {
    if (!profile) return availableSteps;
    return availableSteps.filter((step) => {
      if (step.id === "personal-information") {
        return !isProfileSectionComplete(profile, step);
      }
      return !isProfileSectionAdded(profile, step);
    });
  }, [availableSteps, profile]);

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

    function syncAppsAndProfile() {
      if (cancelled) return;
      setApplications(getApplications());
    }

    queueMicrotask(() => {
      if (cancelled) return;
      setProfile(getProfileData());
      setApplications(getApplications());
      const loadedProposals = getProfileProposals();
      setProposals(loadedProposals);
      if (loadedProposals.some((p) => p.status === "PENDING")) {
        setActiveWorkspaceTab("review");
      }
    });

    window.addEventListener("storage", syncAppsAndProfile);
    window.addEventListener("focus", syncAppsAndProfile);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", syncAppsAndProfile);
      window.removeEventListener("focus", syncAppsAndProfile);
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

// HANDLE DASHBOARD PROFILE ACTIONS

useEffect(() => {
  if (profileMode === "upload") {
    const frame = requestAnimationFrame(() => {
      document
        .getElementById("cs-profile-input-methods")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    });

    return () => cancelAnimationFrame(frame);
  }
}, [profileMode]);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    async function loadAvatar() {
      const ref = profile?.personalInfo?.profilePhoto || "";
      if (!ref) {
        if (!cancelled) setResolvedPhotoUrl("");
        return;
      }

      if (ref.startsWith("http") || ref.startsWith("data:image")) {
        if (!cancelled) setResolvedPhotoUrl(ref);
        return;
      }

      if (ref.startsWith("idb:")) {
        try {
          const url = await getProfilePhoto(ref);
          if (cancelled) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          objectUrl = url || "";
          setResolvedPhotoUrl(objectUrl);
        } catch {
          if (!cancelled) setResolvedPhotoUrl("");
        }
      }
    }

    loadAvatar();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [profile?.personalInfo?.profilePhoto]);

  if (!profile) {
    return (
      <div className="cs-page">
        <p>Loading your profile...</p>
      </div>
    );
  }

  const completion = calculateProfileCompletion(profile);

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

    const nextRecords = Array.isArray(formData[section])
      ? formData[section]
      : [];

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

    const repeatableSection = REPEATABLE_SECTION_MAP[step.id];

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
  // AI / DOCUMENT PROPOSALS
  // --------------------------------------------------

  function handleExtractedProposals(extractedData, source) {
    if (!Array.isArray(extractedData) || extractedData.length === 0) {
      setPageMessage(
        "No profile changes were found. Please provide more details."
      );
      return;
    }

    try {
      const result = createProfileProposals(extractedData, source);

      if (result?.success === false) {
        setPageMessage(
          result.message || "Unable to prepare profile suggestions."
        );
        return;
      }

      refreshProposals();
      setActiveWorkspaceTab("review");

      setPageMessage(
        "Information extracted. Review the suggested changes below. Nothing has been saved yet."
      );
    } catch (error) {
      console.error("Proposal creation error:", error);

      setPageMessage(
        "We could not prepare the suggested changes. Please try again."
      );
    }
  }

  function handleAIAnalysis(extractedData, source) {
    handleExtractedProposals(extractedData, source || "AI_TEXT");
  }

  function handleDocumentAnalysis(extractedData, source) {
    handleExtractedProposals(
      extractedData,
      source || "DOCUMENT_UPLOAD"
    );
  }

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

     const remaining = 60 - savedCompletion;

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
  // PROFILE HEADER DATA
  // --------------------------------------------------

  const fullName =
    profile.personalInfo?.fullName || currentUser?.name || "Your Name";

  const headline =
    profile.professionalHeadline ||
    profile.personalInfo?.headline ||
    "Add your professional headline";

  const location =
    profile.personalInfo?.location || "Add your location";

  const profilePhoto =
    profile.personalInfo?.profilePhoto || "";

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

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


  function handleOpenRemainingManual() {
    if (pendingProposals.length > 0) {
      setPageMessage(
        "Please approve or reject all fetched suggestions before entering remaining details."
      );
      return;
    }

    if (remainingSteps.length === 0) {
      setPageMessage("All profile sections already have information added.");
      return;
    }

    setRemainingQueueIds(remainingSteps.map((step) => step.id));
    setRequestedStepData(null);
    setRequestedStepId("");
    setWizardOpenKey((k) => k + 1);
    setShowManualForm(true);
    setPageMessage(
      `Opened ${remainingSteps.length} remaining profile ${
        remainingSteps.length === 1 ? "section" : "sections"
      } one by one.`
    );
  }

  function closeManualModal() {
    setShowManualForm(false);
    setRemainingQueueIds(null);
  }

  function handleShowManualFormChange(nextOpen) {
    if (!nextOpen) {
      setRemainingQueueIds(null);
    } else {
      setRemainingQueueIds(null);
      setProfile(getProfileData());
      setWizardOpenKey((k) => k + 1);
    }
    setShowManualForm(nextOpen);
  }

  return (
    <div className="cs-page cs-profile-compact-page">
      {/* COMPACT PROFILE IDENTITY + COMPLETION HEADER */}
      <section className="cs-panel cs-profile-hero-strip">
        <div className="cs-profile-hero-left">
          <div className="cs-profile-avatar-large">
            {resolvedPhotoUrl ? (
              <Image
                src={resolvedPhotoUrl}
                alt="Profile"
                width={64}
                height={64}
                unoptimized
              />
            ) : (
              initials || <UserRound size={24} />
            )}
          </div>

          <div className="cs-profile-identity-info">
            <h2>{fullName}</h2>
            <p>{headline}</p>
            <span>
              <MapPin size={14} />
              {location}
            </span>
          </div>
        </div>

        <div className="cs-profile-hero-progress">
          <div className="cs-completion-heading">
            <div>
              <strong>Master Profile Completion</strong>
              <p>
                Resume Studio unlocks at 60% · Portfolio unlocks at 80%
              </p>
            </div>
            <strong>{completion}%</strong>
          </div>

          <div
            className="cs-progress-track"
            role="progressbar"
            aria-valuenow={completion}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Profile completion"
          >
            <div
              className="cs-progress-fill"
              style={{ width: `${completion}%` }}
            />
          </div>

          <div className="cs-unlock-status">
            <span className={completion >= 60 ? "is-unlocked" : ""}>
              {completion >= 60 ? <CheckCircle2 size={14} /> : <LockKeyhole size={14} />}
              Resume: {completion >= 60 ? "Unlocked" : `${60 - completion}% left`}
            </span>
            <span className={completion >= 80 ? "is-unlocked" : ""}>
              {completion >= 80 ? <CheckCircle2 size={14} /> : <LockKeyhole size={14} />}
              Portfolio: {completion >= 80 ? "Unlocked" : `${80 - completion}% left`}
            </span>
            <span className="is-unlocked">
              <BriefcaseBusiness size={14} />
              Jobs Applied: {applications.length}
            </span>
          </div>
        </div>

        <div className="cs-profile-hero-actions">
          {pendingProposals.length === 0 && remainingSteps.length > 0 && (
            <button
              type="button"
              className="cs-secondary-button"
              onClick={handleOpenRemainingManual}
            >
              <ClipboardPenLine size={16} />
              Fill Remaining ({remainingSteps.length})
            </button>
          )}
          <button
            type="button"
            className="cs-primary-button"
            onClick={handleSaveProfileAndContinue}
            disabled={savingProfile}
          >
            <CheckCircle2 size={16} />
            {savingProfile
              ? "Saving..."
              : completion >= 60
                ? "Save & Open Resume"
                : "Save Profile"}
          </button>
        </div>
      </section>

      {/* PAGE MESSAGE */}
      {pageMessage && (
        <div className="cs-profile-page-message" role="status">
          {pageMessage}
        </div>
      )}

      {/* SEGMENTED WORKSPACE TABS */}
      <div className="cs-profile-workspace-tabs" role="tablist" aria-label="Master Profile sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeWorkspaceTab === "all"}
          className={`cs-profile-tab-btn ${activeWorkspaceTab === "all" ? "is-active" : ""}`}
          onClick={() => setActiveWorkspaceTab("all")}
        >
          All Information ({availableSteps.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeWorkspaceTab === "remaining"}
          className={`cs-profile-tab-btn ${activeWorkspaceTab === "remaining" ? "is-active" : ""}`}
          onClick={() => setActiveWorkspaceTab("remaining")}
        >
          Remaining Information ({remainingSteps.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeWorkspaceTab === "input"}
          className={`cs-profile-tab-btn ${activeWorkspaceTab === "input" ? "is-active" : ""}`}
          onClick={() => setActiveWorkspaceTab("input")}
        >
          Add via AI Text / Upload CV / Manual
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeWorkspaceTab === "applications"}
          className={`cs-profile-tab-btn ${activeWorkspaceTab === "applications" ? "is-active" : ""}`}
          onClick={() => setActiveWorkspaceTab("applications")}
        >
          Applied Jobs ({applications.length})
        </button>

        {pendingProposals.length > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={activeWorkspaceTab === "review"}
            className={`cs-profile-tab-btn is-alert ${activeWorkspaceTab === "review" ? "is-active" : ""}`}
            onClick={() => setActiveWorkspaceTab("review")}
          >
            Pending Review ({pendingProposals.length})
          </button>
        )}
      </div>

      {/* TAB 1 & 2: ALL / REMAINING PROFILE INFORMATION ACCORDIONS */}
      {(activeWorkspaceTab === "all" || activeWorkspaceTab === "remaining") && (
        <ProfileAllSectionsView
          key={activeWorkspaceTab}
          profile={profile}
          steps={availableSteps}
          initialFilterMode={activeWorkspaceTab === "remaining" ? "empty" : "all"}
          onEditAll={() => {
            if (pendingProposals.length > 0) {
              setPageMessage("Please review pending AI/document suggestions before editing manually.");
              setActiveWorkspaceTab("review");
              return;
            }
            setProfile(getProfileData());
            setRemainingQueueIds(null);
            setRequestedStepData(null);
            setRequestedStepId("personal-information");
            setWizardOpenKey((k) => k + 1);
            setShowManualForm(true);
          }}
          onEditSection={(stepId) => {
            if (pendingProposals.length > 0) {
              setPageMessage("Please review pending AI/document suggestions before editing manually.");
              setActiveWorkspaceTab("review");
              return;
            }
            setProfile(getProfileData());
            setRemainingQueueIds(null);
            setRequestedStepData(null);
            setRequestedStepId(stepId);
            setWizardOpenKey((k) => k + 1);
            setShowManualForm(true);
          }}
        />
      )}

      {/* TAB 3: AI INPUT / UPLOAD CV / MANUAL */}
      {activeWorkspaceTab === "input" && (
        pendingProposals.length > 0 ? (
          <section className="cs-panel cs-review-locked-notice" role="status">
            <strong>Reviewing Fetched Career Information</strong>
            <p>
              AI Text Assistant, CV Upload, and Manual Entry are paused until you
              approve or reject all {pendingProposals.length} pending{" "}
              {pendingProposals.length === 1 ? "suggestion" : "suggestions"}.
            </p>
            <button
              type="button"
              className="cs-primary-button"
              style={{ marginTop: 12 }}
              onClick={() => setActiveWorkspaceTab("review")}
            >
              Open Pending Review ({pendingProposals.length})
            </button>
          </section>
        ) : (
          <ProfileInputMethods
            variant="dashboard-compact"
            onAnalyzeText={handleAIAnalysis}
            onAnalyzeDocument={handleDocumentAnalysis}
            showManualForm={showManualForm}
            onShowManualFormChange={handleShowManualFormChange}
          />
        )
      )}

      {/* TAB 4: PENDING AI PROPOSAL REVIEW */}
      {activeWorkspaceTab === "review" && pendingProposals.length > 0 && (
        <section className="cs-profile-review-section">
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

          {reviewing && (
            <p className="cs-review-processing">
              Applying approved changes...
            </p>
          )}
        </section>
      )}

      {/* TAB 5: COMPLETED JOB APPLICATIONS COUNT & HISTORY */}
      {activeWorkspaceTab === "applications" && (
        <section className="cs-panel cs-profile-apps-panel">
          <div className="cs-profile-apps-head">
            <div>
              <h3>Submitted Job Applications ({applications.length})</h3>
              <p>Applications are counted here only after your full apply workflow is completed.</p>
            </div>
            <div className="cs-profile-apps-links">
              <Link href="/candidate/jobs" className="cs-secondary-button">
                Find Jobs
              </Link>
              <Link href="/candidate/applications" className="cs-primary-button">
                Open Job Tracker <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>

          {applications.length === 0 ? (
            <div className="cs-profile-apps-empty">
              <p>No completed job applications yet. Open Find Jobs or Saved Jobs and complete an application to track it here.</p>
            </div>
          ) : (
            <div className="cs-profile-apps-list">
              {applications.map((app) => (
                <article key={app.id} className="cs-profile-app-card">
                  <div>
                    <strong>{app.jobTitle}</strong>
                    <p>{app.company} · {app.location || app.workMode || "Remote"}</p>
                    <small>
                      Resume: {app.resume?.title || app.resume?.fileName || "Attached CV"} ·{" "}
                      {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : "Submitted"}
                    </small>
                  </div>
                  <div className="cs-profile-app-right">
                    <span className="cs-profile-app-badge">{app.status || "Applied"}</span>
                    <Link href={`/candidate/applications/${app.id}`} className="cs-secondary-button">
                      View <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* POPUP MODAL CARD FOR PRE-POPULATED MANUAL PROFILE EDITING */}
      {showManualForm && profileLoaded && pendingProposals.length === 0 && typeof document !== "undefined" && createPortal(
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

            <div className="cs-wizard-modal-body">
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
