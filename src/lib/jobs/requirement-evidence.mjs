import { z } from "zod";

const requirementKeys = ["mandatorySkills","preferredSkills","qualifications","certifications","languages",
  "workAuthorization","responsibilities","minimumMonths","maximumMonths"];
const mandatory = /\b(?:must|required|mandatory|minimum|at least|essential|prerequisite)\b/i;
const preferred = /\b(?:preferred|desirable|optional|bonus|nice to have|advantageous|not required|not mandatory|not essential|does not require)\b/i;
const experience = /(?:(?:minimum(?: of)?|at least|between)\s+)?(\d{1,2}(?:\.\d+)?)\s*(?:[-–—]|to|and)\s*(\d{1,2}(?:\.\d+)?)\s+(years?|months?)\s+(?:of\s+)?(?:(?:relevant|professional|work)\s+)?experience\b|\b(\d{1,2}(?:\.\d+)?)\s*\+?\s*(years?|months?)\s+(?:of\s+)?(?:(?:relevant|professional|work)\s+)?experience\b/i;

const clean = value => value.trim().replace(/\s+/g," ");
const exact = (source,fragment) => clean(source).toLowerCase().includes(clean(fragment).toLowerCase());
const hasValue = (source,value) => {
  const text = clean(source).toLowerCase();
  const term = clean(value).toLowerCase();
  if (!term) return false;
  const word = /[\p{L}\p{N}+#]/u;
  for (let index = text.indexOf(term); index>=0; index = text.indexOf(term,index+term.length)) {
    if (!word.test(text[index-1] || "") && !word.test(text[index+term.length] || "")) return true;
  }
  return false;
};
const duration = (value,unit) => Number(value) * (/^year/i.test(unit) ? 12 : 1);
const safeDuration = value => Number.isInteger(value) && value>=0 && value<=720;

export const requirementProposalSchema = z.object({
  findings:z.array(z.object({
    field:z.enum(requirementKeys),
    value:z.string().trim().min(1).max(100),
    quote:z.string().trim().min(5).max(420),
  }).strict()).max(45),
}).strict();

export function documentedRequirements(text) {
  const clauses = String(text || "").replace(/<\/?(?:li|div|br|p|h[1-6])\b[^>]*>/gi,"\n")
    .replace(/<[^>]+>/g," ").split(/\n+|;|(?<=[.!?])\s+(?=[A-Z0-9])/).map(clean).filter(Boolean);
  const findings = [];
  for (const quote of clauses) {
    if (quote.length>420) continue;
    const optional = preferred.test(quote);
    const explicit = mandatory.test(quote) && !optional;
    const range = explicit && !/\b(?:or|either|up to|no more than)\b/i.test(quote) && quote.match(experience);
    if (range) {
      const min = duration(range[1] || range[4],range[3] || range[5]);
      const max = range[2] ? duration(range[2],range[3]) : null;
      if (safeDuration(min) && (max===null || (safeDuration(max) && max>=min))) {
        findings.push({field:"minimumMonths",value:String(min),quote});
        if (max!==null) findings.push({field:"maximumMonths",value:String(max),quote});
      }
    }
    const list = quote.match(/^(required skills|mandatory skills|preferred skills|required certifications|mandatory certifications|required qualifications|mandatory qualifications)\s*:\s*(.+)$/i);
    if (!list || /\b(?:or|either|equivalent|etc)\b/i.test(list[2])) continue;
    const key = list[1].toLowerCase().split(" ").at(-1);
    const field = key==="skills" ? (optional ? "preferredSkills" : "mandatorySkills") : key;
    if (field!=="preferredSkills" && !explicit) continue;
    for (const value of list[2].replace(/[.!?]$/,"").split(/\s*,\s*|\s+and\s+/i).map(clean)) {
      if (value && value.length<=100) findings.push({field,value,quote});
    }
  }
  return findings;
}

export function groupRequirementFindings(findings) {
  const requirements = {};
  for (const {field,value} of findings) {
    if (field==="minimumMonths") requirements[field] = Math.max(requirements[field] ?? 0,Number(value));
    else if (field==="maximumMonths") requirements[field] = Math.min(requirements[field] ?? 720,Number(value));
    else {
      const values = requirements[field] ??= [];
      if (values.length<25 && !values.some(saved => saved.toLowerCase()===value.toLowerCase())) values.push(value);
    }
  }
  if (requirements.maximumMonths<requirements.minimumMonths) {
    delete requirements.maximumMonths;
    delete requirements.minimumMonths;
    requirements.requiresReview = true;
  }
  return requirements;
}

export function validatedRequirementProposals(source,proposals) {
  const documented = documentedRequirements(source);
  return proposals.filter(({field,value,quote}) => {
    if (!exact(source,quote)) return false;
    if (field.endsWith("Months")) return documented.some(item => item.field===field && item.value===value && exact(quote,item.quote));
    if (!hasValue(quote,value)) return false;
    if (field==="responsibilities") return true;
    if (field==="preferredSkills") return preferred.test(quote);
    return mandatory.test(quote) && !preferred.test(quote) && !/\b(?:or|either|equivalent|waived)\b/i.test(quote);
  });
}
