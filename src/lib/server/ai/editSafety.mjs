// A prose edit must not turn a structured model response into member-visible text.
export function cleanEdit(raw,source,checkNumbers) {
  const result=String(raw||"").trim()
    .replace(/^```(?:text|markdown)?\s*\n/i,"").replace(/\n```$/,"")
    .replace(/^(?:here(?:'s| is) (?:an? |the )?(?:improved|revised|polished) [^:]{1,48}:|(?:improved |revised )?(?:summary|text):)\s*/i,"")
    .replace(/\*\*([^*]+)\*\*/g,"$1").trim();
  if(!result || /^[{[]|^```|^sure[,!]/i.test(result))return "";
  const facts=String(source).toLowerCase();
  const numbers=text=>text.match(/\d+(?:[.,]\d+)*%?/g)||[];
  const known=new Set(numbers(facts));
  if(checkNumbers ? !checkNumbers(source,result) : numbers(result).some(n=>!known.has(n)))return "";
  if((result.match(/\b[A-Z][A-Z0-9+#]{1,}\b/g)||[]).some(term=>!facts.includes(term.toLowerCase())))return "";
  return result;
}
