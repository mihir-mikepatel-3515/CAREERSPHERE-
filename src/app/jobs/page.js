import { Suspense } from "react";
import AggregatedJobBoard from "@/app/components/jobs/AggregatedJobBoard";
import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Find Jobs | CareerSphere",
  description:
    "Search job opportunities by title, location, skills and work preference.",
};

export default function JobsPage() {
  return (
    <main>
      <Suspense fallback={<div style={{ padding: 32 }}>Loading job search…</div>}>
        <AggregatedJobBoard />
      </Suspense>
      <Footer />
    </main>
  );
}
