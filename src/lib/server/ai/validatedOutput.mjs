// Only retry parsing/schema failures. An outage needs fallback, not a repair prompt.
export async function validatedOutput(generate, options, validate, budget) {
  for (let attempt = 0; ; attempt++) {
    const response = await generate(attempt ? {
      ...options,
      system: options.system + "\nThe previous answer failed validation. Recreate the requested JSON from the original evidence only. Match every field, array length and type exactly. Return no markdown or commentary.",
    } : options);
    try {
      const raw = response.text.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
      return {...response, text:validate(raw)};
    } catch (error) {
      if (budget.remaining < 1 || options.signal?.aborted) throw error;
      budget.remaining--;
      await new Promise(resolve=>setTimeout(resolve,150 * 2 ** attempt + Math.random()*100));
    }
  }
}

export function parseProposals(raw) {
  const data = JSON.parse(raw);
  if (!Array.isArray(data?.proposals) || data.proposals.some(item =>
    !item || typeof item.path !== "string" || !item.path.trim() ||
    !["ADD","UPDATE","UNCHANGED","NEEDS_CLARIFICATION"].includes(item.action) ||
    (["ADD","UPDATE"].includes(item.action) && item.proposedValue == null)
  )) throw new SyntaxError("Invalid extraction response");
  return data.proposals;
}

const normalize = value => String(value).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu," ").trim();
const identityFields = new Set(["company","companyName","employer","institution","institutionName","fullName","email","certificateName","projectName","jobTitle","skillName"]);
export function checkSources(items, text) {
  const evidence = " " + normalize(text) + " ";
  const seen = new Set();
  return items.flatMap(item => {
    const value = item.proposedValue;
    const fields = value && typeof value === "object" ? Object.entries(value) : [[item.fieldKey,value]];
    const signature = JSON.stringify([item.path,item.action,fields.sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,typeof v === "string" ? v.trim().toLowerCase().replace(/\s+/g," ") : v])]);
    if (seen.has(signature)) return [];
    seen.add(signature);
    if (!["ADD","UPDATE"].includes(item.action)) return [item];
    const missing = fields.some(([field,v])=>identityFields.has(field) && typeof v==="string" && v.trim() && !evidence.includes(" "+normalize(v)+" "));
    return missing ? [{...item,action:"NEEDS_CLARIFICATION",question:"Please confirm the exact name or title from your source before saving.",explanation:"This value could not be matched to your original text."}] : [item];
  });
}
