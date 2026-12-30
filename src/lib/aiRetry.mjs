export function retrySeconds(value, now=Date.now()) {
  if (!value) return 0;
  const seconds = /^\d+(\.\d+)?s?$/.test(value) ? parseFloat(value) : (Date.parse(value)-now)/1000;
  return Number.isFinite(seconds) ? Math.max(0,Math.ceil(seconds)) : 0;
}

export function aiRequestError(response,result) {
  const limited = response.status===429;
  const error = new Error(result.error || result.message || (limited ? "Request limit reached." : "Unable to analyze your input."));
  error.retryAfter = retrySeconds(response.headers.get("retry-after"));
  return error;
}
