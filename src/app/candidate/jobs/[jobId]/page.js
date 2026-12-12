import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getJobById } from "@/data/jobsData";
import JobDetails from "@/app/components/jobs/JobDetails";

export async function generateMetadata({ params }) {
  const { jobId } = await params;
  const job = getJobById(jobId);

  return {
    title: job ? `${job.title} | CareerSphere` : "Job not found | CareerSphere"
  };
}

async function CandidateJobDetailsContent({ params }) {
  const { jobId } = await params;
  const job = getJobById(jobId);

  if (!job) notFound();

  return <JobDetails job={job} />;
}

export default function CandidateJobDetailsPage({ params }) {
  return (
    <Suspense fallback={<div style={{ padding: "2rem" }}>Loading job details...</div>}>
      <CandidateJobDetailsContent params={params} />
    </Suspense>
  );
}
