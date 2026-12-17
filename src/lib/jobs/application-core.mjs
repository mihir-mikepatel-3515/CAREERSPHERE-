export function createApplicationSnapshot(job, provided, jobId) {
  if (job) {
    return {
      title: job.title,
      company: job.company,
      location: job.location_text || [job.city, job.state, job.country].filter(Boolean).join(", ") || "Location not specified",
      source_name: job.source_name,
      source_url: job.source_url || "",
      employment_type: job.job_type,
    };
  }
  return {
    title: provided.title,
    company: provided.company,
    location: provided.location || "Location not specified",
    source_name: provided.sourceName || "Employer website",
    source_url: provided.sourceUrl || "",
    employment_type: provided.employmentType || "Not specified",
    external_job_id: jobId,
  };
}

export function buildApplicationInsert(userId, data, job, now = new Date()) {
  return {
    user_id: userId,
    job_id: job?.id || null,
    job_snapshot: createApplicationSnapshot(job, data.jobSnapshot, data.jobId),
    resume_id: data.resumeId || null,
    resume_file_path: data.resumeFile || null,
    cover_letter: data.coverLetter || null,
    cover_letter_id: data.coverLetterId || null,
    status: data.status || "applied",
    notes: data.notes || "",
    interview_at: data.interviewAt || null,
    applied_at: data.appliedAt || now.toISOString(),
  };
}
