import { personalKey, personalPath } from "../../approvalFields.mjs";
import { recordFields } from "./recordFields.mjs";
import { createEmptyMasterProfile } from "../../masterProfileSchema.js";

const { personalInfo, careerPreferences } = createEmptyMasterProfile();
const human = (key) => key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
const label = (key) => human(key).replace(/^./, (s) => s.toUpperCase());
const split = (value) => value.split(/\s*(?:,|\band\b|\|)\s*/i).filter(Boolean);
const aliases = {
  name: "fullName",
  phone: "mobile",
  summary: "professionalSummary",
  headline: "professionalHeadline",
  salary: "expectedSalary",
  "target role": "targetJobTitles",
  "job preference": "targetJobTitles",
  skills: "technicalSkills",
  training: "internshipsTraining",
  internships: "internshipsTraining",
  leadership: "managementLeadership",
  "career gap": "careerGapsTransitions",
  transition: "careerGapsTransitions",
};
const fields = [
  ...Object.keys(personalInfo),
  ...Object.keys(careerPreferences),
  "professionalSummary",
  "professionalHeadline",
  ...Object.keys(recordFields),
];
const byName = new Map(
  fields.flatMap((key) => [
    [key.toLowerCase(), key],
    [human(key), key],
  ]),
);
const urlField = /(?:url|website)$/i;

export function extractFacts(raw, model = {}) {
  const text = raw
    .replace(/^Extract career profile suggestions from this text:\s*/i, "")
    .trim();
  const proposals = [];
  const seen = new Set();
  function add(path, value) {
    if (
      value == null ||
      value === "" ||
      (typeof value === "object" && !Object.keys(value).length)
    )
      return;
    const id =
      path +
      ":" +
      (recordFields[path] ? JSON.stringify(value).toLowerCase() : "");
    if (seen.has(id)) return;
    seen.add(id);
    const field = path.split(".").at(-1);
    proposals.push({
      field,
      fieldLabel: label(field),
      path,
      action: "ADD",
      proposedValue: value,
      explanation: "Found in the supplied text. Check before saving.",
    });
  }
  const preferences = {};
  function collect(key, value) {
    const canonical = personalKey(key);
    if (canonical && typeof value === "string" && canonical !== "email") {
      add(personalPath(canonical), value.trim());
      return;
    }
    if (!value || key === "profilePhoto" || !fields.includes(key)) return;
    if (Object.hasOwn(recordFields, key)) {
      if (Array.isArray(value)) {
        for (const item of value) collect(key, item);
        return;
      }
      if (typeof value === "string") {
        if (["technicalSkills", "softSkills", "languages"].includes(key)) {
          for (const name of split(value))
            add(key, {
              [key === "languages" ? "language" : "skillName"]: name,
            });
          return;
        }
        const pairs = value.split("|").map((item) => item.trim());
        const named = pairs.every((item) => item.includes("="));
        value = Object.fromEntries(
          pairs.map((item, i) => {
            if (!named) return [recordFields[key][i], item];
            const index = item.indexOf("=");
            return [item.slice(0, index).trim(), item.slice(index + 1).trim()];
          }),
        );
      }
      const clean = {};
      for (const field of recordFields[key]) {
        const item = value?.[field];
        if (
          typeof item === "boolean" &&
          /^(is|does|include|relevant)/.test(field)
        )
          clean[field] = item;
        if (typeof item !== "string" || !item.trim()) continue;
        if (
          urlField.test(field) &&
          (!URL.canParse(item) || !/^https?:\/\//i.test(item))
        )
          continue;
        clean[field] = item.trim();
      }
      add(key, clean);
    } else if (Object.hasOwn(careerPreferences, key)) {
      const kind = careerPreferences[key];
      if (Array.isArray(kind))
        preferences[key] = Array.isArray(value)
          ? value.filter((s) => typeof s === "string")
          : split(String(value));
      else if (typeof kind === "boolean") {
        if (/^(yes|no|true|false)$/i.test(String(value)))
          preferences[key] = /^(yes|true)$/i.test(String(value));
      } else if (typeof value === "string") preferences[key] = value;
    } else if (typeof value === "string") {
      if (key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return;
      add(
        Object.hasOwn(personalInfo, key) ? "personalInfo." + key : key,
        value,
      );
    }
  }
  // Structured imports accept only known record fields. Arbitrary keys, IDs and ownership are ignored.
  if (text.startsWith("{")) {
    try {
      const object = JSON.parse(text);
      for (const [key, val] of Object.entries(object)) {
        if (["personalInfo", "careerPreferences"].includes(key)) {
          for (const [name, item] of Object.entries(val || {}))
            if (
              Object.hasOwn(
                key === "personalInfo" ? personalInfo : careerPreferences,
                name,
              )
            )
              collect(name, item);
        } else collect(key, val);
      }
      add("careerPreferences", preferences);
      return { proposals };
    } catch {
      /* Fall through to paragraph parsing. */
    }
  }
  for (const segment of text.split(/[\n;]+|\.\s+(?=[A-Z])/)) {
    const match = segment.trim().match(/^([\w /-]{2,45})\s*[:=]\s*(.+)$/);
    if (!match) continue;
    const name = match[1].toLowerCase().trim();
    collect(
      personalKey(name) || byName.get(name) || aliases[name],
      match[2].trim().replace(/\.$/, ""),
    );
  }
  collect(
    "fullName",
    text.match(
      /\b(?:my name is|i am called)\s+([\p{L}'’-]+(?: [\p{Lu}][\p{L}'’-]+){0,4})/u,
    )?.[1] ||
      text.match(
        /\b(?:My name is|I am called|I'm|I am)\s+([\p{Lu}][\p{L}'’-]+(?: [\p{Lu}][\p{L}'’-]+){1,3})/u,
      )?.[1],
  );
  collect("email", text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]);
  collect(
    "mobile",
    text.match(
      /(?:phone|mobile|call me)(?: number)?(?: is)?[:\s]+(\+?\d[\d ()-]{6,18}\d)/i,
    )?.[1],
  );
  collect(
    "location",
    text.match(
      /\b(?:based in|I live in)\s+([^.;\n]{2,65}?)(?= and |[.;\n]|$)/i,
    )?.[1],
  );
  for (const m of text.matchAll(
    /\b(?:I (?:work|worked) as|I am|I'm)\s+(?:an? )?([^.;,\n]{2,60}?)\s+at\s+([^.;,\n]{2,70}?)(?= (?:from|since|for|and|where|in) |[.;,\n]|$)/gi,
  )) {
    add("workExperience", { jobTitle: m[1].trim(), company: m[2].trim() });
  }
  for (const m of text.matchAll(
    /\b(?:I have|with)\s+([a-z0-9+.-]+(?:\s+years?|\s+yrs?|\s+months?))\s+(?:of\s+)?experience\s+as\s+(?:an?\s+)?([^.;,\n]{2,65}?)(?=[.;,\n]|$)/gi,
  )) {
    const title = m[2].trim();
    const duration = m[1].trim();
    add("workExperience", { jobTitle: title, responsibilities: `${duration} of experience` });
    collect("professionalHeadline", title);
  }
  for (const m of text.matchAll(
    /\b(?:I (?:earned|completed|hold|have) (?:an? )?)([^,.;\n]{2,70}?)\s+(?:from|at)\s+([^,.;\n]{2,70}?)(?:\s+in\s+(\d{4}))?(?=[.,;\n]|$)/gi,
  )) {
    if (
      /\b(degree|bachelor|master|diploma|phd|bsc|msc|mba|b\.?tech|m\.?tech|b\.?e\.?|bca|mca)\b/i.test(m[1])
    )
      add("education", {
        degree: m[1].trim(),
        institution: m[2].trim(),
        ...(m[3] ? { endDate: m[3] } : {}),
      });
  }
  for (const m of text.matchAll(
    /\b(?:I (?:earned|completed|hold|have|did) (?:my |an? )?)?(b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|b\.?sc|m\.?sc|bca|mca|mba|bachelor(?:'s)?|master(?:'s)?|diploma|phd)\s+(?:in|of)\s+([^.,;\n]{2,65}?)(?:\s+in\s+(\d{4}))?(?=[.,;\n]|$)/gi,
  )) {
    add("education", {
      degree: m[1].trim(),
      fieldOfStudy: m[2].trim(),
      ...(m[3] ? { endDate: m[3] } : {}),
    });
  }
  for (const [key, pattern] of [
    [
      "technicalSkills",
      /\b(?:my technical skills (?:are|include)|I work with|I use|I am skilled in|experienced (?:with|in)|proficient in|technologies(?:\s+include)?|tech stack(?:\s+is)?|my skills include)\s+([^\n;]+?)(?=\.(?:\s|$)|[;\n]|$)/gi,
    ],
    ["languages", /\bI speak ([^\n;]+?)(?=\.(?:\s|$)|[;\n]|$)/gi],
    ["softSkills", /\bmy soft skills (?:are|include) ([^\n;]+?)(?=\.(?:\s|$)|[;\n]|$)/gi],
  ]) {
    for (const m of text.matchAll(pattern)) {
      collect(key, m[1]);
    }
  }
  for (const match of text.matchAll(
    /https:\/\/(?:www\.)?(linkedin\.com|github\.com)\/[^\s"<>]+/gi,
  )) {
    const url = match[0].replace(/[.,;)]+$/, "");
    if (proposals.some(row => row.proposedValue === url)) continue;
    add("portfolioLinks", {
      platform: match[1].startsWith("github") ? "GitHub" : "LinkedIn",
      url,
    });
  }
  for (const m of text.matchAll(
    /\b(?:I (?:built|created|developed|launched) (?:a |an )?(?:project (?:called|named) )?)([^.;,\n]{2,60}?)\s*(?:[-–:]|that|which|to)\s+([^.;\n]{5,140})/gi,
  )) {
    add("projects", { projectName: m[1].trim(), description: m[2].trim() });
  }
  for (const m of text.matchAll(
    /\b(?:I (?:have )?(?:built|created|developed|designed|launched))\s+([^.;\n]{4,120})(?=[.;\n]|$)/gi,
  )) {
    const phrase = m[1].trim();
    if (!/\s(?:[-–:]|that|which|to)\s/i.test(phrase)) {
      add("projects", { projectName: phrase.slice(0, 60), description: phrase });
    }
  }
  for (const m of text.matchAll(
    /\b(?:I am |I'm )?looking for\s+([^.;\n]{2,70}?)\s+(?:roles?|jobs?|opportunities|positions?)\s+in\s+([^.;\n]{2,60})(?=[.;\n]|$)/gi,
  )) {
    preferences.targetJobTitles = m[1].trim();
    preferences.preferredLocations = m[2].trim();
  }
  for (const m of text.matchAll(
    /\b(?:certified in|certification[:\s]+|earned (?:the )?certification[:\s]+)([^,.;\n]{2,70}?)(?:\s+(?:from|by)\s+([^,.;\n]{2,60}))?(?=[.,;\n]|$)/gi,
  )) {
    add("certifications", {
      certificateName: m[1].trim(),
      ...(m[2] ? { issuingOrganization: m[2].trim() } : {}),
    });
  }
  const extractedName = proposals.find((p) => p.path === "personalInfo.fullName")?.proposedValue || "";
  const extraNames = [...text.matchAll(/\b(?:my name is|name:|candidate:|profile for)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/gi)].map((m) => m[1].trim().toLowerCase());
  const hasMixedIdentity = extraNames.some((n) => extractedName && n !== extractedName.toLowerCase());

  if (
    text.length >= 40 &&
    !hasMixedIdentity &&
    !text.includes(":") &&
    !proposals.some((p) => p.path === "professionalSummary") &&
    proposals.length >= 2
  ) {
    collect("professionalSummary", text.slice(0, 500));
  }
  // The model may only suggest short verbatim phrases, never credentials or invented records.
  for (const [key, phrase] of Object.entries(model || {})) {
    if (
      typeof phrase !== "string" ||
      phrase.length < 2 ||
      phrase.length > 130 ||
      !text.includes(phrase)
    )
      continue;
    if (["professionalHeadline", "professionalSummary"].includes(key))
      collect(key, phrase);
    if (key === "location" && /\b(based in|live in|location:)/i.test(text))
      collect(key, phrase);
  }
  add("careerPreferences", preferences);
  return { proposals: proposals.slice(0, 100) };
}
