import { notFound } from "next/navigation";
import JobDetails from "@/app/components/jobs/JobDetails";
import Footer from "@/app/components/layout/Footer";
import { findPublicJobAndSimilar } from "@/lib/jobs/public";

export const instant = false;

async function findJobAndSimilar(jobId) {
  if (String(jobId || "").startsWith("LIVE-")) return { job: null, similarJobs: [] };
  return findPublicJobAndSimilar(jobId);
}

export async function generateMetadata({ params }) {
  const { jobId } = await params;
  const { job } = await findJobAndSimilar(jobId);
  return job ? {
    title: `${job.title} at ${job.company}`,
    description: String(job.description || "").slice(0, 160) || `View the ${job.title} opportunity at ${job.company}.`,
    openGraph: { title: `${job.title} at ${job.company}`, description: String(job.description || "").slice(0, 160) },
  } : { title: "Job details", robots: { index: false } };
}

export default async function PublicJobDetailsPage({ params }) {
  const { jobId } = await params;
  const { job, similarJobs } = await findJobAndSimilar(jobId);
  if (!job && !String(jobId || "").startsWith("LIVE-")) notFound();
  return (
    <main>
      <JobDetails job={job} jobId={jobId} similarJobs={similarJobs} basePath="/jobs" />
      <Footer />
    </main>
  );
}
