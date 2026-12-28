import { Suspense } from "react";
import Prepared from "./Prepared";
import JobDetails from "@/app/components/jobs/JobDetails";
import { findPublicJobAndSimilar } from "@/lib/jobs/public";

export const instant = false;
export const metadata = { title: "Prepare application", robots: { index: false } };

async function Application({ params, searchParams }) {
  const { jobId } = await params;
  const listing = jobId.startsWith("LIVE-") ? null : await findPublicJobAndSimilar(jobId);
  const {prepared}=await searchParams;
  if(typeof prepared==="string" && prepared)return <Prepared job={listing?.job} id={prepared}/>;
  return <JobDetails jobId={jobId} job={listing?.job} applying />;
}

export default function Page({ params, searchParams }) {
  return <Suspense fallback={<p>Loading application…</p>}><Application params={params} searchParams={searchParams} /></Suspense>;
}
