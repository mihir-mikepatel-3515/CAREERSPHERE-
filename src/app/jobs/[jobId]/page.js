import { Suspense } from "react";
import { notFound } from "next/navigation";
import JobDetails from "@/app/components/jobs/JobDetails";
import Footer from "@/app/components/layout/Footer";
import { findPublicJobAndSimilar } from "@/lib/jobs/public";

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
  } : { title: "Job not found | CareerSphere" };
}

async function PublicJobDetailsContent({ params }) {
  const { jobId } = await params;
  const { job, similarJobs } = await findJobAndSimilar(jobId);
  if (!job && !String(jobId || "").startsWith("LIVE-")) notFound();
  return <JobDetails job={job} jobId={jobId} similarJobs={similarJobs} basePath="/jobs" />;
}

export default function PublicJobDetailsPage({ params }) {
  return (
    <main>
      <Suspense fallback={<div style={{ padding: "2rem" }}>Loading job details...</div>}>
        <PublicJobDetailsContent params={params} />
      </Suspense>
      <Footer />
    </main>
  );
}
