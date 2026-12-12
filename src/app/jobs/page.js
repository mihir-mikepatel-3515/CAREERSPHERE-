import JobFinder from "@/app/components/jobs/JobFinder";
import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Find Jobs | CareerSphere",
  description:
    "Search job opportunities by title, location, skills and work preference.",
};

export default function JobsPage() {
  return (
    <main>
      <JobFinder basePath="/jobs" />
      <Footer />
    </main>
  );
}
