import { cleanEdit } from "./editSafety.mjs";

const units = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const words = new RegExp("\\b(" + tens.join("|") + ")(?:[- ](" + units.slice(1,10).join("|") + "))?\\b|\\b(" + units.join("|") + ")\\b","gi");
const powers = {hundred:2, thousand:3, lakh:5, lac:5, million:6, crore:7, billion:9};

// Compare exact decimal amounts, including shared units in ₹15–18 lakh.
// Never convert a large identifier or amount through a floating-point number.
export function quantities(text) {
  const normalized = text.toLowerCase()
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
  // Clauses can move across units, but keep percentages, salary bounds
  // and other values in order relative to others of the same kind.
  const kind = value => value.currency || value.percent || "count";
  values.sort((a,b)=>kind(a).localeCompare(kind(b)));
  return values.map(({currency,amount,scale,percent})=>{
    const [whole,fraction=""]=amount.replaceAll(",","").split(".");
    const digits=whole+fraction;
    const point=whole.length+(powers[scale]||0);
    const integer=digits.padEnd(point,"0").slice(0,point);
    return currency+integer+"."+digits.slice(point).replace(/0+$/,"")+(percent||"");
  });
}

function sameNumbers(source,result) {
  return JSON.stringify(quantities(source)) === JSON.stringify(quantities(result));
}

function phrases(text) {
  const tokens=text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
  return tokens.map((word,i)=>word+" "+(tokens[i+1]||""));
}

export function meaningful(source,result) {
  const before=phrases(source), after=new Set(phrases(result));
  return before.filter(pair=>!after.has(pair)).length >= Math.max(1,Math.ceil(before.length*0.15));
}

const protectedTerms = /\b(?:[A-Z][a-z]+(?:[A-Z][a-z]+)+|[A-Z][A-Z0-9+#]{1,}|(?:Jan(?:uary)?|Feb(?:ruary)?|March|April|May|June|July|August|September|October|November|December)\s+\d{4}|[A-Z][a-z]+(?: [A-Z][a-z]+)+)\b/g;

function retained(source,result) {
  const lower=result.toLowerCase();
  // Preserve dates even when a leading preposition changes ("In April" → "Since April").
  const text=source.replace(/\b(?:In|At|From|Since|During|With|By|For|After|Before|Through|My|As|The) (?=[A-Z])/g,"");
  const terms=text.match(protectedTerms)||[];
  const skills=source.match(/\b(?:[A-Z][a-z]+(?:\.js)?|[A-Z]\+\+|C#)(?=,| and [A-Z])/g)||[];
  return [...terms,...skills].every(term=>lower.includes(term.toLowerCase()));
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
    if (!cleaned || !retained(source,cleaned) || !retained(cleaned,source)) {
      error="The rewrite changed or omitted details. Your original is unchanged. Please retry.";
    } else if (!meaningful(source,cleaned)) {
      error="No meaningful rewrite was available. Your original is unchanged. Try another provider or retry.";
    } else {
      return {...response,text:cleaned};
    }
  }
  return {error};
}
