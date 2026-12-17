"use client";

import { getApplications, getSavedJobs } from "@/lib/storage";

function readResponse(response) {
  return response.json().catch(() => ({})).then((payload) => {
    if (!response.ok) throw new Error(payload.message || "Unable to migrate local candidate data.");
    return payload;
  });
}

export async function migrateLegacyCandidateData(userId) {
  if (typeof window === "undefined" || !userId) return false;
  const flag = `careersphere-supabase-candidate-migration-v1-${userId}`;
  if (localStorage.getItem(flag) === "done") return true;
  const applications = getApplications();
  const saved = getSavedJobs();
  try {
    const [applicationResponse, savedResponse] = await Promise.all([
      fetch("/api/jobs/applications/import-local", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ applications }),
      }),
      fetch("/api/jobs/saved/import-local", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: saved.map((job) => String(job.id)) }),
      }),
    ]);
    await Promise.all([readResponse(applicationResponse), readResponse(savedResponse)]);
    localStorage.setItem(flag, "done");
    return true;
  } catch (error) {
    console.warn("Legacy candidate records were not transferred yet.", error.message);
    return false;
  }
}
