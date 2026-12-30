"use client";

import { useEffect, useRef, useState } from "react";
import TextPolish from "../components/ai/TextPolish";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AlertCircle, Check, CheckCircle2, LoaderCircle, X } from "lucide-react";
import RoyalLoader from "../components/common/RoyalLoader";
import { RESUME_TEMPLATES, resolveEnhancvTemplateId } from "@/data/resumeTemplates";
import { groupSession, approvalStatus, canContinue } from "@/lib/approvalSession.mjs";
import { getProfileCompletionDetails, REQUIRED_RECORD_FIELDS } from "@/lib/profileManager";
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
  if (root === "personalInfo" || root === "socialLinks" || root === "portfolioLinks") return "personal";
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
  postalCode: "Postal Code",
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
  if (Array.isArray(value)) return value.map(entry => formatReadValue(entry, key)).filter(Boolean).join(", ");
  if (value && typeof value === "object") return Object.entries(value)
    .filter(([name, entry]) => !HIDDEN_KEYS.test(name) && isPresent(entry))
    .map(([name, entry]) => formatLabel(name) + " · " + formatReadValue(entry, name)).join(" · ");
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
  const [multiline]=useState(()=>typeof value==="string" && value.length>75);
  if (Array.isArray(value)) {
    return (
      <div className={s.modalFieldGroup}>
        <label className={s.modalFieldLabel}>
          <span>{formatLabel(fieldKey)}</span>
          <textarea
            rows={Math.min(4, Math.max(2, value.length))}
            value={value.join("\n")}
            disabled={disabled}
            onChange={e=>onChange(e.target.value.split("\n"))}
            onBlur={e=>onChange(e.target.value.split("\n").map(line=>line.trim()).filter(Boolean))}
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
  const isLong = multiline || /summary|description|responsibilities|achievements|details|content/i.test(fieldKey);

  return (
    <div><label className={s.modalFieldLabel} data-missing={isMissingRequired ? "true" : undefined}>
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
    {isLong && /summary|description|responsibilities|achievements|details|content/i.test(fieldKey) &&
      <TextPolish value={strVal} disabled={disabled} apply={onChange}/>}
    </div>
  );
}

export function buildInitialItem(item, index) {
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

function builderUrl() {
  const current = new URLSearchParams(window.location.search);
  const params = new URLSearchParams();
  const templateId = resolveEnhancvTemplateId(current.get("template"), { strict: true });
  const template = RESUME_TEMPLATES.find(t => t.id === templateId);
  if (template) {
    params.set("template", template.id);
    if (template.type === "cv") params.set("kind", "cv");
  }
  const accent = current.get("accent");
  if (/^#[a-f0-9]{6}$/i.test(accent)) params.set("accent", accent);
  return "/candidate/resume" + (params.size ? "?" + params : "");
}

export default function DataApprovalModal({ proposals: items, setItems, saving, error, onApprove, onCancel, loadApproved }) {
  const router = useRouter();
  const dialog = useRef(null);
  const body = useRef(null);
  const target = useRef("");
  const lock = useRef(false);

  const [summary, setSummary] = useState(() => items.every(item => item.saved));
  const [details, setDetails] = useState(null);
  const [readError, setReadError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [seconds, setSeconds] = useState(null);
  const [savingKey, setSavingKey] = useState("");
  const [progressMsg, setProgressMsg] = useState("");
  const busy = saving || !!savingKey;
  const groups = groupSession(items, issueFor);
  const ready = groups.Ready;
  const failedRetryable = items.filter(
    item => !item.saved && !item.rejected && item.selected && item.saveError && !issueFor(item)
  );
  const allResolved =
    ready.length === 0 &&
    failedRetryable.length === 0 &&
    groups["Needs information"].length === 0;
  const saved = groups.Approved.length;
  const rejectedCount = groups.Rejected.length;
  const pending = items.length - saved - rejectedCount;
  const nameConflictItem = items.find(
    item =>
      !item.saved &&
      !item.rejected &&
      item.path === "personalInfo.fullName" &&
      item.oldValue &&
      item.proposedValue &&
      String(item.oldValue).trim().toLowerCase() !== String(item.proposedValue).trim().toLowerCase()
  );
  const counts = Object.entries(groups).map(([label, rows]) => rows.length + " " + label.toLowerCase()).join(" · ");
  const sections = SEVEN_SECTIONS.map(section => ({
    ...section, entries: items.filter(item => mapToSevenSection(item.path || item.section) === section.key),
  })).filter(section => section.entries.length);

  useEffect(() => {
    const node = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => {

      document.body.style.overflow = overflow;
      node.close();
    };
  }, []);

  useEffect(() => {
    if (!summary && !allResolved) return;
    let active = true;
    loadApproved().then(profile => {
      if (active) setDetails(getProfileCompletionDetails(profile));
    }).catch(() => {
      if (active) setReadError(true);
    });
    return () => { active = false; };
  }, [summary, allResolved, refresh, loadApproved]);

  useEffect(() => {
    if (seconds === null) return;
    if (seconds === 0) {
      router.push(builderUrl());
      return;
    }
    const timer = setTimeout(() => setSeconds(value => value === null ? null : value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, router]);

  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    const key = target.current;
    target.current = "";
    const card = key && document.getElementById(key);
    if (card) {
      card.scrollIntoView({block: "center"});
      card.querySelector("input:not([type=checkbox]),textarea,button")?.focus({preventScroll:true});
    } else dialog.current?.focus();
  }, [summary]);

  function switchView(showSummary, key = "") {
    if (lock.current) return;
    target.current = key;
    setDetails(null);
    setReadError(false);
    setSeconds(null);
    setSummary(showSummary);
  }

  function close() {
    if (busy || lock.current) return;
    if (!summary) switchView(true);
    else if (seconds !== null) setSeconds(null);
    else onCancel();
  }

  function update(item, patch) {
    setItems(previous => previous.map(row => row._uiKey === item._uiKey && !row.saved ? {...row, ...patch} : row));
  }

  async function approve(batch) {
    if (lock.current || busy || !batch.length) return;
    lock.current = true;
    setSavingKey(batch.length === 1 ? batch[0]._uiKey : "batch");
    setProgressMsg(batch.length > 1 ? `Saving 0 of ${batch.length} items…` : "Saving…");
    try {
      const ok = await onApprove(batch, (done, total) => {
        setProgressMsg(`Saving ${done} of ${total} items…`);
      });
      if (ok && (batch.length === pending || summary)) {
        setDetails(null);
        setReadError(false);
        setSummary(true);
        setRefresh(n => n + 1);
      }
    } finally {
      lock.current = false;
      setSavingKey("");
      setProgressMsg("");
    }
  }

  function renderCard(item) {
    const section = (item.path || item.section || "").split(".")[0];
    const field = item.fieldKey || item.path?.split(".").at(-1) || section;
    const label = formatLabel(field);
    const status = approvalStatus(item, issueFor);
    const issue = !item.saved && (item.saveError || issueFor(item));
    const skipped = status === "Skipped";
    const isRejected = status === "Rejected";
    const isConflict =
      !item.saved &&
      !isRejected &&
      ((item.saveError && /conflict/i.test(item.saveError)) ||
        (item.path === "personalInfo.fullName" &&
          item.oldValue &&
          item.proposedValue &&
          String(item.oldValue).trim().toLowerCase() !== String(item.proposedValue).trim().toLowerCase()));
    const readOnly = item.saved || isRejected || summary;
    const fixed = ["DELETE","REORDER"].includes(item.action);
    return (
      <article key={item._uiKey} id={item._uiKey} className={s.modalCard}
        data-selected={item.selected || undefined} data-saved={item.saved || undefined}>
        <div className={s.modalCardTop}>
          <label className={s.modalCardCheck}>
            {!summary && !item.saved && !isRejected && <input type="checkbox" checked={item.selected}
              disabled={busy} onChange={() => update(item,{selected: !item.selected})} />}
            <span>{label}</span>
          </label>
          <div className={s.modalCardActions}>
            {!summary && <span className={s.modalBadge} data-kind={item.saved ? "saved" : isRejected ? "needs" : issue ? "needs" : "ready"}>{status}</span>}
            {item.saved ? (
              <span className={s.modalSavedPill}><CheckCircle2 size={14}/> Saved</span>
            ) : isRejected ? (
              <>
                <span className={s.modalBadge} data-kind="needs">Rejected (Kept Existing)</span>
                <button type="button" className={s.modalCancelBtn} disabled={busy}
                  onClick={() => update(item, { rejected: false, selected: true, saveError: "" })}>Undo</button>
              </>
            ) : isConflict ? (
              <>
                <button type="button" className={s.modalCancelBtn} disabled={busy}
                  onClick={() => update(item, { rejected: true, selected: false, saveError: "" })}>
                  Keep Existing / Reject New
                </button>
                <button type="button" className={s.modalItemApproveBtn} disabled={busy || !!issueFor(item)}
                  onClick={() => approve([item])}>
                  Accept New
                </button>
                <button type="button" className={s.modalCancelBtn} disabled={busy}
                  onClick={() => {
                    if (summary) switchView(false, item._uiKey);
                    else {
                      update(item, { selected: true });
                      document.getElementById(item._uiKey)?.querySelector("input:not([type=checkbox]),textarea")?.focus();
                    }
                  }}>
                  Edit Manually
                </button>
              </>
            ) : <>
              {!summary && <button className={s.modalCancelBtn} disabled={busy}
                onClick={() => update(item,{selected: !item.selected})}>{skipped ? "Restore" : "Skip"}</button>}
              {summary && skipped ? <button className={s.modalCancelBtn} disabled={busy}
                onClick={() => update(item,{selected:true})}>Restore</button> :
                summary && status !== "Failed" ? <button className={s.modalItemApproveBtn} disabled={busy}
                  onClick={() => switchView(false,item._uiKey)}>Edit &amp; Approve</button> :
                !skipped && <button className={s.modalItemApproveBtn} disabled={busy || !!issueFor(item)}
                  onClick={() => approve([item])}>
                  {savingKey === item._uiKey ? "Saving…" : item.saveError ? "Retry" : "Approve"}
                </button>}
              {summary && status === "Failed" && <button className={s.modalCancelBtn} disabled={busy}
                onClick={() => switchView(false,item._uiKey)}>Edit &amp; Approve</button>}
            </>}
          </div>
        </div>
        {readOnly || fixed ? <p className={s.modalDeleteNote}>
          {item.action === "DELETE" ? "Removal · " : item.action === "REORDER" ? "Reorder · " : ""}
          {formatReadValue(item.proposedValue ?? item.oldValue,field)}
        </p> : <ModalFieldEditor fieldKey={field} value={item.proposedValue} oldValue={item.oldValue}
          required={REQUIRED_RECORD_FIELDS[section]} initialKeys={item._initialKeys} disabled={busy}
          onChange={proposedValue => update(item, {
            proposedValue, saveError:"",
            action:item.action === "NEEDS_CLARIFICATION" ? (item.recordId ? "UPDATE" : "ADD") : item.action,
          })}/>}
        {issue && <p className={s.modalItemIssue} role="status"><AlertCircle size={14}/> {label} · {issue}</p>}
      </article>
    );
  }

  const eligible = canContinue(details);
  return createPortal(
    <dialog ref={dialog} className={s.approvalDialog} aria-labelledby="approval-modal-title"
      onCancel={event => {event.preventDefault();close();}}
      onMouseDown={event => {if (event.target === event.currentTarget) close();}}>
      <div className={s.modalDialog} tabIndex={-1}>
        <header className={s.modalHeader}>
          <h2 id="approval-modal-title">{summary ? "Approval Summary & Remaining Options" : "Review & Approve Extracted Data"}</h2>
          <button className={s.modalCloseBtn} aria-label="Close modal" onClick={close} disabled={busy}><X size={18}/></button>
        </header>
        <div className={s.modalSubbar}>
          {!summary && <label className={s.modalSelectAll}>
            <input type="checkbox" checked={pending > 0 && !groups.Skipped.length} disabled={busy || !pending}
              onChange={event => {
                const selected = event.target.checked;
                setItems(previous => previous.map(row => row.saved ? row : {...row,selected}));
              }}/> Select All
          </label>}
          <span className={s.modalStats} role="status">{items.length} extracted · {counts}</span>
        </div>
        <div className={s.modalBody} ref={body}>
          {nameConflictItem && (
            <div
              role="alert"
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                background: "rgba(180, 83, 9, 0.1)",
                border: "1px solid rgba(180, 83, 9, 0.35)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 12,
                fontSize: 13,
              }}
            >
              <span>
                <strong>Identity conflict detected:</strong> Existing{" "}
                <em>{String(nameConflictItem.oldValue)}</em> vs incoming{" "}
                <em>{String(nameConflictItem.proposedValue)}</em>. Review all incoming items before saving.
              </span>
              <button
                type="button"
                className={s.modalCancelBtn}
                disabled={busy}
                onClick={() => {
                  setItems(previous =>
                    previous.map(row =>
                      row.saved ? row : { ...row, rejected: true, selected: false, saveError: "" }
                    )
                  );
                  setSummary(true);
                  setRefresh(n => n + 1);
                }}
              >
                Reject Entire Conflicting Batch
              </button>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {saved > 0 && <div className={s.approvalNotice} role="status">
            Your Master Profile has been updated successfully. {saved} saved · {pending} remaining
          </div>}
          {summary ? <>
            {readError ? <div role="alert">Could not verify your saved profile. <button className={s.modalCancelBtn}
              onClick={() => {setReadError(false);setRefresh(n => n+1);}}>Retry loading</button></div>
              : !details ? <RoyalLoader label="Checking your saved Master Profile…"/> :
              <section className={s.approvalProgress}>
                <strong>Master Profile · {details.percentage}% complete</strong>
                <progress aria-label="Master Profile completion" max="100" value={details.percentage}/>
                {!eligible && <p>50% required for Resume Builder. Missing information includes {details.incompleteSections.map(row => row.label).join(", ")}.</p>}
              </section>}
            <section className={s.modalSection}><h3>Approved &amp; Saved ({saved})</h3>
              {groups.Approved.map(renderCard)}
            </section>
            <h3>Remaining Options ({pending})</h3>
            {Object.entries(groups).map(([name,rows]) => name !== "Approved" && rows.length > 0 &&
              <section className={s.modalSection} key={name}><h4>{name} ({rows.length})</h4>{rows.map(renderCard)}</section>)}
          </> : sections.map(section => {
            const skills = section.key === "skills" ? section.entries.filter(row => ready.includes(row)) : [];
            return <section key={section.key} className={s.modalSection}>
              <div className={s.modalSectionHead}><h3>{section.title}</h3>
                {skills.length > 1 && <button className={s.modalMiniApproveBtn} disabled={busy}
                  onClick={() => approve(skills)}>Approve All Skills ({skills.length})</button>}
              </div>
              <div className={s.modalSectionList}>{section.entries.map(renderCard)}</div>
            </section>;
          })}
        </div>
        <footer className={s.modalFooter}>
          {progressMsg && busy && (
            <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--accent-primary)", marginBottom: 6 }} role="status">
              {progressMsg}
            </div>
          )}
          {summary ? <div className={s.approvalActions}>
            {failedRetryable.length > 1 && (
              <button
                type="button"
                className={s.modalApproveBtn}
                disabled={busy}
                onClick={() => approve(failedRetryable)}
              >
                {busy ? <LoaderCircle size={16} className={s.spin}/> : <Check size={16}/>} Retry All Failed ({failedRetryable.length})
              </button>
            )}
            {seconds !== null && <RoyalLoader label="Opening Resume Builder with your saved profile…" progress={(3-seconds)*100/3}/>}
            <button className={s.modalCancelBtn} disabled={busy} onClick={() => switchView(false)}>Go Back to Review</button>
            <button className={s.modalCancelBtn} disabled={busy} onClick={onCancel}>{eligible ? "Stay on Dashboard" : "Back to Dashboard"}</button>
            {eligible ? seconds === null ?
              <button className={s.modalApproveBtn} disabled={busy} onClick={() => setSeconds(3)}>Continue to Resume Builder →</button>
              : <>
                <button className={s.modalCancelBtn} onClick={() => setSeconds(null)}>Cancel countdown ({seconds}s)</button>
                <button className={s.modalApproveBtn} onClick={() => setSeconds(0)}>Continue now</button>
              </> : <button className={s.modalApproveBtn} disabled={busy || !details}
                onClick={() => pending ? switchView(false,items.find(row => !row.saved)._uiKey) : router.push("/candidate/profile?mode=manual")}>Finish Remaining Items</button>}
          </div> : <div className={s.modalFooterRow}>
            <span className={s.modalFooterHint}>{saved} saved · {pending} remaining</span>
            <div className={s.modalFooterBtns}>
              <button className={s.modalCancelBtn} disabled={busy} onClick={close}>Cancel</button>
              {failedRetryable.length > 1 && (
                <button className={s.modalApproveBtn} disabled={busy} onClick={() => approve(failedRetryable)}>
                  {busy ? <LoaderCircle size={16} className={s.spin}/> : <Check size={16}/>} Retry All Failed ({failedRetryable.length})
                </button>
              )}
              {allResolved ? (
                eligible ? (
                  seconds === null ? (
                    <button type="button" className={s.modalApproveBtn} disabled={busy} onClick={() => setSeconds(3)}>
                      Continue to Resume Builder →
                    </button>
                  ) : (
                    <>
                      <button type="button" className={s.modalCancelBtn} onClick={() => setSeconds(null)}>
                        Cancel ({seconds}s)
                      </button>
                      <button type="button" className={s.modalApproveBtn} onClick={() => setSeconds(0)}>
                        Continue now →
                      </button>
                    </>
                  )
                ) : (
                  <button
                    type="button"
                    className={s.modalApproveBtn}
                    disabled={busy}
                    onClick={() => router.push("/candidate/profile?mode=manual")}
                  >
                    Complete Master Profile →
                  </button>
                )
              ) : (
                <button className={s.modalApproveBtn} disabled={busy || !ready.length} onClick={() => approve(ready)}>
                  {busy ? <LoaderCircle size={16} className={s.spin}/> : <Check size={16}/>} Approve All ({ready.length})
                </button>
              )}
            </div>
          </div>}
        </footer>
      </div>
    </dialog>,document.body);
}
