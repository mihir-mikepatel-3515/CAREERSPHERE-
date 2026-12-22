import { Suspense } from "react";
import JobDetails from "@/app/components/jobs/JobDetails";
import { findPublicJobAndSimilar } from "@/lib/jobs/public";

export const instant = false;
export const metadata = { title: "Prepare application", robots: { index: false } };

async function Application({ params }) {
  const { jobId } = await params;
  const listing = jobId.startsWith("LIVE-") ? null : await findPublicJobAndSimilar(jobId);
  return <JobDetails jobId={jobId} job={listing?.job} applying />;
}

export default function Page({ params }) {
  return <Suspense fallback={<p>Loading application…</p>}><Application params={params} /></Suspense>;
}
