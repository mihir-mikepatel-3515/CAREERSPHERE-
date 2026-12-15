import JobFinder from "@/app/components/jobs/JobFinder";

// This page sits under the member layout, whose session is browser-local.
export const instant = false;

export const metadata = {
  title: "Find Jobs | CareerSphere",
  description: "Search job opportunities by title, location, skills and work preference."
};

export default function CandidateJobsPage() {
  return <JobFinder />;
}
