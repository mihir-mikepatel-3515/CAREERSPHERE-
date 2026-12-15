import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getJobById } from "@/data/jobsData";
import JobDetails from "@/app/components/jobs/JobDetails";
import Footer from "@/app/components/layout/Footer";

export async function generateMetadata({ params }) {
  const { jobId } = await params;
  const job = getJobById(jobId);

  return {
    title: job
      ? `${job.title} | CareerSphere`
      : String(jobId).startsWith("LIVE-")
        ? "Live job opportunity | CareerSphere"
        : "Job not found | CareerSphere",
  };
}

async function PublicJobDetailsContent({ params }) {
  const { jobId } = await params;
  const job = getJobById(jobId);

  if (!job && !String(jobId || "").startsWith("ADM-") && !String(jobId || "").startsWith("LIVE-")) {
    notFound();
  }

  return <JobDetails job={job} jobId={jobId} basePath="/jobs" />;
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
