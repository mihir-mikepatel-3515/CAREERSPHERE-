import { Suspense } from "react";
import { notFound } from "next/navigation";
import JobDetails from "@/app/components/jobs/JobDetails";
import { findPublicJobAndSimilar } from "@/lib/jobs/public";

async function findCandidateJobAndSimilar(jobId) {
  if (String(jobId || "").startsWith("LIVE-")) return { job: null, similarJobs: [] };
  return findPublicJobAndSimilar(jobId);
}

export async function generateMetadata({ params }) {
  const { jobId } = await params;
  const { job } = await findCandidateJobAndSimilar(jobId);
  return { title: job ? `${job.title} | CareerSphere` : "Job not found | CareerSphere" };
}

async function CandidateJobDetailsContent({ params }) {
  const { jobId } = await params;
  const { job, similarJobs } = await findCandidateJobAndSimilar(jobId);
  if (!job && !String(jobId || "").startsWith("LIVE-")) notFound();
  return <JobDetails job={job} jobId={jobId} similarJobs={similarJobs} basePath="/candidate/jobs" />;
}

export default function CandidateJobDetailsPage({ params }) {
  return (
    <Suspense fallback={<div style={{ padding: "2rem" }}>Loading job details...</div>}>
      <CandidateJobDetailsContent params={params} />
    </Suspense>
  );
}
