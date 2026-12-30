import { cleanEdit } from "./editSafety.mjs";

const units = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const words = new RegExp("\\b(" + tens.join("|") + ")(?:[- ](" + units.slice(1,10).join("|") + "))?\\b|\\b(" + units.join("|") + ")\\b","gi");
const powers = {hundred:2, thousand:3, lakh:5, lac:5, million:6, crore:7, billion:9};

// Strip idiomatic uses of "one" ("one of", "no one", etc.) so valid paraphrases
// like "one of my strengths" -> "a key strength" are not falsely rejected as a dropped count.
const idiomaticOne = /\b(?:no|every|some|any|this|that|which|another|the|each)\s+one\b|\bone\s+(?:of|another|by\s+one)\b/gi;

// Compare exact decimal amounts, including shared units in ₹15–18 lakh.
// Never convert a large identifier or amount through a floating-point number.
export function quantities(text) {
  const normalized = String(text || "").toLowerCase()
    .replace(idiomaticOne, " ")
    .replace(words, (_,t,u,n)=>n ? units.indexOf(n) : (tens.indexOf(t)+2)*10+(u ? units.indexOf(u) : 0))
    .replace(/\b(?:inr|rs\.?|rupees?)\s*(?=\d)/g,"₹")
    .replace(/\bper\s*cent\b/g,"%")
    .replace(/(\d)\s*(?:–|—|-|to\b)\s*(?=[₹$€£]?\s*\d)/g,"$1~");
  const values = [];
  const pattern = /(?:([₹$€£])\s*)?([+-]?\d+(?:,\d+)*(?:\.\d+)?)(?:\s*(hundred|thousand|lakh|lac|million|crore|billion)s?\b)?(?:\s*(%))?/g;
  let end = 0;
  for (const m of normalized.matchAll(pattern)) {
    const entry = {currency:m[1]||"", amount:m[2], scale:m[3], percent:m[4]};
    if (normalized.slice(end,m.index)==="~" && values.length) {
      const previous=values.at(-1);
      entry.currency ||= previous.currency;
      previous.scale ||= entry.scale;
      previous.percent ||= entry.percent;
    }
    values.push(entry);
    end=m.index+m[0].length;
  }
  // Format deterministically and sort as a multiset so valid clause reordering
  // (e.g. moving "3 years" after "2021") passes while any changed/missing/added number fails.
  const formatted = values.map(({currency,amount,scale,percent})=>{
    const [whole,fraction=""]=amount.replaceAll(",","").split(".");
    const digits=whole+fraction;
    const point=whole.length+(powers[scale]||0);
    const integer=digits.padEnd(point,"0").slice(0,point);
    return currency+integer+"."+digits.slice(point).replace(/0+$/,"")+(percent||"");
  });
  formatted.sort();
  return formatted;
}

function sameNumbers(source,result) {
  return JSON.stringify(quantities(source)) === JSON.stringify(quantities(result));
}

function phrases(text) {
  const tokens=String(text || "").toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
  return tokens.map((word,i)=>word+" "+(tokens[i+1]||""));
}

export function meaningful(source,result) {
  const before=phrases(source), after=new Set(phrases(result));
  return before.filter(pair=>!after.has(pair)).length >= Math.max(1,Math.ceil(before.length*0.15));
}

// Common capitalized sentence-starters and non-entity prose words that AI paraphrases
// routinely introduce or drop without changing any factual detail.
const LEADING_PROSE_WORDS = new Set([
  "in","at","from","since","during","with","by","for","after","before","through","my","as","the",
  "this","these","that","those","our","their","his","her","its","your","while","when","where",
  "upon","across","under","over","within","including","additionally","furthermore","moreover",
  "overall","currently","previously","originally","recently","successfully","effectively",
  "actively","directly","closely","also","both","each","every","all","other","more","most",
  "using","leveraging","applying","bringing","holding","combining","throughout","following",
  "building","demonstrating","supporting","managing","leading","driving","delivering","proven",
  "results","strong","solid","dedicated","motivated","experienced","detail","skilled","core",
  "key","professional","career","work","academic","technical","soft","primary","main","summary",
  "profile","objective","about","contact","skills","experience","education","projects",
  "achievements","certifications","languages","hobbies","interests","references","i","we",
]);

const MONTH_MAP = {
  jan: "january", january: "january",
  feb: "february", february: "february",
  mar: "march", march: "march",
  apr: "april", april: "april",
  may: "may",
  jun: "june", june: "june",
  jul: "july", july: "july",
  aug: "august", august: "august",
  sep: "september", sept: "september", september: "september",
  oct: "october", october: "october",
  nov: "november", november: "november",
  dec: "december", december: "december",
};

const DATE_PATTERN = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})\b/gi;
const ACRONYM_PATTERN = /\b[A-Z][A-Z0-9+#]{1,}\b/g;
const CAMEL_PATTERN = /\b[A-Z][a-z]+(?:[A-Z][a-z]+)+\b/g;
const MULTI_CAP_PATTERN = /\b[A-Z][a-z]+(?: [A-Z][a-z]+)+\b/g;

function normalizeDates(text) {
  return [...String(text || "").matchAll(DATE_PATTERN)].map(
    (m) => `${MONTH_MAP[m[1].toLowerCase()] || m[1].toLowerCase()} ${m[2]}`
  );
}

function stripLeadingProse(phrase) {
  const words = phrase.split(/\s+/);
  let i = 0;
  while (i < words.length && LEADING_PROSE_WORDS.has(words[i].toLowerCase())) {
    i += 1;
  }
  return words.slice(i).join(" ");
}

function isCapitalizedSkillList(source) {
  return source.match(/\b(?:[A-Z][a-z]+(?:\.js)?|[A-Z]\+\+|C#)(?=,| and [A-Z])/g) || [];
}

/**
 * Forward check: every factual date, acronym, camelCase tech term, multi-word
 * proper noun, and listed skill from `source` must still appear in `result`.
 */
function retainedFromSource(source, result) {
  const lower = result.toLowerCase();
  const resultDates = new Set(normalizeDates(result));

  for (const date of normalizeDates(source)) {
    if (!resultDates.has(date)) return false;
  }

  for (const term of source.match(ACRONYM_PATTERN) || []) {
    if (!lower.includes(term.toLowerCase())) return false;
  }

  for (const term of source.match(CAMEL_PATTERN) || []) {
    if (!lower.includes(term.toLowerCase())) return false;
  }

  for (const rawPhrase of source.match(MULTI_CAP_PATTERN) || []) {
    const trimmed = stripLeadingProse(rawPhrase);
    if (!trimmed) continue;
    // Skip month-year already validated above and single trailing prose words.
    if (!trimmed.includes(" ") && LEADING_PROSE_WORDS.has(trimmed.toLowerCase())) continue;
    if (!lower.includes(trimmed.toLowerCase())) return false;
  }

  for (const skill of isCapitalizedSkillList(source)) {
    if (LEADING_PROSE_WORDS.has(skill.toLowerCase())) continue;
    if (!lower.includes(skill.toLowerCase())) return false;
  }

  return true;
}

/**
 * Reverse check: block newly invented dates, acronyms, camelCase terms, and
 * multi-word proper nouns whose non-prose words do not exist in `source`.
 */
function noInventedFacts(source, result) {
  const sourceLower = source.toLowerCase();
  const sourceWords = new Set(sourceLower.match(/[\p{L}\p{N}]+/gu) || []);
  const sourceDates = new Set(normalizeDates(source));

  for (const date of normalizeDates(result)) {
    if (!sourceDates.has(date)) return false;
  }

  for (const term of result.match(ACRONYM_PATTERN) || []) {
    if (!sourceLower.includes(term.toLowerCase())) return false;
  }

  for (const term of result.match(CAMEL_PATTERN) || []) {
    if (!sourceLower.includes(term.toLowerCase())) return false;
  }

  for (const rawPhrase of result.match(MULTI_CAP_PATTERN) || []) {
    const trimmed = stripLeadingProse(rawPhrase);
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    // Allow rephrased combinations of known words/skills ("Using Power BI", "Business Analytics"),
    // while strictly blocking invented organizations/places/degrees ("Harvard University", "Another Media").
    const unknown = parts.filter((w) => {
      const lw = w.toLowerCase();
      return !LEADING_PROSE_WORDS.has(lw) && !sourceWords.has(lw);
    });
    if (unknown.length > 0 && parts.length >= 2) return false;
    if (unknown.length > 0 && !sourceLower.includes(trimmed.toLowerCase())) return false;
  }

  return true;
}

export async function improvePassage(source, generate) {
  let error;
  for (let attempt=0;attempt<2;attempt++) {
    const response=await generate(attempt);
    // The rules adapter expects structured resume facts and can return a
    // generic instruction for free-form input. It is not an AI paraphrase.
    if (response.provider==="rules") {
      return {error:"AI rewriting is unavailable. Your original is unchanged. Select a writing provider or retry."};
    }
    const cleaned=cleanEdit(response.text,source,sameNumbers);
    if (!cleaned || !retainedFromSource(source,cleaned) || !noInventedFacts(source,cleaned)) {
      error="The rewrite changed or omitted details. Your original is unchanged. Please retry.";
    } else if (!meaningful(source,cleaned)) {
      error="No meaningful rewrite was available. Your original is unchanged. Try another provider or retry.";
    } else {
      return {...response,text:cleaned};
    }
  }
  return {error};
}
