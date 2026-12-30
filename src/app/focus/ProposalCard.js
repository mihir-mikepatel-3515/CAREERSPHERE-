import { REQUIRED_RECORD_FIELDS } from "@/lib/profileManager";
import { educationIssue } from "@/lib/approvalSession.mjs";
import s from "./Focus.module.css";

const actions = { ADD: "Add", UPDATE: "Update", REPLACE: "Replace", DELETE: "Remove", MERGE: "Merge", REORDER: "Reorder", NEEDS_CLARIFICATION: "Needs review" };
const hidden = /^(id|uuid|createdAt|updatedAt|isDeleted|deletedAt|source|includeInResume|order|sortOrder|metadata|confidence|__proto__|constructor|prototype)$|Id$|^_/;
const names = { personalInfo: "Personal Information", degreeName: "Degree", institutionName: "Institution", skillName: "Skill", url: "URL", isCurrent: "Current position" };
function label(key) {
  return names[key] || key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}
function present(value) {
  return value != null && String(value).trim() !== "";
}
function display(value, field) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (/date/i.test(field) && /^\d{4}-\d\d(-\d\d)?$/.test(value)) {
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) return date.toLocaleDateString("en-US", { year:"numeric", month:"long", timeZone:"UTC", day: value.length === 10 ? "numeric" : undefined });
  }
  return String(value ?? "");
}
function Values({ value, old, field, edit, update, required = [] }) {
  if (Array.isArray(value)) return <ul>{value.map((entry, index) => (
    <li key={index}><Values field={field} value={entry} old={old?.[index]} edit={edit}
      update={next => update(value.map((v,i) => i === index ? next : v))} /></li>
  ))}</ul>;
  if (value && typeof value === "object") {
    const keys = [...new Set([...Object.keys(value), ...required])];
    return <div className={s.proposalFields}>{keys.filter(key => !hidden.test(key) && (present(value[key]) || edit && required.includes(key))).map(key => (
      <Values key={key} field={key} value={value[key]} old={old?.[key]} edit={edit}
        update={next => update({ ...value, [key]: next })} />
    ))}</div>;
  }
  const changed = present(old) && typeof old !== "object" && String(old).trim().toLowerCase() !== String(value).trim().toLowerCase();
  if (edit) return <label>{label(field)}
    {typeof value === "boolean" ? <input type="checkbox" checked={value} onChange={e => update(e.target.checked)} /> :
      <textarea rows={String(value || "").length > 80 ? 4 : 1} value={value ?? ""} onChange={e => update(e.target.value)} />}
  </label>;
  return <div><strong>{label(field)}</strong>{" "}
    {changed && <><span>Current · {display(old,field)}</span><br />Proposed · </>}
    {display(value,field)}
  </div>;
}

const FRIENDLY_REQUIRED = {
  company: "the company name",
  jobTitle: "the job title",
  institution: "the institution name",
  degree: "the degree or qualification",
  skillName: "the skill name",
  projectName: "the project name",
  description: "a description",
  certificateName: "the certification name",
  issuingOrganization: "the issuing organization",
  language: "the language",
  title: "the title",
  organization: "the organization",
};

export function issueFor(item) {
  const section = item.path?.split(".")[0] || item.section;
  if (item.action === "DELETE" || item.action === "REORDER") return "";
  const value = item.proposedValue;
  if (section==="education") {
    const issue = educationIssue(value);
    if (issue || item.action!=="NEEDS_CLARIFICATION") return issue;
  }
  const required = REQUIRED_RECORD_FIELDS[section] || [];
  if (required.length && value && typeof value === "object" && !Array.isArray(value)) {
    const missing = required.filter((key) => !present(value[key]));
    if (missing.length > 0) {
      return `Please enter ${FRIENDLY_REQUIRED[missing[0]] || label(missing[0]).toLowerCase()}.`;
    }
  }
  if (!present(value) || item.action === "NEEDS_CLARIFICATION") {
    return "Please complete the required details before approval.";
  }
  const email = item.path === "personalInfo.email" ? value : value?.email;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Please enter a valid email address.";
  const phone = item.path === "personalInfo.mobile" ? value : value?.mobile;
  if ((phone && !/^\+?[\d ()-]+$/.test(phone)) || (phone && !/^\d{7,15}$/.test(String(phone).replace(/\D/g, "")))) {
    return "Please enter a valid phone number.";
  }
  if (value?.startDate && value.endDate && Date.parse(value.startDate) > Date.parse(value.endDate)) {
    return "End date cannot be earlier than start date.";
  }
  return "";
}

export default function ProposalCard({ item, editing, value, setValue, edit, cancel, save, approve, reject }) {
  const field = item.path || item.section || item.field || "information";
  const section = field.split(".")[0];
  const removing = item.action === "DELETE";
  const issue = issueFor(item);
  return <article className={s.proposal}>
    <div className={s.row}>
      <strong>{label(section)} — {actions[item.operation || item.action] || "Review"}</strong>
      {editing ? <>
        <button type="button" onClick={save}>Save edit</button>
        <button type="button" onClick={cancel}>Cancel</button>
      </> : <>
        <button type="button" disabled={!!issue} onClick={approve}>Approve</button>
        {!removing && item.action !== "REORDER" && <button type="button" onClick={edit}>Edit</button>}
        <button type="button" onClick={reject}>Reject</button>
      </>}
    </div>
    <Values field={field.split(".").at(-1)} value={editing ? value : removing ? item.oldValue || item.proposedValue : item.proposedValue}
      old={removing ? undefined : item.oldValue} edit={editing} update={setValue} required={REQUIRED_RECORD_FIELDS[section]} />
    {removing && <small>Removal requested. Approve to remove this entry.</small>}
    {issue && <p role="status">{issue}</p>}
  </article>;
}
