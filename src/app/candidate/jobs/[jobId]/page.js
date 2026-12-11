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

export default async function CandidateJobDetailsPage({ params }) {
  const { jobId } = await params;
  const job = getJobById(jobId);

  if (!job) notFound();

  return <JobDetails job={job} />;
}
