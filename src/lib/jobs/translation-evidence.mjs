import { vacancyLanguage } from "./job-language.mjs";

// Each marker is tied to a single occurrence in a single source field.
const prefix = "ZXQ";
const suffix = "QXZ";
const marker = /ZXQ\s*([A-Z]{3})\s*QXZ/gi;
const currency = String.raw`(?:\p{Sc}|(?:EUR|USD|INR|GBP|SEK|CAD|CHF|PLN|AUD)\b)`;
const numeric = String.raw`(?:${currency}\s*)?\p{Nd}+(?:[.,:/–—-]\p{Nd}+|[\u00a0\u202f ]\p{Nd}{3}\b)*(?:\s*(?:%|${currency})|[+])?`;
const identifiers = String.raw`(?<![\p{L}\p{N}_])[A-Z]{2,}[A-Z0-9_]*(?:[-./+][A-Z0-9_]+)*(?![\p{L}\p{N}_])`;
const technical = String.raw`(?<![\p{L}\p{N}])(?:C\+\+|C#|\.NET|Node\.js|React\.js)(?![\p{L}\p{N}])`;
const urls = String.raw`https?://[^\s<>"”»]+[^\s<>"”».,;:!?)]`;
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

export function protectTranslationField(text, protectedTerms = [], glossary = {}) {
  if (text.toUpperCase().includes(prefix)) return null;
  const names = [...new Set([...protectedTerms,...Object.keys(glossary)].map(term => String(term || "").trim()).filter(term => term.length >= 2))]
    .sort((a,b) => b.length-a.length).map(term => String.raw`(?<![\p{L}\p{M}\p{N}])`+escape(term)+String.raw`(?![\p{L}\p{M}\p{N}])`);
  const spans = new RegExp([urls,...names,technical,identifiers,numeric].join("|"),"gu");
  const values = [];
  const source = text.replace(spans,value => {
    const id = values.length;
    values.push(Object.hasOwn(glossary,value) ? glossary[value] : value);
    return prefix + [Math.floor(id/676),Math.floor(id/26)%26,id%26].map(digit => String.fromCharCode(65+digit)).join("") + suffix;
  });
  return {
    text:source,
    restore(output) {
      let index = 0;
      let valid = true;
      const translated = output.replace(marker,(_match,id) => {
        const actual = [...id.toUpperCase()].reduce((total,letter) => total*26+letter.charCodeAt(0)-65,0);
        if (actual !== index || index >= values.length) valid = false;
        return values[index++] || "";
      });
      return valid && index === values.length && !translated.toUpperCase().includes(prefix) ? translated : null;
    },
  };
}

export function factualTokens(text) {
  return [...String(text).matchAll(new RegExp([urls,numeric].join("|"),"gu"))].map(match => match[0]).sort();
}

// Reject wrong-script model output even when it copied every numeric marker.
export function looksLikeEnglishTranslation(text) {
  const plain = String(text || "").replace(marker," ");
  const letters = plain.match(/\p{L}/gu) || [];
  const latin = plain.match(/\p{Script=Latin}/gu) || [];
  const language = vacancyLanguage(null,plain);
  return latin.length >= 3 && latin.length >= letters.length*.95 && (!language || language === "en");
}
