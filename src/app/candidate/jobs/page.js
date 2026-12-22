import { Suspense } from "react";
import AggregatedJobBoard from "@/app/components/jobs/AggregatedJobBoard";
import ImportJobBox from "@/app/components/jobs/ImportJobBox";

export const instant = false;

export const metadata = {
  title: "Find Jobs",
  description: "Search job opportunities by title, location, skills and work preference.",
};

export default function CandidateJobsPage() {
  return (
    <Suspense fallback={<div className="cs-page">Loading job search…</div>}>
      <ImportJobBox />
      <AggregatedJobBoard basePath="/candidate/jobs" />
    </Suspense>
  );
}
