export const groups = ["Approved", "Ready", "Needs information", "Failed", "Skipped", "Rejected"];

export function approvalStatus(item, issueFor) {
  if (item.saved) return "Approved";
  if (item.rejected) return "Rejected";
  if (!item.selected) return "Skipped";
  if (identityChange(item) || item.requiresReview) return "Needs information";
  if (item.saveError) return "Failed";
  return issueFor(item) ? "Needs information" : "Ready";
}

export function groupSession(items, issueFor) {
  const result = Object.fromEntries(groups.map(group => [group, []]));
  for (const item of items) result[approvalStatus(item, issueFor)].push(item);
  return result;
}

import { PROFILE_UNLOCK_THRESHOLD } from "./profileProgress.mjs";

export function canContinue(details) {
  return Number.isFinite(details?.percentage) && details.percentage >= PROFILE_UNLOCK_THRESHOLD;
}

export function identityChange(item) {
  return !item.saved && !item.rejected && ["personalInfo.fullName","personalInfo.email"].includes(item.path)
    && Boolean(item.oldValue) && String(item.oldValue).trim().toLowerCase() !== String(item.proposedValue).trim().toLowerCase();
}

export function normalizeEducation(item) {
  if ((item.path || item.section)?.split(".")[0] !== "education" || !item.proposedValue ||
      typeof item.proposedValue !== "object" || item.action === "DELETE") return item;
  const value = {...item.proposedValue};
  for (const [key, aliases] of Object.entries({
    degree:["degreeName","qualification"], institution:["institutionName","university","college"],
    startDate:["startYear","fromYear"], endDate:["endYear","graduationYear","toYear"]
  })) {
    for (const alias of aliases) {
      if (!String(value[key] ?? "").trim() && value[alias]) value[key] = String(value[alias]);
      if (String(value[alias]) === String(value[key])) delete value[alias];
    }
  }
  for (const key of ["duration","dateRange","startDate","endDate"]) {
    const range = /^(\d{4})\s*(?:[-–—]|to)\s*(\d{4}|present|ongoing)$/i.exec(String(value[key] || "").trim());
    if (range && (!value.startDate || key==="startDate" || String(value.startDate)===range[1]) &&
        (!value.endDate || key==="endDate" || String(value.endDate)===range[2])) {
      delete value[key];
      [value.startDate,value.endDate] = range.slice(1);
    }
  }
  for (const key of ["startDate","endDate"]) if (value[key] != null) value[key] = String(value[key]).trim();
  return {...item, proposedValue:value, action:item.action==="NEEDS_CLARIFICATION" && !item.recordId && !item.oldValue && !item.requiresReview && !/exact name or title|source before saving|matching existing record/i.test(item.question || "") ? "ADD" : item.action};
}

function dateBound(text, end) {
  if (!text || (end && /^(present|ongoing|current|pursuing)$/i.test(text))) return null;
  const normalized = text.replace(/^(\d{1,2})[/-](\d{4})$/, "$2-$1");
  const match = /^(\d{4})(?:[/-](\d{1,2})(?:[/-](\d{1,2}))?)?$/.exec(normalized);
  if (!match) {
    if (/^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?) \d{4}$/i.test(text)) {
      const month = new Date("1 "+text+" UTC").getUTCMonth()+1;
      return dateBound(text.slice(-4)+"-"+month,end);
    }
    return NaN;
  }
  const year = Number(match[1]), month = Number(match[2] ?? (end ? 12 : 1));
  const last = new Date(Date.UTC(year,month,0)).getUTCDate();
  const day = Number(match[3] ?? (end ? last : 1));
  return year >= 1000 && month >= 1 && month <= 12 && day >= 1 && day <= last ? Date.UTC(year,month-1,day) : NaN;
}

export function educationIssue(value) {
  if (!value?.degree?.trim?.()) return "Please enter the degree.";
  if (!value.institution?.trim?.()) return "Please enter the institution.";
  const start = dateBound(value.startDate,false), end = dateBound(value.endDate,true);
  if (Number.isNaN(start)) return "Invalid start date. Use YYYY, MM/YYYY or YYYY-MM-DD.";
  if (Number.isNaN(end)) return "Invalid end date. Use YYYY, MM/YYYY, YYYY-MM-DD or Present.";
  return start !== null && end !== null && end < start ? "End date cannot be earlier than start date." : "";
}
