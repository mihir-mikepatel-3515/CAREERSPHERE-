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

export function nextAction(item, now = Date.now()) {
  if (/rejected|withdrawn|closed|accepted|hired|declined/i.test(item.status)) return "";
  const due = Date.parse(item.followUp);
  if (Number.isFinite(due)) return due <= now ? "Follow-up due" : "Follow up on " + new Date(due).toLocaleDateString();
  const applied = Date.parse(item.appliedAt);
  return /^applied$/i.test(item.status) && now-applied >= 7*86400000 ? "Consider following up" : "";
}

export function linkedResume(item, resumes) {
  const id = item.resumeId || item.resume?.id;
  if (!id) return resumes.find(doc=>item.jobId && doc.jobTarget?.jobId === item.jobId && doc.generation?.status==="generated");
  return resumes.find(doc=>doc.id === id && (!doc.jobTarget?.jobId || doc.jobTarget.jobId === item.jobId));
}
