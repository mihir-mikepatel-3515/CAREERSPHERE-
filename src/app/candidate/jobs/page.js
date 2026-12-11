import JobFinder from "@/app/components/jobs/JobFinder";

export const metadata = {
  title: "Find Jobs | CareerSphere",
  description: "Search job opportunities by title, location, skills and work preference."
};

export default function CandidateJobsPage() {
  return <JobFinder />;
}
