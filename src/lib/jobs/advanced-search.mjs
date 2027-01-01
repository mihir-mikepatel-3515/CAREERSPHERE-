const titleEquivalents = [
  ["frontend developer","frontend engineer","front end developer","front end engineer"],
  ["backend developer","backend engineer","back end developer","back end engineer"],
  ["full stack developer","full stack engineer","fullstack developer","fullstack engineer"],
  ["software developer","software engineer"],
  ["site reliability engineer","sre"],
  ["quality assurance engineer","qa engineer","software tester"],
  ["registered nurse","staff nurse"],
];

export function equivalentSearches(query, enabled = true) {
  if (!query || !enabled) return [];
  const value = query.normalize("NFKC").toLowerCase().replace(/[-–]+/g," ").replace(/\s+/g," ").trim();
  const variants = new Set(value!==query.toLowerCase() ? [value] : []);
  const padded = " "+value+" ";
  for (const group of titleEquivalents) {
    const term = group.find(item=>padded.includes(" "+item+" "));
    if (term) for (const alternative of group) {
      if (term!==alternative) variants.add(padded.replace(" "+term+" "," "+alternative+" ").trim());
    }
  }
  return [...variants].slice(0,8);
}

export function uniqueRankedVacancies(ranked, verificationPriority) {
  const canonical = new Map();
  for (const item of ranked) {
    const key = item.job.canonical_url || item.job.id;
    const existing = canonical.get(key);
    if (!existing || (verificationPriority[item.job.verification_status] ?? 0) <
        (verificationPriority[existing.job.verification_status] ?? 0)) {
      canonical.set(key,item);
    }
  }
  return ranked.filter(item=>canonical.get(item.job.canonical_url || item.job.id)===item);
}

export function sponsorshipEvidence(description) {
  const clauses = String(description || "").replace(/<[^>]+>/g," ").split(/[.;\n]+/);
  const evidence = new Set();
  for (const clause of clauses) {
    const text = clause.trim();
    if (!text || text.length>360 || /\b(?:may|might|case-by-case|subject to|certain (?:roles|positions)|depends)\b/i.test(text)) continue;
    if (/\b(?:we|the employer) (?:do(?:es)? not|cannot|can not|will not) (?:provide|offer) (?:work )?visa sponsorship\b|\bvisa sponsorship (?:is not available|will not be provided)\b/i.test(text)) evidence.add("not-offered");
    else if (/^(?:we|the employer) (?:offer|provide|will provide) (?:work )?visa sponsorship\.?$|^visa sponsorship (?:is available|is provided)\.?$/i.test(text)) evidence.add("offered");
  }
  return evidence.size===1 ? [...evidence][0] : undefined;
}
