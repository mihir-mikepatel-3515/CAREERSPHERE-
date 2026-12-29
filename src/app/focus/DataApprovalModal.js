"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Check, CheckCircle2, LoaderCircle, X } from "lucide-react";
import { REQUIRED_RECORD_FIELDS } from "@/lib/profileManager";
import { issueFor } from "./ProposalCard";
import s from "./Focus.module.css";

const HIDDEN_KEYS =
  /^(id|uuid|createdAt|updatedAt|isDeleted|deletedAt|source|includeInResume|order|sortOrder|metadata|confidence|__proto__|constructor|prototype)$|Id$|^_/;

const SEVEN_SECTIONS = [
  { key: "personal", title: "1. Personal Information", order: 1 },
  { key: "summary", title: "2. Professional Summary", order: 2 },
  { key: "experience", title: "3. Work Experience", order: 3 },
  { key: "education", title: "4. Education", order: 4 },
  { key: "skills", title: "5. Skills", order: 5 },
  { key: "projects", title: "6. Projects", order: 6 },
  { key: "additional", title: "7. Additional Information", order: 7 },
];

function mapToSevenSection(path) {
  const root = String(path || "").split(".")[0];
  if (root === "personalInfo" || root === "portfolioLinks") return "personal";
  if (root === "professionalHeadline" || root === "professionalSummary") return "summary";
  if (root === "workExperience" || root === "managementLeadership" || root === "industryExperience") return "experience";
  if (root === "education") return "education";
  if (root === "technicalSkills" || root === "softSkills" || root === "skills") return "skills";
  if (root === "projects") return "projects";
  return "additional";
}

const FIELD_LABELS = {
  fullName: "Full Name",
  email: "Email Address",
  mobile: "Phone Number",
  phone: "Phone Number",
  countryCode: "Country Code",
  city: "City",
  state: "State / Province",
  country: "Country",
  location: "Location",
  address: "Address",
  headline: "Professional Title",
  professionalHeadline: "Professional Headline",
  professionalSummary: "Professional Summary",
  summary: "Professional Summary",
  linkedin: "LinkedIn URL",
  github: "GitHub URL",
  portfolio: "Portfolio URL",
  website: "Personal Website",
  jobTitle: "Job Title",
  role: "Role",
  company: "Company Name",
  startDate: "Start Date",
  endDate: "End Date",
  isCurrent: "Currently Working Here",
  responsibilities: "Responsibilities",
  achievements: "Achievements",
  description: "Description",
  institution: "Institution Name",
  institutionName: "Institution Name",
  institutionLocation: "Institution Location",
  degree: "Degree / Qualification",
  degreeName: "Degree / Qualification",
  fieldOfStudy: "Field of Study",
  graduationDate: "Graduation Date",
  grade: "Grade / CGPA",
  gradeType: "Grade Scale",
  skillName: "Skill",
  category: "Category",
  proficiency: "Proficiency",
  projectName: "Project Name",
  technologies: "Technologies Used",
  projectUrl: "Project URL",
  repositoryUrl: "GitHub / Repository URL",
  certificateName: "Certification Name",
  issuingOrganization: "Issuing Organization",
  issueDate: "Issue Date",
  expiryDate: "Expiry Date",
  credentialUrl: "Credential URL",
  language: "Language",
  overallProficiency: "Proficiency",
  title: "Title",
  organization: "Organization",
  details: "Details",
  sectionTitle: "Section Title",
  content: "Content",
};

function formatLabel(key) {
  if (!key) return "Detail";
  const clean = String(key).split(".").pop();
  if (FIELD_LABELS[clean]) return FIELD_LABELS[clean];
  return clean
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function isPresent(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value != null && String(value).trim() !== "";
}

function formatReadValue(value, key) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  if (/date/i.test(key) && /^\d{4}-\d\d(-\d\d)?$/.test(String(value || ""))) {
    const d = new Date(value);
    if (Number.isFinite(d.getTime())) {
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: String(value).length === 10 ? "numeric" : undefined,
        timeZone: "UTC",
      });
    }
  }
  return String(value ?? "");
}

function ModalFieldEditor({
  fieldKey,
  value,
  oldValue,
  onChange,
  required = [],
  initialKeys = null,
  disabled = false,
}) {
  if (Array.isArray(value)) {
    return (
      <div className={s.modalFieldGroup}>
        <label className={s.modalFieldLabel}>
          <span>{formatLabel(fieldKey)}</span>
          <textarea
            rows={Math.min(4, Math.max(2, value.length))}
            value={value.join("\n")}
            disabled={disabled}
            onChange={(e) =>
              onChange(
                e.target.value
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean)
              )
            }
          />
        </label>
      </div>
    );
  }

  if (value && typeof value === "object") {
    const keys = [
      ...new Set([...(initialKeys || []), ...Object.keys(value), ...required]),
    ].filter(
      (k) =>
        !HIDDEN_KEYS.test(k) &&
        (initialKeys?.includes(k) || isPresent(value[k]) || required.includes(k))
    );
    return (
      <div className={s.modalObjectGrid}>
        {keys.map((key) => (
          <ModalFieldEditor
            key={key}
            fieldKey={key}
            value={value[key] ?? ""}
            oldValue={oldValue && typeof oldValue === "object" ? oldValue[key] : undefined}
            required={required.includes(key) ? [key] : []}
            disabled={disabled}
            onChange={(nextVal) => onChange({ ...value, [key]: nextVal })}
          />
        ))}
      </div>
    );
  }

  const isRequired = required.includes(fieldKey);
  const isMissingRequired = isRequired && !isPresent(value);
  const showDiff =
    isPresent(oldValue) &&
    typeof oldValue !== "object" &&
    String(oldValue).trim().toLowerCase() !== String(value ?? "").trim().toLowerCase();

  if (typeof value === "boolean") {
    return (
      <label className={s.modalCheckboxRow}>
        <input
          type="checkbox"
          checked={Boolean(value)}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{formatLabel(fieldKey)}</span>
      </label>
    );
  }

  const strVal = String(value ?? "");
  const isLong = strVal.length > 75 || /summary|description|responsibilities|achievements|details|content/i.test(fieldKey);

  return (
    <label className={s.modalFieldLabel} data-missing={isMissingRequired ? "true" : undefined}>
      <span>
        {formatLabel(fieldKey)}
        {isRequired && <em className={s.modalReqStar}> *</em>}
      </span>
      {showDiff && (
        <small className={s.modalCurrentHint}>
          Current: {formatReadValue(oldValue, fieldKey)}
        </small>
      )}
      {isLong ? (
        <textarea
          rows={3}
          value={strVal}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type="text"
          value={strVal}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}

function buildInitialItem(item, index) {
  const section = (item.path || item.section || "").split(".")[0];
  const req = REQUIRED_RECORD_FIELDS[section] || [];
  const val = item.proposedValue;
  const initialKeys =
    val && typeof val === "object" && !Array.isArray(val)
      ? [...new Set([...Object.keys(val), ...req])].filter(
          (k) => !HIDDEN_KEYS.test(k) && (isPresent(val[k]) || req.includes(k))
        )
      : null;
  return {
    ...item,
    _uiKey: item._uiKey || item._uid || item.id || `ui-${index}`,
    _initialKeys: initialKeys,
    selected: item.selected !== false,
    saved: Boolean(item.saved),
    saveError: "",
  };
}

function stripUiFields(item) {
  const { _uiKey, _initialKeys, selected, saved, exiting, saveError, ...clean } = item;
  return clean;
}

export default function DataApprovalModal({
  proposals = [],
  saving = false,
  error = "",
  onApproveOne,
  onApproveAll,
  onCancel,
}) {
  const [items, setItems] = useState(() => proposals.map(buildInitialItem));
  const [savingUid, setSavingUid] = useState("");
  const [partialBanner, setPartialBanner] = useState("");
  const [hasEdits, setHasEdits] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const dialogRef = useRef(null);
  const timersRef = useRef(new Map());
  const hadSavedRef = useRef(proposals.some((i) => i.saved));
  const escapeStateRef = useRef({ saving: false, savingUid: "", hasEdits: false, confirmDiscard: false, savedAny: false, onCancel });
  useEffect(() => {
    escapeStateRef.current = {
      saving,
      savingUid,
      hasEdits,
      confirmDiscard,
      savedAny: items.some((i) => i.saved),
      onCancel,
    };
  });

  useEffect(() => {
    dialogRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e) => {
      const cur = escapeStateRef.current;
      if (e.key === "Escape" && !cur.saving && !cur.savingUid) {
        e.preventDefault();
        if (cur.hasEdits && !cur.confirmDiscard) {
          setConfirmDiscard(true);
        } else {
          cur.onCancel?.(cur.savedAny);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const activeTimers = timersRef.current;
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      for (const timerPair of activeTimers.values()) {
        clearTimeout(timerPair.exitTimer);
        clearTimeout(timerPair.removeTimer);
      }
      activeTimers.clear();
    };
  }, []);

  function scheduleWindOut(uids) {
    for (const uid of uids) {
      if (timersRef.current.has(uid)) continue;
      const entry = { exitTimer: null, removeTimer: null };
      entry.exitTimer = setTimeout(() => {
        setItems((prev) =>
          prev.map((item) => (item._uid === uid ? { ...item, exiting: true } : item))
        );
        entry.removeTimer = setTimeout(() => {
          timersRef.current.delete(uid);
          setItems((prev) => {
            const next = prev.filter((item) => item._uid !== uid);
            if (next.length === 0 && hadSavedRef.current) {
              queueMicrotask(() => onCancel?.(true));
            }
            return next;
          });
        }, 420);
      }, 10000);
      timersRef.current.set(uid, entry);
    }
  }

  const grouped = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const secKey = mapToSevenSection(item.path || item.section);
      if (!map.has(secKey)) map.set(secKey, []);
      map.get(secKey).push(item);
    });
    return SEVEN_SECTIONS.filter((sec) => map.has(sec.key)).map((sec) => ({
      ...sec,
      entries: map.get(sec.key),
    }));
  }, [items]);

  const savedCount = items.filter((i) => i.saved).length;
  const unsavedItems = items.filter((i) => !i.saved);
  const readyCount = unsavedItems.filter((i) => !issueFor(i)).length;
  const needInfoCount = unsavedItems.filter((i) => Boolean(issueFor(i))).length;
  const selectedUnsaved = unsavedItems.filter((i) => i.selected);
  const eligibleSelected = selectedUnsaved.filter((i) => !issueFor(i));
  const allEligibleSelected =
    unsavedItems.length > 0 && selectedUnsaved.length === unsavedItems.length;

  function toggleAll() {
    const next = !allEligibleSelected;
    setItems((prev) =>
      prev.map((item) => (item.saved ? item : { ...item, selected: next }))
    );
  }

  function toggleOne(uid) {
    setItems((prev) =>
      prev.map((item) =>
        item._uid === uid && !item.saved ? { ...item, selected: !item.selected } : item
      )
    );
  }

  function updateItemValue(uid, nextValue) {
    setHasEdits(true);
    setConfirmDiscard(false);
    setItems((prev) =>
      prev.map((item) => {
        if (item._uid !== uid || item.saved) return item;
        const nextAction =
          item.action === "NEEDS_CLARIFICATION"
            ? item.recordId
              ? "UPDATE"
              : "ADD"
            : item.action;
        return { ...item, proposedValue: nextValue, action: nextAction, saveError: "" };
      })
    );
  }

  async function handleApproveSingle(item) {
    if (saving || savingUid || item.saved || issueFor(item)) return;
    setSavingUid(item._uid);
    const ok = await onApproveOne?.(stripUiFields(item));
    setSavingUid("");
    if (ok) {
      hadSavedRef.current = true;
      setItems((prev) =>
        prev.map((entry) =>
          entry._uid === item._uid ? { ...entry, saved: true, selected: false, saveError: "" } : entry
        )
      );
      scheduleWindOut([item._uid]);
    } else {
      setItems((prev) =>
        prev.map((entry) =>
          entry._uid === item._uid
            ? { ...entry, saveError: "Save failed — please retry." }
            : entry
        )
      );
    }
  }

  async function handleApproveSkillSection(entries) {
    const validSkills = entries.filter((item) => !item.saved && !issueFor(item));
    if (!validSkills.length || saving || savingUid) return;
    const savedUids = await onApproveAll?.(validSkills.map(stripUiFields), true);
    if (Array.isArray(savedUids) && savedUids.length > 0) {
      hadSavedRef.current = true;
      const savedSet = new Set(savedUids);
      setItems((prev) =>
        prev.map((entry) =>
          savedSet.has(entry._uid) ? { ...entry, saved: true, selected: false, saveError: "" } : entry
        )
      );
      scheduleWindOut(savedUids);
    }
  }

  async function handleApproveAllClick() {
    if (saving || savingUid || eligibleSelected.length === 0) return;
    const savedUids = await onApproveAll?.(eligibleSelected.map(stripUiFields), false);
    if (!Array.isArray(savedUids) || savedUids.length === 0) return;

    hadSavedRef.current = true;
    const savedSet = new Set(savedUids);
    const nextItems = items.map((entry) =>
      savedSet.has(entry._uid) ? { ...entry, saved: true, selected: false } : entry
    );
    setItems(nextItems);
    scheduleWindOut(savedUids);

    const remainingIncomplete = nextItems.filter((i) => !i.saved && (i.selected || Boolean(issueFor(i))));
    if (remainingIncomplete.length > 0) {
      setPartialBanner(
        `Approved and saved ${savedUids.length} item${savedUids.length === 1 ? "" : "s"}. ${remainingIncomplete.length} remaining item${remainingIncomplete.length === 1 ? "" : "s"} need additional information before approval.`
      );
    }
  }

  function requestClose() {
    if (saving || savingUid) return;
    if ((hasEdits || unsavedItems.length > 0) && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onCancel?.(savedCount > 0);
  }

  const modalNode = (
    <div
      className={s.modalBackdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={dialogRef}
        className={s.modalDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="approval-modal-title"
        tabIndex={-1}
      >
        <header className={s.modalHeader}>
          <div>
            <h2 id="approval-modal-title">Review &amp; Approve Extracted Data</h2>
            <p>
              Review, edit and approve the information you want to add to your Master Profile. You
              can approve everything together or save individual items separately.
            </p>
          </div>
          <button
            type="button"
            data-composer-btn="true"
            className={s.modalCloseBtn}
            aria-label="Close modal"
            onClick={requestClose}
            disabled={saving || Boolean(savingUid)}
          >
            <X size={18} />
          </button>
        </header>

        <div className={s.modalSubbar}>
          <label className={s.modalSelectAll}>
            <input
              type="checkbox"
              checked={allEligibleSelected}
              onChange={toggleAll}
              disabled={saving || Boolean(savingUid) || unsavedItems.length === 0}
            />
            <span>Select All</span>
          </label>
          <span className={s.modalStats}>
            {items.length} extracted · {savedCount} saved · {readyCount} ready · {needInfoCount} need information
          </span>
        </div>

        <div className={s.modalBody}>
          {partialBanner && (
            <div className="auth-message is-success" role="status">
              {partialBanner}
            </div>
          )}

          {error && (
            <div className="auth-message is-error" role="alert">
              {error}
            </div>
          )}

          {grouped.map((sec) => {
            const pendingSkills =
              sec.key === "skills" ? sec.entries.filter((e) => !e.saved && !issueFor(e)) : [];
            return (
              <section key={sec.key} className={s.modalSection}>
                <div className={s.modalSectionHead}>
                  <h3>{sec.title}</h3>
                  {sec.key === "skills" && pendingSkills.length > 1 && (
                    <button
                      type="button"
                      data-composer-btn="true"
                      className={s.modalMiniApproveBtn}
                      onClick={() => handleApproveSkillSection(sec.entries)}
                      disabled={saving || Boolean(savingUid)}
                    >
                      Approve All Skills ({pendingSkills.length})
                    </button>
                  )}
                </div>

                <div className={s.modalSectionList}>
                  {sec.entries.map((item) => {
                    const section = (item.path || item.section || "").split(".")[0];
                    const issue = item.saved ? "" : issueFor(item);
                    const isUpdate = item.action === "UPDATE" || item.action === "REPLACE" || item.action === "MERGE";
                    const isDelete = item.action === "DELETE";
                    const fieldKey = (item.path || section).split(".").at(-1);
                    const isThisSaving = savingUid === item._uid;

                    const statusLabel = item.saved
                      ? "Approved"
                      : item.saveError
                        ? "Save failed — Retry"
                        : isThisSaving
                          ? "Saving..."
                          : issue
                            ? "Needs information"
                            : isUpdate
                              ? "Updated information"
                              : "Ready to approve";
                    const statusKind = item.saved
                      ? "saved"
                      : item.saveError || issue
                        ? "needs"
                        : isUpdate
                          ? "updated"
                          : "ready";

                    return (
                      <article
                        key={item._uiKey}
                        className={s.modalCard}
                        data-selected={item.selected ? "true" : undefined}
                        data-saved={item.saved ? "true" : undefined}
                        data-exiting={item.exiting ? "true" : undefined}
                      >
                        <div className={s.modalCardTop}>
                          <label className={s.modalCardCheck}>
                            <input
                              type="checkbox"
                              checked={item.saved ? true : item.selected}
                              onChange={() => toggleOne(item._uid)}
                              disabled={item.saved || saving || Boolean(savingUid)}
                            />
                            <span>{formatLabel(item.path || section)}</span>
                          </label>

                          <div className={s.modalCardActions}>
                            <span className={s.modalBadge} data-kind={statusKind}>
                              {statusLabel}
                            </span>

                            {item.saved ? (
                              <span className={s.modalSavedPill}>
                                <CheckCircle2 size={14} aria-hidden="true" /> Saved
                              </span>
                            ) : (
                              <button
                                type="button"
                                data-composer-btn="true"
                                className={s.modalItemApproveBtn}
                                disabled={Boolean(issue) || saving || Boolean(savingUid)}
                                onClick={() => handleApproveSingle(item)}
                              >
                                {isThisSaving ? (
                                  <>
                                    <LoaderCircle size={13} className={s.spin} /> Saving...
                                  </>
                                ) : (
                                  <>
                                    <Check size={13} /> Approve
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {isDelete ? (
                          <p className={s.modalDeleteNote}>
                            Removal requested: {formatReadValue(item.oldValue || item.proposedValue, fieldKey)}
                          </p>
                        ) : item.action === "REORDER" ? (
                          <p className={s.modalDeleteNote}>
                            Reorder: {formatReadValue(item.proposedValue, fieldKey)}
                          </p>
                        ) : (
                          <ModalFieldEditor
                            fieldKey={fieldKey}
                            value={item.proposedValue}
                            oldValue={item.oldValue}
                            required={REQUIRED_RECORD_FIELDS[section]}
                            initialKeys={item._initialKeys}
                            disabled={item.saved || saving || isThisSaving}
                            onChange={(nextVal) => updateItemValue(item._uid, nextVal)}
                          />
                        )}

                        {(item.saveError || issue) && (
                          <p className={s.modalItemIssue} role="status">
                            <AlertCircle size={14} aria-hidden="true" /> {item.saveError || issue}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <footer className={s.modalFooter}>
          {confirmDiscard ? (
            <div className={s.modalDiscardConfirm}>
              <span>Closing will discard remaining unsaved proposals. Previously saved items will stay in your Master Profile.</span>
              <button
                type="button"
                data-composer-btn="true"
                className={s.modalCancelBtn}
                onClick={() => setConfirmDiscard(false)}
                disabled={saving}
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                data-composer-btn="true"
                className={s.modalDangerBtn}
                onClick={() => onCancel?.(savedCount > 0)}
                disabled={saving}
              >
                Discard Unsaved
              </button>
            </div>
          ) : (
            <div className={s.modalFooterRow}>
              <span className={s.modalFooterHint}>
                {eligibleSelected.length === 0 && unsavedItems.length > 0
                  ? "Select at least one valid item to enable Approve All."
                  : `${eligibleSelected.length} valid selected item${eligibleSelected.length === 1 ? "" : "s"} ready to save`}
              </span>
              <div className={s.modalFooterBtns}>
                <button
                  type="button"
                  data-composer-btn="true"
                  className={s.modalCancelBtn}
                  onClick={requestClose}
                  disabled={saving || Boolean(savingUid)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-composer-btn="true"
                  className={s.modalApproveBtn}
                  onClick={handleApproveAllClick}
                  disabled={saving || Boolean(savingUid) || eligibleSelected.length === 0}
                >
                  {saving ? (
                    <>
                      <LoaderCircle size={16} className={s.spin} /> Saving...
                    </>
                  ) : (
                    <>
                      <Check size={16} /> Approve All ({eligibleSelected.length})
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </footer>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalNode, document.body) : modalNode;
}
