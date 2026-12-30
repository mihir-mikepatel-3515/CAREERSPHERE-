"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  LayoutGrid,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Palette,
  Plus,
  Printer,
  Redo2,
  RefreshCw,
  Save,
  Send,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  Undo2,
  UserRound,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import {
  RESUME_TEMPLATES,
  RESUME_TEMPLATE_FILTERS,
  resolveEnhancvTemplateId,
} from "@/data/resumeTemplates";
import { RESUME_EXAMPLES } from "@/data/examplesData";
import { getAllJobs, getManagedJobById } from "@/services/jobService";
import { analyzeJobForProfile } from "@/lib/jobResumeTailor";
import {
  COUNTRY_FORMATS,
  RESUME_FORMATS,
  createResumeVersion,
  deleteResumeVersion,
  duplicateResumeVersion,
  getResumeCollection,
  saveResumeCollection,
  updateResumeVersion,
} from "@/services/resumeService";
import { downloadResumeDoc } from "@/lib/resumeExport";
import {
  getSavedJobs,
  hasAppliedToJob,
  saveApplication,
} from "@/lib/storage";
import {
  readCachedJobFromSession,
  sanitizeJobRecord,
} from "@/lib/sanitizeText";
import {
  getProfileData,
  calculateProfileCompletion,
  canAccessResume,
} from "@/lib/profileManager";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import ResumeDocumentView, {
  DEFAULT_SECTION_ORDER,
  FONT_PRESETS,
} from "@/app/components/resume/ResumeDocumentView";
import AIProviderSelector from "@/app/components/ai/AIProviderSelector";
import { generateCareerSphereAI } from "@/lib/aiClient";

const ACCENT_PRESETS = [
  { id: "default", label: "Template Default", value: "" },
  { id: "royal", label: "Royal Blue", value: "#2563eb" },
  { id: "navy", label: "Executive Navy", value: "#1e3a5f" },
  { id: "teal", label: "Studio Teal", value: "#0f766e" },
  { id: "emerald", label: "Emerald", value: "#15803d" },
  { id: "burgundy", label: "Burgundy", value: "#881337" },
  { id: "slate", label: "Slate", value: "#334155" },
  { id: "charcoal", label: "Charcoal", value: "#18181b" },
];

const DENSITY_OPTIONS = [
  { id: "compact", label: "Compact" },
  { id: "standard", label: "Standard" },
  { id: "relaxed", label: "Relaxed" },
];

const SECTION_LABELS = {
  summary: "Professional Summary",
  experience: "Work Experience",
  skills: "Skills",
  education: "Education",
  projects: "Projects",
  certifications: "Certifications",
  languages: "Languages",
  custom: "Custom Section",
};

const EDITABLE_RECORD_GROUPS = [
  {
    key: "workExperience",
    title: "Work experience",
    fields: [
      ["jobTitle", "Role"],
      ["organization", "Company"],
      ["location", "Location"],
      ["startDate", "Start date"],
      ["endDate", "End date"],
      ["description", "Bullets and details", true],
    ],
  },
  {
    key: "education",
    title: "Education",
    fields: [
      ["degree", "Degree"],
      ["fieldOfStudy", "Field of study"],
      ["institution", "Institution"],
      ["location", "Location"],
      ["startDate", "Start date"],
      ["endDate", "End date"],
      ["description", "Details", true],
    ],
  },
  {
    key: "projects",
    title: "Projects",
    fields: [
      ["projectName", "Project"],
      ["role", "Role"],
      ["technologies", "Technologies"],
      ["duration", "Dates"],
      ["url", "URL"],
      ["description", "Bullets and details", true],
    ],
  },
  {
    key: "certifications",
    title: "Certifications",
    fields: [
      ["certificateName", "Certification"],
      ["issuingOrganization", "Issuer"],
      ["issueDate", "Date"],
    ],
  },
  {
    key: "achievements",
    title: "Achievements",
    fields: [
      ["title", "Achievement"],
      ["description", "Details", true],
    ],
  },
  {
    key: "measurableAchievements",
    title: "Measurable achievements",
    fields: [
      ["title", "Achievement"],
      ["description", "Details", true],
    ],
  },
  {
    key: "volunteerExperience",
    title: "Volunteering",
    fields: [
      ["role", "Role"],
      ["organization", "Organization"],
      ["startDate", "Start date"],
      ["endDate", "End date"],
      ["description", "Details", true],
    ],
  },
  {
    key: "publicationsResearch",
    title: "Publications",
    fields: [
      ["title", "Publication"],
      ["journal", "Publisher or venue"],
      ["publicationDate", "Date"],
    ],
  },
  {
    key: "languages",
    title: "Languages",
    fields: [
      ["language", "Language"],
      ["overallProficiency", "Proficiency"],
    ],
  },
  {
    key: "references",
    title: "References",
    fields: [
      ["name", "Name"],
      ["title", "Role"],
      ["company", "Organization"],
      ["email", "Email"],
      ["phone", "Phone"],
    ],
  },
  {
    key: "customResumeSections",
    title: "Additional sections",
    fields: [
      ["sectionTitle", "Heading"],
      ["content", "Content", true],
    ],
  },
];

function getList(value) {
  return Array.isArray(value) ? value : [];
}

function getRecordSkills(profile) {
  const technical = getList(profile?.technicalSkills);
  const soft = getList(profile?.softSkills);

  return [...technical, ...soft]
    .map((item) => {
      if (typeof item === "string") return item;
      return String(
        item?.skillName || item?.name || item?.skill || item?.title || ""
      ).trim();
    })
    .filter(Boolean);
}

function createDefaultCustomization(profile) {
  return {
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    contactLocation: "",
    headline: profile?.professionalHeadline || profile?.personalInfo?.headline || "",
    targetRole: "",
    summary: profile?.professionalSummary || "",
    skills: getRecordSkills(profile).join(", "),
    visibleSections: [...DEFAULT_SECTION_ORDER],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenRecordIds: [],
    customSectionTitle: "",
    customSectionBody: "",
    accentColor: "",
    fontStyle: "sans",
    density: "standard",
    paperSize: "a4",
    contactSeparator: "dot",
    showFooter: false,
  };
}

function getOrderForFormat(formatId) {
  if (formatId === "functional") {
    return ["summary", "skills", "experience", "projects", "education", "certifications", "languages", "custom"];
  }
  if (formatId === "academic") {
    return ["summary", "education", "projects", "certifications", "experience", "skills", "languages", "custom"];
  }
  return [...DEFAULT_SECTION_ORDER];
}

function ResumeStudioContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tailoredJobId = searchParams.get("jobId");
  const requestedTemplateId = searchParams.get("template");
  const requestedExampleSlug = searchParams.get("example");
  const requestedMode = searchParams.get("mode");
  const handoffToken = searchParams.get("handoff");
  const isApplyFlow = searchParams.get("apply") === "1";

  const [fetchedTailoredJob, setFetchedTailoredJob] = useState(null);
  const [availableJobs, setAvailableJobs] = useState([]);

  const tailoredJob = useMemo(() => {
    if (!tailoredJobId) return null;
    const direct = availableJobs.find((job) => String(job.id) === String(tailoredJobId));
    if (direct) return sanitizeJobRecord(direct);
    if (typeof window !== "undefined") {
      const cached = readCachedJobFromSession(tailoredJobId);
      if (cached) return cached;
      const fromSaved = getSavedJobs().find((j) => String(j.id) === String(tailoredJobId));
      if (fromSaved) return sanitizeJobRecord(fromSaved);
    }
    return fetchedTailoredJob;
  }, [tailoredJobId, fetchedTailoredJob, availableJobs]);

  useEffect(() => {
    if (!tailoredJobId || tailoredJob) return undefined;
    let cancelled = false;
    getManagedJobById(tailoredJobId)
      .then((job) => {
        if (!cancelled && job) setFetchedTailoredJob(sanitizeJobRecord(job));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tailoredJobId, tailoredJob]);

  const { currentUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [activeResumeId, setActiveResumeId] = useState(null);

  const [selectedTemplate, setSelectedTemplate] = useState("enhancv-double-contour");
  const [resumeFormat, setResumeFormat] = useState("reverse-chronological");
  const [countryFormat, setCountryFormat] = useState("india");
  const [activeFilter, setActiveFilter] = useState("All");
  const [templateQuery, setTemplateQuery] = useState("");
  const [previewTemplate, setPreviewTemplate] = useState(null);

  const [studioStep, setStudioStep] = useState("templates");
  const [editorTab, setEditorTab] = useState("content");
  const [previewZoom, setPreviewZoom] = useState("fit");
  const [showRecordFilter, setShowRecordFilter] = useState(false);

  const [jobTarget, setJobTarget] = useState({
    jobId: "",
    title: "",
    company: "",
    description: "",
    skillsList: [],
  });
  const [tailorAsNewVersion, setTailorAsNewVersion] = useState(true);

  const [resumeTitle, setResumeTitle] = useState("My Professional Resume");
  const [customization, setCustomization] = useState(() => createDefaultCustomization(null));
  const [syncedProfileAt, setSyncedProfileAt] = useState(null);
  const [livePreviewFullscreen, setLivePreviewFullscreen] = useState(false);
  const [previewModalFullscreen, setPreviewModalFullscreen] = useState(false);
  const [jobApplied, setJobApplied] = useState(false);

  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const skipHistoryRef = useRef(false);

  const [hydrated, setHydrated] = useState(false);
  const [savedLabel, setSavedLabel] = useState("Saved automatically");
  const [message, setMessage] = useState("");
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);
  const [aiSummarySuggestion, setAiSummarySuggestion] = useState("");
  const [aiSummaryError, setAiSummaryError] = useState("");
  const [aiSummaryProviderInfo, setAiSummaryProviderInfo] = useState("");
  const [aiSelection, setAISelection] = useState({ provider: "", model: "" });
  const [aiTailorLoading, setAiTailorLoading] = useState(false);
  const [aiTailorError, setAiTailorError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getAllJobs()
      .then((rows) => { if (!cancelled) setAvailableJobs(rows); })
      .catch(() => { if (!cancelled) setAvailableJobs([]); });
    return () => { cancelled = true; };
  }, []);

  const completion = profile ? calculateProfileCompletion(profile) : 0;
  const hasAccess = profile ? canAccessResume(profile) : false;

  function loadResumeIntoEditor(resumeObj, loadedProfile) {
    const defaults = createDefaultCustomization(loadedProfile);
    skipHistoryRef.current = true;
    setActiveResumeId(resumeObj.id);
    setResumeTitle(resumeObj.title || "My Professional Resume");
    setProfile(resumeObj.profileContent || loadedProfile);
    setSelectedTemplate(resolveEnhancvTemplateId(resumeObj.selectedTemplate));
    setResumeFormat(resumeObj.resumeFormat || "reverse-chronological");
    setCountryFormat(resumeObj.countryFormat || "india");
    setSyncedProfileAt(resumeObj.syncedProfileAt || null);
    setJobTarget({
      jobId: resumeObj.jobTarget?.jobId || "",
      title: resumeObj.jobTarget?.title || resumeObj.customization?.targetRole || "",
      company: resumeObj.jobTarget?.company || "",
      description: resumeObj.jobTarget?.description || "",
      skillsList: Array.isArray(resumeObj.jobTarget?.skillsList)
        ? resumeObj.jobTarget.skillsList
        : [],
    });
    setCustomization({
      ...defaults,
      ...(resumeObj.customization || {}),
      visibleSections:
        Array.isArray(resumeObj.customization?.visibleSections)
          ? resumeObj.customization.visibleSections
          : defaults.visibleSections,
      sectionOrder:
        Array.isArray(resumeObj.customization?.sectionOrder)
          ? resumeObj.customization.sectionOrder
          : defaults.sectionOrder,
    });
    setUndoStack([]);
    setRedoStack([]);
  }

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      const loadedProfile = getProfileData();
      setProfile(loadedProfile);
      const defaults = createDefaultCustomization(loadedProfile);
      let collection = getResumeCollection();

      if (handoffToken) {
        const storageKey = `careersphere-resume-handoff:${handoffToken}`;
        const rawHandoff = window.sessionStorage.getItem(storageKey);
        window.sessionStorage.removeItem(storageKey);
        if (rawHandoff) {
          const handoff = JSON.parse(rawHandoff);
          if (handoff?.id && collection.resumes.some((item) => item.id === handoff.id)) {
            collection = updateResumeVersion(handoff.id, handoff);
            setStudioStep("editor");
            setEditorTab("content");
          }
        }
      }

      if (!collection.resumes?.some(item => item.resumeFormat !== "academic-cv")) {
        const created = createResumeVersion({
          title: "My Professional Resume",
          selectedTemplate: "enhancv-double-contour",
          customization: defaults,
          syncedProfileAt: loadedProfile?.updatedAt || null,
        });
        collection = created.collection;
      }

      if (tailoredJob) {
        const existingTailored = (collection.resumes || []).find(
          (item) => item?.resumeFormat !== "academic-cv" && item?.jobTarget?.jobId === tailoredJob.id
        );
        if (existingTailored) {
          collection = { ...collection, activeResumeId: existingTailored.id };
          saveResumeCollection(collection);
          setStudioStep("editor");
          setEditorTab("job");
          setMessage(`Opened your saved resume tailored for ${tailoredJob.title} at ${tailoredJob.company}.`);
        } else {
          const jobDesc = [
            tailoredJob.description,
            ...(Array.isArray(tailoredJob.responsibilities) ? tailoredJob.responsibilities : []),
            ...(Array.isArray(tailoredJob.requirements) ? tailoredJob.requirements : []),
          ]
            .filter(Boolean)
            .join(" ");
          const jobInput = {
            jobId: tailoredJob.id,
            title: tailoredJob.title || "",
            company: tailoredJob.company || "",
            description: jobDesc,
            skillsList: Array.isArray(tailoredJob.skills) ? tailoredJob.skills : [],
          };
          const analysis = analyzeJobForProfile(jobInput, loadedProfile);
          const created = createResumeVersion({
            title: `${tailoredJob.title} – ${tailoredJob.company}`,
            selectedTemplate: analysis.recommendedTemplateId || "enhancv-classic-slate",
            resumeFormat: "targeted",
            jobTarget: jobInput,
            profileContent: loadedProfile,
            customization: {
              ...defaults,
              targetRole: tailoredJob.title,
              summary: analysis.suggestedSummary || defaults.summary,
              skills:
                analysis.prioritizedSkills.length > 0
                  ? analysis.prioritizedSkills.join(", ")
                  : defaults.skills,
            },
            syncedProfileAt: loadedProfile?.updatedAt || null,
          });
          collection = created.collection;
          setStudioStep("editor");
          setEditorTab("job");
          setMessage(`Tailored resume ready for ${tailoredJob.title} at ${tailoredJob.company} (${analysis.matchScore}% profile keyword match).`);
        }
      } else if (requestedExampleSlug) {
        const example = RESUME_EXAMPLES.find((item) => item.slug === requestedExampleSlug);
        if (example) {
          const existingEx = (collection.resumes || []).find(
            (item) => item.exampleSlug === example.slug
          );
          if (existingEx) {
            collection = { ...collection, activeResumeId: existingEx.id };
            saveResumeCollection(collection);
            setStudioStep("editor");
          } else {
            const created = createResumeVersion({
              title: `${example.title} Resume`,
              selectedTemplate: resolveEnhancvTemplateId(example.templateId),
              exampleSlug: example.slug,
              customization: {
                ...defaults,
                headline: example.headline,
                summary: example.summary,
                skills: example.skills.join(", "),
              },
              syncedProfileAt: loadedProfile?.updatedAt || null,
            });
            collection = created.collection;
            setStudioStep("editor");
            setMessage(`Started a new version from the "${example.title}" example.`);
          }
        }
      } else if (
        requestedMode === "existing" &&
        (collection.resumes || []).length > 0
      ) {
        setStudioStep("editor");
        setMessage("Your saved resume is ready to continue editing.");
      } else if (
        requestedTemplateId
      ) {
        const targetId = collection.activeResumeId || collection.resumes[0]?.id;
        if (targetId) {
          collection = updateResumeVersion(targetId, {
            selectedTemplate: resolveEnhancvTemplateId(requestedTemplateId),
          });
          setStudioStep("editor");
        }
      }

      setResumes(collection.resumes);
      const active =
        collection.resumes.find((item) => item.id === collection.activeResumeId) ||
        collection.resumes[0];

      if (active) {
        loadResumeIntoEditor(active, loadedProfile);
      }

      setHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [tailoredJob, requestedTemplateId, requestedExampleSlug, requestedMode, handoffToken]);

  useEffect(() => {
    if (tailoredJob?.id) {
      queueMicrotask(() => setJobApplied(hasAppliedToJob(tailoredJob.id)));
    }
  }, [tailoredJob]);

  useEffect(() => {
    if (!previewTemplate && !livePreviewFullscreen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event) {
      if (event.key === "Escape") {
        if (previewModalFullscreen) {
          setPreviewModalFullscreen(false);
        } else if (previewTemplate) {
          setPreviewTemplate(null);
        } else if (livePreviewFullscreen) {
          setLivePreviewFullscreen(false);
        }
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [previewTemplate, previewModalFullscreen, livePreviewFullscreen]);

  useEffect(() => {
    if (!hydrated || !activeResumeId) return;

    const updated = updateResumeVersion(activeResumeId, {
      title: resumeTitle,
      selectedTemplate,
      resumeFormat,
      countryFormat,
      jobTarget,
      profileContent: profile,
      customization,
      syncedProfileAt: syncedProfileAt || profile?.updatedAt || null,
    });
    queueMicrotask(() => setResumes(updated.resumes));
  }, [
    hydrated,
    activeResumeId,
    resumeTitle,
    selectedTemplate,
    resumeFormat,
    countryFormat,
    jobTarget,
    profile,
    customization,
    syncedProfileAt,
    profile?.updatedAt,
  ]);

  function pushSnapshot(nextCustomization) {
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      return;
    }
    setUndoStack((prev) => [...prev.slice(-19), customization]);
    setRedoStack([]);
    setCustomization(nextCustomization);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, customization]);
    setCustomization(previous);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, customization]);
    setCustomization(next);
  }

  function updateCustomization(field, value) {
    pushSnapshot({
      ...customization,
      [field]: value,
    });
  }

  function updateProfileRecord(collectionKey, recordIndex, field, value) {
    setProfile((current) => {
      if (!current) return current;
      const records = getList(current[collectionKey]);
      return {
        ...current,
        [collectionKey]: records.map((record, index) =>
          index === recordIndex
            ? typeof record === "string"
              ? { language: record, [field]: value }
              : { ...record, [field]: value }
            : record
        ),
      };
    });
  }

  function addProfileRecord(collectionKey) {
    setProfile((current) => {
      if (!current) return current;
      return {
        ...current,
        [collectionKey]: [...getList(current[collectionKey]), { id: `${collectionKey}-${Date.now()}` }],
      };
    });
  }

  function getEditableRecordText(record, field) {
    if (field !== "description") {
      const aliases = {
        jobTitle: ["jobTitle", "position", "title"],
        degree: ["degree", "qualification", "course", "title"],
        institution: ["institution", "school", "university"],
        company: ["organization", "company", "companyName", "employer"],
        organization: ["organization", "company", "companyName", "employer"],
        projectName: ["projectName", "name", "title"],
        certificateName: ["certificateName", "name", "certificationName", "title"],
        issuingOrganization: ["issuingOrganization", "issuer", "organization"],
        startDate: ["startDate", "fromDate", "startYear", "from"],
        endDate: ["endDate", "toDate", "endYear", "to"],
        language: ["language", "name"],
        journal: ["journal", "publisher", "venue"],
        publicationDate: ["publicationDate", "year"],
        role: ["role", "jobTitle", "position", "title"],
        organization: ["organization", "company", "cause"],
        overallProficiency: ["overallProficiency", "proficiency", "level"],
      };
      if (typeof record === "string" && field === "language") return record;
      const value = (aliases[field] || [field])
        .map((key) => record?.[key])
        .find((item) => typeof item === "string" || typeof item === "number");
      return typeof value === "string" || typeof value === "number" ? String(value) : "";
    }

    const description =
      record?.description ||
      record?.summary ||
      record?.details ||
      record?.projectDescription;
    if (description) {
      return Array.isArray(description)
        ? description
            .map((item) =>
              typeof item === "string"
                ? item
                : item?.description || item?.responsibility || item?.achievement || item?.title || ""
            )
            .filter(Boolean)
            .join("\n")
        : String(description);
    }
    const bulletFields = [record?.responsibilities, record?.achievements];
    return bulletFields
      .flatMap((items) => Array.isArray(items) ? items : items ? [items] : [])
      .map((item) => typeof item === "string" ? item : item?.description || item?.title || "")
      .filter(Boolean)
      .join("\n");
  }

  function handleEditAndChangeLayout() {
    if (!activeResumeId) return;
    const token = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const handoff = {
      id: activeResumeId,
      title: resumeTitle,
      selectedTemplate,
      resumeFormat,
      countryFormat,
      jobTarget,
      profileContent: profile,
      customization,
      syncedProfileAt,
    };
    window.sessionStorage.setItem(`careersphere-resume-handoff:${token}`, JSON.stringify(handoff));
    router.push(`/candidate/resume?handoff=${encodeURIComponent(token)}`);
  }

  async function handleAiTailorForJob() {
    if (!jobTarget.title?.trim() && !jobTarget.description?.trim()) {
      setAiTailorError("Enter a target job title or description before running AI tailoring.");
      return;
    }
    setAiTailorLoading(true);
    setAiTailorError("");
    try {
      const workItems = getList(profile?.workExperience).slice(0, 6);
      const response = await generateCareerSphereAI({
        provider: aiSelection.provider || "gemini",
        model: aiSelection.model,
        task: "resume-job-tailor",
        systemPrompt:
          "You are CareerSphere's factual resume tailoring assistant. Return strictly valid JSON with keys: summary (string), skills (string[]), and experienceBullets (array of { index: number, bullets: string[] }). Rewrite wording to align with the job description using ONLY verified facts from the candidate's Master Profile. Never invent employers, degrees, dates, or metrics.",
        messages: [
          {
            role: "user",
            content: JSON.stringify({
              job: {
                title: jobTarget.title,
                company: jobTarget.company,
                description: String(jobTarget.description || "").slice(0, 2200),
                requiredSkills: jobTarget.skillsList || [],
              },
              candidate: {
                summary: customization.summary,
                skills: String(customization.skills || "").split(",").map((s) => s.trim()).filter(Boolean),
                workExperience: workItems.map((item, idx) => ({
                  index: idx,
                  role: item?.jobTitle || item?.role || "",
                  company: item?.company || item?.organization || "",
                  details: [item?.description, item?.responsibilities, item?.achievements].flat().filter(Boolean).join(" ").slice(0, 600),
                })),
              },
            }),
          },
        ],
      });
      const parsed = JSON.parse(
        String(response?.text || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim()
      );
      const nextCustomization = {
        ...customization,
        summary: typeof parsed?.summary === "string" && parsed.summary.trim() ? parsed.summary.trim() : customization.summary,
        skills: Array.isArray(parsed?.skills) && parsed.skills.length > 0
          ? parsed.skills.map((s) => String(s).trim()).filter(Boolean).join(", ")
          : customization.skills,
      };
      let nextProfile = profile;
      if (Array.isArray(parsed?.experienceBullets) && workItems.length > 0 && profile) {
        const updatedWork = [...getList(profile.workExperience)];
        for (const item of parsed.experienceBullets) {
          const idx = Number(item?.index);
          if (Number.isInteger(idx) && idx >= 0 && idx < updatedWork.length && Array.isArray(item?.bullets) && item.bullets.length > 0) {
            const bulletLines = item.bullets.map((b) => String(b).trim()).filter(Boolean).join("\n");
            updatedWork[idx] = { ...updatedWork[idx], description: bulletLines };
          }
        }
        nextProfile = { ...profile, workExperience: updatedWork };
        setProfile(nextProfile);
      }
      pushSnapshot(nextCustomization);
      if (activeResumeId) {
        updateResumeVersion(activeResumeId, {
          title: resumeTitle,
          selectedTemplate,
          resumeFormat,
          countryFormat,
          jobTarget,
          profileContent: nextProfile,
          customization: nextCustomization,
        });
      }
      setMessage("AI tailored your summary, skills, and experience bullets for this job and saved this resume version.");
    } catch (error) {
      setAiTailorError(error.message || "Unable to tailor resume with AI right now.");
    } finally {
      setAiTailorLoading(false);
    }
  }

  async function handleAiSummarySuggestion() {
    setAiSummaryLoading(true);
    setAiSummaryError("");
    setAiSummarySuggestion("");
    setAiSummaryProviderInfo("");
    try {
      const experiences = getList(profile?.workExperience).slice(0, 8).map((item) => ({
        title: item?.jobTitle || "",
        company: item?.company || "",
        details: [item?.description, item?.responsibilities, item?.achievements]
          .flatMap((value) => Array.isArray(value) ? value : [value])
          .filter((value) => typeof value === "string" && value.trim())
          .join(" ")
          .slice(0, 700),
      }));
      const response = await fetch("/api/resume/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: customization.summary,
          headline: customization.headline,
          targetRole: customization.targetRole || jobTarget.title,
          provider: aiSelection.provider,
          model: aiSelection.model,
          skills: String(customization.skills || "").split(",").map((skill) => skill.trim()).filter(Boolean).slice(0, 40),
          experience: experiences,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "AI suggestions are unavailable right now.");
      setAiSummarySuggestion(result.suggestion || "");
      setAiSummaryProviderInfo(
        `${result.fallbackUsed ? "Fallback provider" : "Provider"}: ${result.provider} · ${result.model}`
      );
    } catch (error) {
      setAiSummaryError(error.message || "AI suggestions are unavailable right now.");
    } finally {
      setAiSummaryLoading(false);
    }
  }

  function handleSwitchVersion(resumeId) {
    const target = resumes.find((item) => item.id === resumeId);
    if (!target) return;
    updateResumeVersion(resumeId, {});
    loadResumeIntoEditor(target, profile);
    setMessage(`Switched to "${target.title}".`);
  }

  function handleCreateVersion() {
    const { resume, collection } = createResumeVersion({
      title: `Resume Version ${resumes.length + 1}`,
      selectedTemplate,
      resumeFormat,
      countryFormat,
      customization: createDefaultCustomization(profile),
      profileContent: profile,
      syncedProfileAt: profile?.updatedAt || null,
    });
    setResumes(collection.resumes);
    loadResumeIntoEditor(resume, profile);
    setStudioStep("editor");
    setMessage("Created a new independent resume version from your Master Profile.");
  }

  function handleDuplicateVersion() {
    if (!activeResumeId) return;
    const res = duplicateResumeVersion(activeResumeId);
    if (!res) return;
    setResumes(res.collection.resumes);
    loadResumeIntoEditor(res.resume, profile);
    setMessage(`Duplicated as "${res.resume.title}".`);
  }

  function handleDeleteVersion() {
    if (!activeResumeId || resumes.length <= 1) {
      setMessage("Keep at least one resume version in your studio.");
      return;
    }
    if (!window.confirm(`Delete "${resumeTitle}"? Your Master Profile will not be affected.`)) {
      return;
    }
    const nextCol = deleteResumeVersion(activeResumeId);
    setResumes(nextCol.resumes);
    const nextActive =
      nextCol.resumes.find((item) => item.id === nextCol.activeResumeId) ||
      nextCol.resumes[0];
    if (nextActive) {
      loadResumeIntoEditor(nextActive, profile);
    }
    setMessage("Resume version deleted.");
  }

  function toggleSection(sectionKey) {
    const currentList = Array.isArray(customization.visibleSections)
      ? customization.visibleSections
      : DEFAULT_SECTION_ORDER;

    const nextList = currentList.includes(sectionKey)
      ? currentList.filter((item) => item !== sectionKey)
      : [...currentList, sectionKey];

    updateCustomization("visibleSections", nextList);
  }

  function moveSection(sectionKey, direction) {
    const order = [...(customization.sectionOrder || DEFAULT_SECTION_ORDER)];
    const index = order.indexOf(sectionKey);
    if (index < 0) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= order.length) return;
    [order[index], order[targetIndex]] = [order[targetIndex], order[index]];
    updateCustomization("sectionOrder", order);
  }

  function toggleRecordVisibility(recordId) {
    if (!recordId) return;
    const current = getList(customization.hiddenRecordIds);
    const next = current.includes(recordId)
      ? current.filter((id) => id !== recordId)
      : [...current, recordId];
    updateCustomization("hiddenRecordIds", next);
  }

  function handleSelectTemplate(templateId, openEditor = true) {
    setSelectedTemplate(templateId);
    setPreviewTemplate(null);
    const chosen = RESUME_TEMPLATES.find((item) => item.id === templateId);
    setMessage(`${chosen?.name || "Resume"} template selected.`);
    if (openEditor) {
      setStudioStep("editor");
    }
  }

  function handleFormatChange(nextFormat) {
    setResumeFormat(nextFormat);
    updateCustomization("sectionOrder", getOrderForFormat(nextFormat));
  }

  function handleCountryChange(nextCountry) {
    setCountryFormat(nextCountry);
    const spec = COUNTRY_FORMATS.find((item) => item.id === nextCountry);
    if (spec?.defaultPaper) {
      updateCustomization("paperSize", spec.defaultPaper);
    }
  }

  function handleSyncLatestProfile() {
    const freshProfile = getProfileData();
    setProfile(freshProfile);
    pushSnapshot({
      ...customization,
      headline: freshProfile?.professionalHeadline || freshProfile?.personalInfo?.headline || "",
      summary: freshProfile?.professionalSummary || "",
      skills: getRecordSkills(freshProfile).join(", "),
    });
    setSyncedProfileAt(freshProfile?.updatedAt || new Date().toISOString());
    setMessage("Synced latest headline, summary, and skills from your Master Profile.");
  }

  function handleResetCustomization() {
    if (!profile) return;
    pushSnapshot(createDefaultCustomization(profile));
    setSyncedProfileAt(profile?.updatedAt || new Date().toISOString());
    setMessage("Resume content reset to your approved Master Profile.");
  }

  function handleSubmitTailoredApplication() {
    if (!tailoredJob?.id) return;
    handleSaveVersion();
    const personal = profile?.personalInfo || {};
    const res = saveApplication({
      jobId: tailoredJob.id,
      jobTitle: tailoredJob.title,
      company: tailoredJob.company,
      location: tailoredJob.location,
      employmentType: tailoredJob.employmentType,
      workMode: tailoredJob.workMode,
      salary: tailoredJob.salary,
      applicant: {
        fullName: customization.contactName || personal.fullName || "Candidate",
        email: customization.contactEmail || personal.email || "",
        phone: customization.contactPhone || personal.mobile || "",
      },
      resume: {
        mode: "tailored",
        resumeId: activeResumeId,
        title: resumeTitle || `${tailoredJob.title} Resume`,
        template: selectedTemplate,
      },
      coverLetter: "",
    });
    if (res.success || res.application) {
      setJobApplied(true);
      setMessage(`Application submitted for ${tailoredJob.title} with "${resumeTitle}". Applied jobs count updated!`);
    } else {
      setMessage(res.message || "Unable to complete application.");
    }
  }

  function handleSaveVersion() {
    if (!activeResumeId) return;
    const updated = updateResumeVersion(activeResumeId, {
      title: resumeTitle,
      selectedTemplate,
      resumeFormat,
      countryFormat,
      jobTarget,
      profileContent: profile,
      customization,
      syncedProfileAt: syncedProfileAt || profile?.updatedAt || null,
    });
    setResumes(updated.resumes);
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setSavedLabel(`Saved at ${timeStr}`);
    setMessage(`Resume "${resumeTitle || "Untitled Resume"}" saved.`);
  }

  function handlePrint() {
    window.setTimeout(() => window.print(), 60);
  }

  const profileHasNewerUpdates = Boolean(
    profile?.updatedAt && syncedProfileAt && profile.updatedAt !== syncedProfileAt
  );

  const filteredTemplates = useMemo(() => {
    const query = templateQuery.trim().toLowerCase();
    return RESUME_TEMPLATES.filter((template) => {
      const matchesFilter =
        activeFilter === "All" ||
        (activeFilter === "ATS"
          ? template.atsFriendly || template.category === "ATS"
          : template.category === activeFilter);

      if (!matchesFilter) return false;
      if (!query) return true;

      return (
        template.name.toLowerCase().includes(query) ||
        template.category.toLowerCase().includes(query) ||
        template.description.toLowerCase().includes(query)
      );
    });
  }, [activeFilter, templateQuery]);

  const selected = RESUME_TEMPLATES.find((template) => template.id === selectedTemplate);
  const skillPills = useMemo(
    () =>
      String(customization.skills || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    [customization.skills]
  );

  const printTemplateId = previewTemplate || selectedTemplate;
  const activeCountry = COUNTRY_FORMATS.find((item) => item.id === countryFormat);

  const jobAnalysis = useMemo(
    () => analyzeJobForProfile(jobTarget, profile || {}),
    [jobTarget, profile]
  );

  const liveJobStats = useMemo(() => {
    const kws = jobAnalysis.jobKeywords || [];
    if (kws.length === 0) return { score: 0, matched: [], missing: [] };
    const editorCorpus = `${customization.targetRole || ""} ${customization.headline || ""} ${customization.summary || ""} ${customization.skills || ""}`.toLowerCase();
    const matched = [];
    const missing = [];
    for (const kw of kws) {
      if (editorCorpus.includes(kw.toLowerCase()) || jobAnalysis.matchedKeywords.includes(kw)) {
        matched.push(kw);
      } else {
        missing.push(kw);
      }
    }
    return {
      score: Math.round((matched.length / kws.length) * 100),
      matched,
      missing,
    };
  }, [jobAnalysis, customization.targetRole, customization.headline, customization.summary, customization.skills]);

  function handleSelectBuiltInJob(jobId) {
    if (!jobId) {
      setJobTarget({ jobId: "", title: "", company: "", description: "", skillsList: [] });
      return;
    }
    const found = availableJobs.find((job) => String(job.id) === String(jobId));
    if (!found) return;
    const combinedDesc = [
      found.description,
      ...(Array.isArray(found.responsibilities) ? found.responsibilities : []),
      ...(Array.isArray(found.requirements) ? found.requirements : []),
    ]
      .filter(Boolean)
      .join("\n");

    setJobTarget({
      jobId: found.id,
      title: found.title || "",
      company: found.company || "",
      description: combinedDesc,
      skillsList: Array.isArray(found.skills) ? found.skills : [],
    });
  }

  function handleBuildForJob(event) {
    if (event) event.preventDefault();
    if (!jobTarget.title.trim() && !jobTarget.description.trim()) {
      setMessage("Enter a target job title or paste a job description first.");
      return;
    }

    const analysis = analyzeJobForProfile(jobTarget, profile || {});
    const targetTitle = jobTarget.title.trim() || "Target Role";
    const versionName = jobTarget.company.trim()
      ? `${targetTitle} – ${jobTarget.company.trim()}`
      : `${targetTitle} Resume`;

    const defaults = createDefaultCustomization(profile);
    const tailoredCustomization = {
      ...defaults,
      targetRole: targetTitle,
      summary: analysis.suggestedSummary || defaults.summary,
      skills:
        analysis.prioritizedSkills.length > 0
          ? analysis.prioritizedSkills.join(", ")
          : defaults.skills,
    };

    if (tailorAsNewVersion) {
      const { resume, collection } = createResumeVersion({
        title: versionName,
        selectedTemplate: analysis.recommendedTemplateId || selectedTemplate,
        resumeFormat: "targeted",
        countryFormat,
        jobTarget,
        profileContent: profile,
        customization: tailoredCustomization,
        syncedProfileAt: profile?.updatedAt || null,
      });
      setResumes(collection.resumes);
      loadResumeIntoEditor(resume, profile);
      setMessage(`Created "${versionName}" tailored for ${targetTitle} (${analysis.matchScore}% keyword match).`);
    } else {
      setResumeTitle(versionName);
      setSelectedTemplate(analysis.recommendedTemplateId || selectedTemplate);
      setResumeFormat("targeted");
      pushSnapshot(tailoredCustomization);
      setMessage(`Tailored current resume for ${targetTitle} (${analysis.matchScore}% keyword match).`);
    }

    setStudioStep("editor");
    setEditorTab("job");
  }

  const hasTargetJob = Boolean(tailoredJob || jobTarget.title);

  function getSectionRecordCount(key) {
    if (!profile) return 0;
    if (key === "summary") return customization.summary ? 1 : 0;
    if (key === "experience") return getList(profile.workExperience).length;
    if (key === "education") return getList(profile.education).length;
    if (key === "skills") return skillPills.length;
    if (key === "projects") return getList(profile.projects).length;
    if (key === "certifications") return getList(profile.certifications).length;
    if (key === "languages") return getList(profile.languages).length;
    if (key === "custom") return customization.customSectionBody ? 1 : getList(profile.customResumeSections).length;
    return 0;
  }

  if (!hydrated || !profile) {
    return (
      <main className="resume-builder-page">
        <div className="resume-builder-container">
          <p>Loading your approved career profile...</p>
        </div>
      </main>
    );
  }

  if (!hasAccess) {
    return (
      <main className="resume-builder-page">
        <div className="resume-builder-container">
          <section className="resume-start-panel">
            <div className="resume-start-copy">
              <span className="resume-eyebrow">CAREERSPHERE · RESUME STUDIO</span>
              <h1>Complete your profile to unlock Resume Builder</h1>
              <p>
                Your approved Master Profile must reach 20% completion before you
                can create a resume.
              </p>
              <p>
                Current completion: <strong>{completion}%</strong>
              </p>
              <Link href="/candidate/profile" className="resume-primary-button">
                Complete My Profile
              </Link>
            </div>
            <div className="resume-start-icon">
              <LockKeyhole size={40} />
            </div>
          </section>
        </div>
      </main>
    );
  }

  const orderedSectionKeys = Array.isArray(customization.sectionOrder)
    ? customization.sectionOrder
    : DEFAULT_SECTION_ORDER;

  return (
    <main className="resume-builder-page">
      <div className="resume-builder-container">
        <header className="resume-studio-topbar">
          <div>
            <span className="resume-eyebrow">CAREERSPHERE · RESUME STUDIO</span>
            <h1>{resumeTitle || "My Professional Resume"}</h1>
            <p>
              All Enhancv-style layouts · Multi-version · {activeCountry?.label} ({customization.paperSize === "letter" ? "Letter" : "A4"}) · Master Profile {completion}% synced
            </p>
          </div>

          <div className="resume-studio-top-actions">
            <div className="resume-draft-status">
              <span className="resume-status-dot" />
              {savedLabel}
            </div>

            <button type="button" className="resume-secondary-button" onClick={handleSaveVersion}>
              <Save size={15} />
              Save Version
            </button>

            <Link href="/candidate/cv" className="resume-view-button">
              Academic CV
            </Link>

            <Link href="/candidate/ats" className="resume-view-button">
              ATS Check
            </Link>

            <Link href="/candidate/profile" className="resume-view-button">
              <UserRound size={15} />
              Master Profile
            </Link>

            <button type="button" className="resume-primary-button" onClick={handlePrint}>
              <Download size={15} />
              Download PDF
            </button>
          </div>
        </header>

        {hasTargetJob && (
          <div className="resume-tailored-banner">
            <span>
              <strong>Job-tailored CV</strong>
              {jobTarget.title ? ` · Tailored for ${jobTarget.title}${jobTarget.company ? ` at ${jobTarget.company}` : ""}` : ""}
              {" "}Your Master Profile remains unchanged.
            </span>
            <Link href="/candidate/profile">Return to Master Profile</Link>
          </div>
        )}

        {/* Multi-version management bar */}
        <section className="resume-version-bar" aria-label="Resume versions">
          <div className="resume-version-select-wrap">
            <label htmlFor="active-resume-version">Active version ({resumes.length})</label>
            <select
              id="active-resume-version"
              value={activeResumeId || ""}
              onChange={(event) => handleSwitchVersion(event.target.value)}
            >
              {resumes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title || "Untitled Resume"}
                </option>
              ))}
            </select>
          </div>

          <div className="resume-version-actions">
            <button type="button" className="resume-view-button" onClick={handleCreateVersion}>
              <Plus size={14} /> New Resume
            </button>
            <button type="button" className="resume-view-button" onClick={handleDuplicateVersion}>
              <Copy size={14} /> Duplicate
            </button>
            <button
              type="button"
              className="resume-view-button"
              onClick={handleDeleteVersion}
              disabled={resumes.length <= 1}
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </section>

        <nav className="resume-studio-steps" aria-label="Resume Builder steps">
          <button
            type="button"
            className={`resume-studio-step ${studioStep === "templates" ? "is-active" : ""}`}
            onClick={() => setStudioStep("templates")}
          >
            <LayoutGrid size={16} />
            <span>1. Templates</span>
            <small>All</small>
          </button>

          <button
            type="button"
            className={`resume-studio-step ${studioStep === "editor" ? "is-active" : ""}`}
            onClick={() => setStudioStep("editor")}
          >
            <SlidersHorizontal size={16} />
            <span>2. Live Editor</span>
            <small>{selected?.name}</small>
          </button>

          <button
            type="button"
            className={`resume-studio-step ${studioStep === "preview" ? "is-active" : ""}`}
            onClick={() => setStudioStep("preview")}
          >
            <Eye size={16} />
            <span>3. Preview &amp; Export</span>
            <small>{customization.paperSize === "letter" ? "Letter" : "A4"}</small>
          </button>
        </nav>

        {profileHasNewerUpdates && (
          <div className="resume-sync-banner" role="status">
            <span>Your Master Profile was updated after this resume version was synced.</span>
            <button type="button" className="resume-view-button" onClick={handleSyncLatestProfile}>
              <RefreshCw size={14} />
              Sync Master Profile updates
            </button>
          </div>
        )}

        {tailoredJob && (
          <div className="resume-tailor-banner" role="status">
            <div>
              <strong>Tailoring CV for {tailoredJob.title}</strong>
              <span>
                {" "}
                · {tailoredJob.company}
                {tailoredJob.skills?.length ? ` (${tailoredJob.skills.slice(0, 5).join(", ")})` : ""}
              </span>
              {Array.isArray(tailoredJob.requirements) && tailoredJob.requirements.length > 0 && (
                <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
                  Requirements: {tailoredJob.requirements.slice(0, 2).join(" · ")}
                </p>
              )}
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              {isApplyFlow || !jobApplied ? (
                jobApplied ? (
                  <button
                    type="button"
                    className="resume-primary-button"
                    onClick={() => router.push("/candidate/applications")}
                  >
                    <CheckCircle2 size={14} /> Application Submitted · View Tracker
                  </button>
                ) : (
                  <button
                    type="button"
                    className="resume-primary-button"
                    onClick={handleSubmitTailoredApplication}
                  >
                    <Send size={14} /> Finish &amp; Submit Application
                  </button>
                )
              ) : null}
              <Link href={`/candidate/jobs/${tailoredJob.id}`} className="resume-view-button">
                Back to job
              </Link>
            </div>
          </div>
        )}

        {message && (
          <p className="resume-page-message" role="status">
            {message}
          </p>
        )}

        {studioStep === "job" && (
          <section className="cs-job-tailor-stage">
            <div className="cs-job-tailor-grid">
              <form className="cs-job-tailor-form" onSubmit={handleBuildForJob}>
                <div className="cs-job-tailor-head">
                  <span className="resume-eyebrow">SPECIFIC JOB RESUME BUILDER</span>
                  <h2>Build a resume tailored for a specific job</h2>
                  <p>
                    Pick an open role or paste any job description. CareerSphere aligns your
                    approved Master Profile without inventing unverified claims.
                  </p>
                </div>

                <div className="resume-editor-field">
                  <label htmlFor="job-preset-select">Pick a CareerSphere job (optional)</label>
                  <select
                    id="job-preset-select"
                    className="resume-select-input"
                    value={jobTarget.jobId || ""}
                    onChange={(e) => handleSelectBuiltInJob(e.target.value)}
                  >
                    <option value="">-- Enter custom job below or pick from CareerSphere Jobs --</option>
                    {availableJobs.slice(0, 20).map((job) => (
                      <option key={job.id} value={job.id}>
                        {job.title} — {job.company} ({job.location})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cs-job-tailor-row">
                  <div className="resume-editor-field">
                    <label htmlFor="job-target-title">Target Job Title *</label>
                    <VoiceInput ariaLabel="Voice Input for target job title">
                      <input
                        id="job-target-title"
                        type="text"
                        value={jobTarget.title}
                        onChange={(e) => setJobTarget((prev) => ({ ...prev, title: e.target.value }))}
                        placeholder="e.g. Frontend Developer, Data Analyst, Operations Lead"
                      />
                    </VoiceInput>
                  </div>

                  <div className="resume-editor-field">
                    <label htmlFor="job-target-company">Company Name (optional)</label>
                    <VoiceInput ariaLabel="Voice Input for company name">
                      <input
                        id="job-target-company"
                        type="text"
                        value={jobTarget.company}
                        onChange={(e) => setJobTarget((prev) => ({ ...prev, company: e.target.value }))}
                        placeholder="e.g. TechNova Solutions"
                      />
                    </VoiceInput>
                  </div>
                </div>

                <div className="resume-editor-field">
                  <label htmlFor="job-target-desc">Job Description / Required Skills</label>
                  <VoiceInput multiline ariaLabel="Voice Input for job description">
                    <textarea
                      id="job-target-desc"
                      rows={5}
                      value={jobTarget.description}
                      onChange={(e) => setJobTarget((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Paste the job responsibilities, tools, and requirements here..."
                    />
                  </VoiceInput>
                </div>

                <label className="resume-record-check">
                  <input
                    type="checkbox"
                    checked={tailorAsNewVersion}
                    onChange={(e) => setTailorAsNewVersion(e.target.checked)}
                  />
                  <span>Create an independent job-specific resume version (recommended)</span>
                </label>

                <div className="cs-job-tailor-actions">
                  <button type="submit" className="resume-primary-button">
                    <Target size={16} />
                    Build Job-Targeted Resume
                  </button>
                  <button
                    type="button"
                    className="resume-secondary-button"
                    onClick={() => setStudioStep("templates")}
                  >
                    Browse All Templates
                  </button>
                  <button
                    type="button"
                    className="resume-view-button"
                    onClick={() => setStudioStep("editor")}
                  >
                    Open Live Editor
                  </button>
                </div>
              </form>

              <aside className="cs-job-tailor-preview">
                <div className="cs-job-score-card">
                  <div className="cs-job-score-head">
                    <div>
                      <span className="resume-eyebrow">VERIFIED PROFILE MATCH</span>
                      <h3>
                        {jobTarget.title || "Enter a job to analyze"}
                      </h3>
                    </div>
                    <strong className="cs-job-score-badge">
                      {jobAnalysis.jobKeywords.length > 0 ? `${jobAnalysis.matchScore}%` : "Ready"}
                    </strong>
                  </div>

                  <p className="cs-job-score-note">
                    Recommended template:{" "}
                    <strong>
                      {RESUME_TEMPLATES.find((t) => t.id === jobAnalysis.recommendedTemplateId)?.name || "ATS Friendly"}
                    </strong>
                  </p>

                  {jobAnalysis.matchedKeywords.length > 0 && (
                    <div className="cs-job-kw-group">
                      <strong>Matched from your Master Profile ({jobAnalysis.matchedKeywords.length})</strong>
                      <div className="cs-job-kw-chips is-matched">
                        {jobAnalysis.matchedKeywords.map((kw) => (
                          <span key={kw}>{kw}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {jobAnalysis.missingKeywords.length > 0 && (
                    <div className="cs-job-kw-group">
                      <strong>Missing Job Keywords ({jobAnalysis.missingKeywords.length})</strong>
                      <div className="cs-job-kw-chips is-missing">
                        {jobAnalysis.missingKeywords.map((kw) => (
                          <span key={kw}>{kw}</span>
                        ))}
                      </div>
                      <small>
                        Never fabricated automatically — only add keywords you genuinely possess via Master Profile.
                      </small>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </section>
        )}

        {studioStep === "templates" && (
          <>
            <section className="resume-start-panel">
              <div className="resume-start-copy">
                <span className="resume-eyebrow">CHOOSE YOUR RESUME DESIGN</span>
                <h2>Find a layout that fits your experience and the role you want.</h2>
                <p>
                  All distinctive resume designs backed by your approved Master Profile. Switch templates at any time without losing content.
                </p>
              </div>
              <div className="resume-start-actions">
                <button
                  type="button"
                  className="resume-primary-button"
                  onClick={() => setStudioStep("editor")}
                >
                  <Sparkles size={16} />
                  Open Live Editor
                </button>
              </div>
            </section>

            <section className="resume-gallery-section">
              <div className="resume-section-heading">
                <div>
                  <h2>Choose your resume template</h2>
                  <p>All distinctive templates. One approved career profile.</p>
                </div>

                <div className="resume-gallery-controls">
                  <input
                    type="search"
                    className="resume-template-search"
                    value={templateQuery}
                    onChange={(event) => setTemplateQuery(event.target.value)}
                    placeholder="Search templates..."
                    aria-label="Search resume templates"
                  />
                  <span className="resume-template-count">
                    {filteredTemplates.length === RESUME_TEMPLATES.length
                      ? "All Templates"
                      : `${filteredTemplates.length} matching`}
                  </span>
                </div>
              </div>

              <div className="resume-filter-list">
                {RESUME_TEMPLATE_FILTERS.map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={`resume-filter ${activeFilter === filter ? "active" : ""}`}
                    onClick={() => setActiveFilter(filter)}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <div className="resume-template-grid">
                {filteredTemplates.map((template) => (
                  <article
                    className={`resume-template-card ${
                      selectedTemplate === template.id ? "selected" : ""
                    }`}
                    key={template.id}
                  >
                    <button
                      type="button"
                      className="resume-template-preview-button"
                      onClick={() => setPreviewTemplate(template.id)}
                      aria-label={`Preview ${template.name}`}
                    >
                      <div className="resume-miniature-frame" style={{ position: "relative" }}>
                        <div className="resume-miniature-scaler">
                          <ResumeDocumentView
                            template={template.id}
                            profile={profile}
                            customization={customization}
                          />
                        </div>
                        <span className="resume-preview-overlay">
                          <Eye size={15} /> View A4 Preview
                        </span>
                        <span
                          style={{
                            position: "absolute",
                            right: "10px",
                            bottom: "10px",
                            zIndex: 3,
                            padding: "4px 10px",
                            borderRadius: "999px",
                            background: "rgba(15, 23, 42, 0.78)",
                            color: "#ffffff",
                            fontSize: "11.5px",
                            fontWeight: 600,
                            lineHeight: 1.2,
                            pointerEvents: "none",
                          }}
                        >
                          {selectedTemplate === template.id ? "✓ " : ""}{template.name}
                        </span>
                      </div>
                    </button>

                    <div className="resume-template-information">
                      <div className="resume-template-actions">
                        <button
                          type="button"
                          className={`resume-use-button ${
                            selectedTemplate === template.id ? "is-selected" : ""
                          }`}
                          onClick={() => handleSelectTemplate(template.id, true)}
                        >
                          {selectedTemplate === template.id ? "Edit Selected" : "Use Template"}
                        </button>

                        <button
                          type="button"
                          className="resume-view-button"
                          onClick={() => setPreviewTemplate(template.id)}
                        >
                          Preview
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        {studioStep === "editor" && (
          <section className="resume-split-editor">
            <div className="resume-editor-panel">
              <div className="resume-editor-tabs" role="tablist" aria-label="Editor sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorTab === "content"}
                  className={`resume-editor-tab ${editorTab === "content" ? "is-active" : ""}`}
                  onClick={() => setEditorTab("content")}
                >
                  <FileText size={15} />
                  Content
                </button>

                {hasTargetJob && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorTab === "job"}
                    className={`resume-editor-tab ${editorTab === "job" ? "is-active" : ""}`}
                    onClick={() => setEditorTab("job")}
                  >
                    <Target size={15} />
                    Job Match
                  </button>
                )}

                <button
                  type="button"
                  role="tab"
                  aria-selected={editorTab === "design"}
                  className={`resume-editor-tab ${editorTab === "design" ? "is-active" : ""}`}
                  onClick={() => setEditorTab("design")}
                >
                  <Palette size={15} />
                  Design
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={editorTab === "settings"}
                  className={`resume-editor-tab ${editorTab === "settings" ? "is-active" : ""}`}
                  onClick={() => setEditorTab("settings")}
                >
                  <SlidersHorizontal size={15} />
                  Settings
                </button>
              </div>

              {editorTab === "content" && (
                <div className="resume-editor-body">
                  <div className="resume-editor-note">
                    <span>Independent version. Your Master Profile remains untouched.</span>
                    <button
                      type="button"
                      className="resume-inline-reset"
                      onClick={handleResetCustomization}
                    >
                      <RefreshCw size={13} />
                      Reset
                    </button>
                  </div>

                  <div className="resume-editor-field">
                    <label htmlFor="resume-title">Resume version name</label>
                    <input
                      id="resume-title"
                      type="text"
                      value={resumeTitle}
                      onChange={(event) => setResumeTitle(event.target.value)}
                      placeholder="e.g. Senior Frontend Engineer Resume"
                    />
                  </div>

                  <div className="resume-editor-field">
                    <label htmlFor="resume-target-role">Target role override</label>
                    <input
                      id="resume-target-role"
                      type="text"
                      value={customization.targetRole}
                      onChange={(event) => updateCustomization("targetRole", event.target.value)}
                      placeholder={customization.headline || "Leave blank to use your resume headline"}
                    />
                  </div>

                  <div className="resume-editor-field">
                    <label htmlFor="resume-headline">Resume headline</label>
                    <input
                      id="resume-headline"
                      type="text"
                      value={customization.headline}
                      onChange={(event) => updateCustomization("headline", event.target.value)}
                      placeholder="Your professional headline"
                    />
                  </div>

                  <div className="resume-editor-field">
                    <div className="resume-field-label-row">
                      <label htmlFor="resume-summary">Professional summary</label>
                      <div className="resume-summary-tools">
                        <small>{String(customization.summary || "").length} chars</small>
                        <button type="button" className="resume-ai-action" onClick={handleAiSummarySuggestion} disabled={aiSummaryLoading}>
                          <Sparkles size={13} />
                          {aiSummaryLoading ? "Writing…" : "Improve with AI"}
                        </button>
                      </div>
                    </div>
                    <AIProviderSelector
                      onChange={setAISelection}
                      disabled={aiSummaryLoading}
                    />
                    <textarea
                      id="resume-summary"
                      rows={5}
                      value={customization.summary}
                      onChange={(event) => updateCustomization("summary", event.target.value)}
                      placeholder="Write a concise summary highlighting your impact and strengths..."
                    />
                    {aiSummaryError && <p className="resume-ai-error" role="alert">{aiSummaryError}</p>}
                    {aiSummaryProviderInfo && <p className="resume-ai-provider-info" role="status">{aiSummaryProviderInfo}</p>}
                    {aiSummarySuggestion && (
                      <div className="resume-ai-suggestion" aria-live="polite">
                        <div className="resume-ai-suggestion-heading"><Sparkles size={14} /> AI Improvement <span>Before &amp; After</span></div>
                        <div style={{ display: "grid", gap: "8px", marginBottom: "10px" }}>
                          <div style={{ padding: "8px 10px", borderRadius: "8px", background: "var(--bg-app)", border: "1px solid var(--border-subtle)" }}>
                            <strong style={{ display: "block", fontSize: "11px", textTransform: "uppercase", color: "var(--text-secondary)", marginBottom: "4px" }}>Before</strong>
                            <p style={{ margin: 0 }}>{customization.summary || profile?.professionalSummary || "(Empty)"}</p>
                          </div>
                          <div style={{ padding: "8px 10px", borderRadius: "8px", background: "var(--bg-surface)", border: "1px solid var(--accent-primary)" }}>
                            <strong style={{ display: "block", fontSize: "11px", textTransform: "uppercase", color: "var(--accent-primary)", marginBottom: "4px" }}>After</strong>
                            <p style={{ margin: 0 }}>{aiSummarySuggestion}</p>
                          </div>
                        </div>
                        <div className="resume-ai-suggestion-actions">
                          <button type="button" className="resume-ai-apply" onClick={() => {
                            updateCustomization("summary", aiSummarySuggestion);
                            setAiSummarySuggestion("");
                            setMessage("AI summary applied to this resume version.");
                          }}><Check size={14} /> Apply</button>
                          <button type="button" className="resume-ai-dismiss" onClick={() => setAiSummarySuggestion("")}>Keep Original</button>
                          <button type="button" className="resume-ai-dismiss" onClick={handleAiSummarySuggestion} disabled={aiSummaryLoading}>Retry</button>
                          {undoStack.length > 0 && (
                            <button type="button" className="resume-ai-dismiss" onClick={handleUndo}>Undo</button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="resume-editor-field">
                    <label htmlFor="resume-skills">Skills (comma-separated)</label>
                    <textarea
                      id="resume-skills"
                      rows={3}
                      value={customization.skills}
                      onChange={(event) => updateCustomization("skills", event.target.value)}
                      placeholder="React, TypeScript, System Design, Leadership..."
                    />
                    {skillPills.length > 0 && (
                      <div className="resume-skill-chips">
                        {skillPills.slice(0, 12).map((skill, index) => (
                          <span key={`${skill}-${index}`}>{skill}</span>
                        ))}
                        {skillPills.length > 12 && (
                          <span>+{skillPills.length - 12} more</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="resume-sections-control">
                    <div className="resume-field-label-row">
                      <strong>Section Order &amp; Visibility</strong>
                      <Link href="/candidate/profile">Edit Master Profile</Link>
                    </div>

                    <div className="resume-section-toggle-list">
                      {orderedSectionKeys.map((sectionKey, idx) => {
                        const visible = (
                          customization.visibleSections || DEFAULT_SECTION_ORDER
                        ).includes(sectionKey);
                        const count = getSectionRecordCount(sectionKey);

                        return (
                          <div
                            key={sectionKey}
                            className={`resume-section-order-row ${visible ? "is-visible" : ""}`}
                          >
                            <button
                              type="button"
                              className="resume-section-toggle-main"
                              onClick={() => toggleSection(sectionKey)}
                            >
                              {visible ? <Eye size={15} /> : <EyeOff size={15} />}
                              <span>
                                {SECTION_LABELS[sectionKey] || sectionKey}
                                <small>{count} {count === 1 ? "item" : "items"}</small>
                              </span>
                            </button>

                            <div className="resume-section-arrows">
                              <button
                                type="button"
                                aria-label={`Move ${SECTION_LABELS[sectionKey]} up`}
                                disabled={idx === 0}
                                onClick={() => moveSection(sectionKey, -1)}
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${SECTION_LABELS[sectionKey]} down`}
                                disabled={idx === orderedSectionKeys.length - 1}
                                onClick={() => moveSection(sectionKey, 1)}
                              >
                                <ArrowDown size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="resume-sections-control">
                    <div className="resume-field-label-row">
                      <strong>Select Records for This Version</strong>
                      <button
                        type="button"
                        className="resume-inline-reset"
                        onClick={() => setShowRecordFilter((v) => !v)}
                      >
                        {showRecordFilter ? "Hide" : "Customize"}
                      </button>
                    </div>

                    {showRecordFilter && (
                      <div className="resume-record-filter-list">
                        {getList(profile.workExperience).map((item, idx) => {
                          const hidden = getList(customization.hiddenRecordIds).includes(item.id);
                          return (
                            <label key={item.id || idx} className="resume-record-check">
                              <input
                                type="checkbox"
                                checked={!hidden}
                                onChange={() => toggleRecordVisibility(item.id)}
                              />
                              <span>{item.jobTitle || "Role"} · {item.company || "Company"}</span>
                            </label>
                          );
                        })}
                        {getList(profile.education).map((item, idx) => {
                          const hidden = getList(customization.hiddenRecordIds).includes(item.id);
                          return (
                            <label key={item.id || `edu-${idx}`} className="resume-record-check">
                              <input
                                type="checkbox"
                                checked={!hidden}
                                onChange={() => toggleRecordVisibility(item.id)}
                              />
                              <span>Education: {item.degree || "Degree"} · {item.institution || "Institution"}</span>
                            </label>
                          );
                        })}
                        {getList(profile.projects).map((item, idx) => {
                          const hidden = getList(customization.hiddenRecordIds).includes(item.id);
                          return (
                            <label key={item.id || `proj-${idx}`} className="resume-record-check">
                              <input
                                type="checkbox"
                                checked={!hidden}
                                onChange={() => toggleRecordVisibility(item.id)}
                              />
                              <span>Project: {item.projectName || item.name || "Untitled"}</span>
                            </label>
                          );
                        })}
                        {getList(profile.certifications).map((item, idx) => {
                          const hidden = getList(customization.hiddenRecordIds).includes(item.id);
                          return (
                            <label key={item.id || `cert-${idx}`} className="resume-record-check">
                              <input
                                type="checkbox"
                                checked={!hidden}
                                onChange={() => toggleRecordVisibility(item.id)}
                              />
                              <span>Certificate: {item.certificateName || item.name || "Certificate"}</span>
                            </label>
                          );
                        })}
                        {getList(profile.languages).map((item, idx) => {
                          if (!item || typeof item === "string" || !item.id) return null;
                          const hidden = getList(customization.hiddenRecordIds).includes(item.id);
                          return (
                            <label key={item.id || `lang-${idx}`} className="resume-record-check">
                              <input
                                type="checkbox"
                                checked={!hidden}
                                onChange={() => toggleRecordVisibility(item.id)}
                              />
                              <span>Language: {item.language || item.name || "Language"}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {EDITABLE_RECORD_GROUPS.map((group) => (
                    <div className="resume-sections-control" key={group.key}>
                      <div className="resume-field-label-row">
                        <strong>Edit {group.title}</strong>
                        <button
                          type="button"
                          className="resume-inline-reset"
                          onClick={() => addProfileRecord(group.key)}
                        >
                          <Plus size={13} /> Add
                        </button>
                      </div>
                      {getList(profile?.[group.key]).map((record, recordIndex) => (
                        <div
                          className="resume-editor-field"
                          key={record?.id || `${group.key}-${recordIndex}`}
                        >
                          <strong>{record?.jobTitle || record?.projectName || record?.degree || record?.certificateName || `${group.title} ${recordIndex + 1}`}</strong>
                          {group.fields.map(([field, label, multiline]) => (
                            <label key={field}>
                              {label}
                              {multiline ? (
                                <textarea
                                  rows={3}
                                  value={getEditableRecordText(record, field)}
                                  onChange={(event) =>
                                    updateProfileRecord(group.key, recordIndex, field, event.target.value)
                                  }
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={getEditableRecordText(record, field)}
                                  onChange={(event) =>
                                    updateProfileRecord(group.key, recordIndex, field, event.target.value)
                                  }
                                />
                              )}
                            </label>
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}

                  <div className="resume-sections-control">
                    <strong>Contact Header Overrides (This CV Only)</strong>
                    <div className="resume-editor-field">
                      <input
                        type="text"
                        value={customization.contactName || ""}
                        onChange={(e) => updateCustomization("contactName", e.target.value)}
                        placeholder={profile?.personalInfo?.fullName || "Override display name"}
                      />
                      <input
                        type="email"
                        value={customization.contactEmail || ""}
                        onChange={(e) => updateCustomization("contactEmail", e.target.value)}
                        placeholder={profile?.personalInfo?.email || "Override email"}
                      />
                      <input
                        type="text"
                        value={customization.contactPhone || ""}
                        onChange={(e) => updateCustomization("contactPhone", e.target.value)}
                        placeholder={profile?.personalInfo?.mobile || "Override phone"}
                      />
                      <input
                        type="text"
                        value={customization.contactLocation || ""}
                        onChange={(e) => updateCustomization("contactLocation", e.target.value)}
                        placeholder={profile?.personalInfo?.location || "Override location"}
                      />
                      <label>
                        LinkedIn
                        <input
                          type="url"
                          value={profile?.personalInfo?.linkedin || ""}
                          onChange={(event) =>
                            setProfile((current) => ({
                              ...current,
                              personalInfo: {
                                ...(current?.personalInfo || {}),
                                linkedin: event.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                      <label>
                        GitHub
                        <input
                          type="url"
                          value={profile?.personalInfo?.github || ""}
                          onChange={(event) =>
                            setProfile((current) => ({
                              ...current,
                              personalInfo: {
                                ...(current?.personalInfo || {}),
                                github: event.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                      <label>
                        Website
                        <input
                          type="url"
                          value={profile?.personalInfo?.portfolio || ""}
                          onChange={(event) =>
                            setProfile((current) => ({
                              ...current,
                              personalInfo: {
                                ...(current?.personalInfo || {}),
                                portfolio: event.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                    </div>
                  </div>

                  <div className="resume-sections-control">
                    <strong>Custom Section (Version Only)</strong>
                    <div className="resume-editor-field">
                      <input
                        type="text"
                        value={customization.customSectionTitle || ""}
                        onChange={(e) => updateCustomization("customSectionTitle", e.target.value)}
                        placeholder="Section heading (e.g. Key Achievements or Volunteering)"
                      />
                      <textarea
                        rows={3}
                        value={customization.customSectionBody || ""}
                        onChange={(e) => updateCustomization("customSectionBody", e.target.value)}
                        placeholder="Add custom resume-only details..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {editorTab === "job" && (
                <div className="resume-editor-body">
                  <div className="resume-editor-note">
                    <span>
                      Live Match: <strong>{liveJobStats.matched.length}/{jobAnalysis.jobKeywords.length || 0}</strong> keywords ({liveJobStats.score}%)
                    </span>
                    <button
                      type="button"
                      className="resume-inline-reset"
                      onClick={() => setStudioStep("job")}
                    >
                      Change Job
                    </button>
                  </div>

                  <div className="resume-editor-field">
                    <label htmlFor="editor-job-title">Target Job Title</label>
                    <input
                      id="editor-job-title"
                      type="text"
                      value={jobTarget.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setJobTarget((prev) => ({ ...prev, title }));
                        updateCustomization("targetRole", title);
                      }}
                      placeholder="e.g. Frontend Developer"
                    />
                  </div>

                  <div className="resume-editor-field">
                    <label htmlFor="editor-job-desc">Target Job Description</label>
                    <textarea
                      id="editor-job-desc"
                      rows={4}
                      value={jobTarget.description}
                      onChange={(e) =>
                        setJobTarget((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Paste job requirements to highlight matching keywords..."
                    />
                  </div>

                  <div className="resume-sections-control">
                    <div className="resume-field-label-row">
                      <strong>One-Click Verified Tailoring</strong>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="resume-ai-action"
                        onClick={handleAiTailorForJob}
                        disabled={aiTailorLoading}
                      >
                        <Sparkles size={14} /> {aiTailorLoading ? "Tailoring with AI…" : "Tailor Summary, Skills & Bullets (AI)"}
                      </button>

                      <button
                        type="button"
                        className="resume-view-button"
                        onClick={() => {
                          if (jobAnalysis.prioritizedSkills.length > 0) {
                            updateCustomization("skills", jobAnalysis.prioritizedSkills.join(", "));
                          }
                          if (jobAnalysis.suggestedSummary) {
                            updateCustomization("summary", jobAnalysis.suggestedSummary);
                          }
                          setMessage("Applied verified profile match order & summary.");
                        }}
                      >
                        <Sparkles size={14} /> Reorder Skills &amp; Summary
                      </button>

                      <button
                        type="button"
                        className="resume-view-button"
                        onClick={() => handleSelectTemplate(jobAnalysis.recommendedTemplateId, false)}
                      >
                        Use Recommended Template ({RESUME_TEMPLATES.find((t) => t.id === jobAnalysis.recommendedTemplateId)?.name})
                      </button>
                    </div>
                    {aiTailorError && (
                      <p className="resume-ai-error" role="alert" style={{ marginTop: 8 }}>
                        {aiTailorError}
                      </p>
                    )}
                  </div>

                  {liveJobStats.matched.length > 0 && (
                    <div className="cs-job-kw-group">
                      <strong>Matched in Resume ({liveJobStats.matched.length})</strong>
                      <div className="cs-job-kw-chips is-matched">
                        {liveJobStats.matched.map((kw) => (
                          <span key={kw}>{kw}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveJobStats.missing.length > 0 && (
                    <div className="cs-job-kw-group">
                      <strong>Missing Keywords ({liveJobStats.missing.length})</strong>
                      <div className="cs-job-kw-chips is-missing">
                        {liveJobStats.missing.map((kw) => (
                          <span key={kw}>{kw}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {editorTab === "design" && (
                <div className="resume-editor-body">
                  <div className="resume-editor-field">
                    <label htmlFor="resume-format-select">Resume structure / type</label>
                    <select
                      id="resume-format-select"
                      value={resumeFormat}
                      onChange={(e) => handleFormatChange(e.target.value)}
                      className="resume-select-input"
                    >
                      {RESUME_FORMATS.map((fmt) => (
                        <option key={fmt.id} value={fmt.id}>
                          {fmt.label}
                        </option>
                      ))}
                    </select>
                    <small className="resume-field-hint">
                      {RESUME_FORMATS.find((f) => f.id === resumeFormat)?.description}
                    </small>
                  </div>

                  <div className="resume-editor-field">
                    <div className="resume-field-label-row">
                      <label>Template (All)</label>
                      <button
                        type="button"
                        className="resume-inline-reset"
                        onClick={() => setStudioStep("templates")}
                      >
                        Browse full gallery
                      </button>
                    </div>

                    <div className="resume-quick-template-list">
                      {RESUME_TEMPLATES.map((template) => (
                        <button
                          key={template.id}
                          type="button"
                          className={`resume-quick-template-pill ${
                            selectedTemplate === template.id ? "is-selected" : ""
                          }`}
                          onClick={() => handleSelectTemplate(template.id, false)}
                        >
                          <span>{template.name}</span>
                          <small>{template.category}</small>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="resume-editor-field">
                    <label>Accent color</label>
                    <div className="resume-swatch-row">
                      {ACCENT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
                          aria-label={preset.label}
                          className={`resume-swatch ${
                            customization.accentColor === preset.value ? "is-active" : ""
                          }`}
                          style={{
                            background: preset.value || "linear-gradient(135deg, #2563eb, #0f766e)",
                          }}
                          onClick={() => updateCustomization("accentColor", preset.value)}
                        >
                          {customization.accentColor === preset.value && <Check size={12} />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="resume-editor-field">
                    <label>Typography</label>
                    <div className="resume-segmented-grid">
                      {FONT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          className={`resume-segment-btn ${
                            customization.fontStyle === preset.id ? "is-active" : ""
                          }`}
                          onClick={() => updateCustomization("fontStyle", preset.id)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="resume-editor-field">
                    <label>Spacing density</label>
                    <div className="resume-segmented-row">
                      {DENSITY_OPTIONS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          className={`resume-segment-btn ${
                            customization.density === option.id ? "is-active" : ""
                          }`}
                          onClick={() => updateCustomization("density", option.id)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {editorTab === "settings" && (
                <div className="resume-editor-body">
                  <div className="resume-editor-field">
                    <label htmlFor="resume-country-format">Country resume convention</label>
                    <select
                      id="resume-country-format"
                      value={countryFormat}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="resume-select-input"
                    >
                      {COUNTRY_FORMATS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <small className="resume-field-hint">{activeCountry?.note}</small>
                  </div>

                  <div className="resume-editor-field">
                    <label>Paper size</label>
                    <div className="resume-segmented-row">
                      <button
                        type="button"
                        className={`resume-segment-btn ${
                          customization.paperSize !== "letter" ? "is-active" : ""
                        }`}
                        onClick={() => updateCustomization("paperSize", "a4")}
                      >
                        A4 (210 × 297 mm)
                      </button>
                      <button
                        type="button"
                        className={`resume-segment-btn ${
                          customization.paperSize === "letter" ? "is-active" : ""
                        }`}
                        onClick={() => updateCustomization("paperSize", "letter")}
                      >
                        US Letter (8.5 × 11 in)
                      </button>
                    </div>
                  </div>

                  <div className="resume-editor-field">
                    <label>Contact separator</label>
                    <div className="resume-segmented-row">
                      <button
                        type="button"
                        className={`resume-segment-btn ${
                          customization.contactSeparator !== "pipe" ? "is-active" : ""
                        }`}
                        onClick={() => updateCustomization("contactSeparator", "dot")}
                      >
                        Middle dot (·)
                      </button>
                      <button
                        type="button"
                        className={`resume-segment-btn ${
                          customization.contactSeparator === "pipe" ? "is-active" : ""
                        }`}
                        onClick={() => updateCustomization("contactSeparator", "pipe")}
                      >
                        Vertical bar (|)
                      </button>
                    </div>
                  </div>

                  <div className="resume-editor-field">
                    <button
                      type="button"
                      className={`resume-section-toggle ${
                        customization.showFooter !== false ? "is-visible" : ""
                      }`}
                      onClick={() =>
                        updateCustomization("showFooter", customization.showFooter === false)
                      }
                    >
                      <span>Show document footer</span>
                      {customization.showFooter !== false ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                  </div>

                  <div className="resume-editor-field">
                    <button
                      type="button"
                      className="resume-view-button"
                      onClick={handleResetCustomization}
                    >
                      <RefreshCw size={15} />
                      Reset All to Master Profile
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="resume-live-preview-pane">
              <div className="resume-live-preview-toolbar">
                <div className="resume-live-badge">
                  <strong>{selected?.name}</strong>
                  <span>{selected?.atsFriendly ? "ATS-aware" : selected?.category}</span>
                </div>

                <div className="resume-live-toolbar-actions">
                  <button
                    type="button"
                    className="resume-view-button"
                    onClick={handleUndo}
                    disabled={undoStack.length === 0}
                    title="Undo"
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="resume-view-button"
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    title="Redo"
                  >
                    <Redo2 size={14} />
                  </button>

                  <button
                    type="button"
                    className="resume-view-button"
                    onClick={() =>
                      setPreviewZoom((current) => (current === "fit" ? "full" : "fit"))
                    }
                    title={previewZoom === "fit" ? "Zoom to 100%" : "Fit to pane"}
                  >
                    {previewZoom === "fit" ? <ZoomIn size={15} /> : <ZoomOut size={15} />}
                    {previewZoom === "fit" ? "100%" : "Fit"}
                  </button>

                  <button
                    type="button"
                    className="resume-view-button"
                    onClick={() => setLivePreviewFullscreen(true)}
                    title="Maximize to full screen"
                    aria-label="Maximize resume preview to full screen"
                  >
                    <Maximize2 size={15} />
                    Maximize
                  </button>

                  <button
                    type="button"
                    className="resume-secondary-button"
                    onClick={() =>
                      downloadResumeDoc({
                        title: resumeTitle,
                        profile,
                        customization,
                        selectedTemplate,
                      })
                    }
                  >
                    <Download size={15} />
                    Word (.docx)
                  </button>

                  <button
                    type="button"
                    className="resume-primary-button"
                    onClick={handleEditAndChangeLayout}
                  >
                    <FileText size={15} />
                    Edit &amp; Change Layout
                  </button>

                  <button
                    type="button"
                    className="resume-primary-button"
                    onClick={handlePrint}
                  >
                    <Printer size={15} />
                    PDF
                  </button>
                </div>
              </div>

              <div className={`resume-live-canvas ${previewZoom === "full" ? "is-full" : "is-fit"}`}>
                <ResumeDocumentView
                  template={selectedTemplate}
                  profile={profile}
                  customization={customization}
                />
              </div>
            </div>
          </section>
        )}

        {studioStep === "preview" && (
          <section className="resume-export-stage">
            <div className="resume-export-toolbar">
              <div>
                <span className="resume-eyebrow">PREVIEW &amp; EXPORT</span>
                <h2>Review your resume before downloading</h2>
                <p>
                  {customization.paperSize === "letter" ? "US Letter" : "A4 document"} · {selected?.name} · Print &amp; Word match this preview
                </p>
              </div>

              <div className="resume-current-actions">
                <button
                  type="button"
                  className="resume-secondary-button"
                  onClick={() => setStudioStep("editor")}
                >
                  <ArrowLeft size={16} />
                  Back to Editor
                </button>

                <button
                  type="button"
                  className="resume-secondary-button"
                  onClick={() => setLivePreviewFullscreen(true)}
                >
                  <Maximize2 size={16} />
                  Maximize Fullscreen
                </button>

                <button
                  type="button"
                  className="resume-secondary-button"
                  onClick={() =>
                    downloadResumeDoc({
                      title: resumeTitle,
                      profile,
                      customization,
                      selectedTemplate,
                    })
                  }
                >
                  <Download size={16} />
                  Word (.docx)
                </button>

                <button
                  type="button"
                  className="resume-primary-button"
                  onClick={handlePrint}
                >
                  <Download size={16} />
                  Download PDF
                </button>
              </div>
            </div>

            <div className="resume-full-preview-area resume-export-sheet-wrap">
              <ResumeDocumentView
                template={selectedTemplate}
                profile={profile}
                customization={customization}
              />
            </div>
          </section>
        )}
      </div>

      {livePreviewFullscreen && typeof document !== "undefined" && createPortal(
        <div
          className="cs-doc-fullscreen-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen resume preview"
          onMouseDown={(event) => {
            if (!event.target.closest(".cs-doc-fullscreen-paper-wrap")) {
              setLivePreviewFullscreen(false);
            }
          }}
        >
          <div className="cs-doc-fullscreen-bar">
            <strong>{resumeTitle || selected?.name || "Resume Preview"}</strong>
            <div className="cs-doc-fullscreen-bar-actions">
              <button
                type="button"
                className="resume-secondary-button"
                onClick={() =>
                  downloadResumeDoc({
                    title: resumeTitle,
                    profile,
                    customization,
                    selectedTemplate,
                  })
                }
              >
                <Download size={14} /> Word (.docx)
              </button>
              <button
                type="button"
                className="resume-primary-button"
                onClick={handlePrint}
              >
                <Printer size={14} /> PDF
              </button>
              <button
                type="button"
                className="cs-wizard-modal-close"
                onClick={() => setLivePreviewFullscreen(false)}
                aria-label="Close fullscreen preview"
                title="Close fullscreen"
              >
                <X size={20} />
              </button>
            </div>
          </div>
          <div className="cs-doc-fullscreen-paper-wrap">
            <ResumeDocumentView
              template={selectedTemplate}
              profile={profile}
              customization={customization}
            />
          </div>
        </div>,
        document.body
      )}

      {previewTemplate && typeof document !== "undefined" && createPortal(
        <div
          className="resume-preview-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resume-preview-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              if (previewModalFullscreen) {
                setPreviewModalFullscreen(false);
              } else {
                setPreviewTemplate(null);
              }
            }
          }}
        >
          <div className={`resume-preview-dialog ${previewModalFullscreen ? "cs-modal-fullscreen" : ""}`}>
            <header className="resume-preview-modal-header">
              <div>
                <span className="resume-eyebrow">RESUME PREVIEW</span>
                <h2 id="resume-preview-title">
                  {RESUME_TEMPLATES.find((item) => item.id === previewTemplate)?.name}
                </h2>
              </div>

              <div className="cs-modal-header-actions">
                <button
                  type="button"
                  className="resume-modal-close"
                  onClick={() => setPreviewModalFullscreen((v) => !v)}
                  aria-label={previewModalFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                  title={previewModalFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                >
                  {previewModalFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                <button
                  type="button"
                  className="resume-modal-close"
                  onClick={() => {
                    setPreviewModalFullscreen(false);
                    setPreviewTemplate(null);
                  }}
                  aria-label="Close preview"
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>
            </header>

            <div className="resume-full-preview-area">
              <ResumeDocumentView
                template={previewTemplate}
                profile={profile}
                customization={customization}
              />
            </div>

            <footer className="resume-preview-modal-footer">
              <button
                type="button"
                className="resume-secondary-button"
                onClick={() => {
                  setPreviewModalFullscreen(false);
                  setPreviewTemplate(null);
                }}
              >
                Close Preview
              </button>

              <button
                type="button"
                className="resume-primary-button"
                onClick={() => {
                  setPreviewModalFullscreen(false);
                  handleSelectTemplate(previewTemplate, true);
                }}
              >
                <Check size={16} />
                Use This Template
              </button>

              <button
                type="button"
                className="resume-primary-button"
                onClick={handlePrint}
              >
                <Printer size={16} />
                Print / PDF
              </button>
            </footer>
          </div>
        </div>,
        document.body
      )}

      <div className="resume-print-sheet" aria-hidden="true">
        <ResumeDocumentView
          template={printTemplateId}
          profile={profile}
          customization={customization}
        />
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="resume-builder-page">
          <div className="resume-builder-container">
            <p>Loading Resume Studio...</p>
          </div>
        </main>
      }
    >
      <ResumeStudioContent />
    </Suspense>
  );
}
