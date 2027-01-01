import { Suspense } from "react";
import AggregatedJobBoard from "@/app/components/jobs/AggregatedJobBoard";
import V4LiveFeedBanner from "@/app/components/jobs/V4LiveFeedBanner";

export const instant = false;

export const metadata = {
  title: "Find Jobs",
  description: "Search job opportunities by title, location, skills and work preference.",
};

export default function CandidateJobsPage() {
  return (
    <Suspense fallback={<div className="cs-page">Loading job search…</div>}>
      <div className="cs-page" style={{ paddingBottom: 0 }}>
        <V4LiveFeedBanner />
      </div>
      <AggregatedJobBoard basePath="/candidate/jobs" />
    </Suspense>
  );
}
