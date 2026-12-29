export function mergeApplications(remote, local) {
  const seen = new Set();
  const combined = [];
  for (const item of [...remote, ...local]) {
    const key = String(item.jobId || item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(item);
  }
  return combined;
}
