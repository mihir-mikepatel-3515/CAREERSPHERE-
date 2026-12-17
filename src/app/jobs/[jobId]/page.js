import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getJobById, jobsData } from "@/data/jobsData";
import JobDetails from "@/app/components/jobs/JobDetails";
import Footer from "@/app/components/layout/Footer";
import { connectMongo } from "@/lib/server/mongo";
import Job from "@/models/Job";

async function findJobAndSimilar(jobId) {
  const sample = getJobById(jobId);
  if (sample) {
    const similar = jobsData
      .filter((item) => item.id !== sample.id && item.category === sample.category)
      .slice(0, 4);
    return { job: sample, similarJobs: similar };
  }

  if (!/^[a-f\d]{24}$/i.test(String(jobId || "")) || !process.env.MONGODB_URI) {
    return { job: null, similarJobs: [] };
  }

  try {
    await connectMongo();
    const doc = await Job.findById(jobId).lean();
    if (!doc) return { job: null, similarJobs: [] };

    const normalized = {
      ...doc,
      _id: String(doc._id),
      id: String(doc._id),
      isLive: true,
      employmentType: doc.jobType || "full-time",
      workMode: doc.remote ? "Remote" : "On-site",
      salary:
        doc.salaryMin || doc.salaryMax
          ? `${doc.currency || ""} ${doc.salaryMin ?? ""} – ${doc.salaryMax ?? ""}`.trim()
          : "Salary not specified",
      posted: doc.postedAt ? new Date(doc.postedAt).toLocaleDateString() : "Recently posted",
    };

    const similarDocs = await Job.find({
      _id: { $ne: doc._id },
      status: "active",
      category: doc.category,
    })
      .sort({ postedAt: -1 })
      .limit(4)
      .lean();

    const similarJobs = similarDocs.map((item) => ({
      ...item,
      _id: String(item._id),
      id: String(item._id),
    }));

    return { job: normalized, similarJobs };
  } catch (error) {
    console.error("Database job lookup failed:", error);
    return { job: null, similarJobs: [] };
  }
}

export async function generateMetadata({ params }) {
  const { jobId } = await params;
  const { job } = await findJobAndSimilar(jobId);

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
  const { job, similarJobs } = await findJobAndSimilar(jobId);

  if (
    !job &&
    !String(jobId || "").startsWith("ADM-") &&
    !String(jobId || "").startsWith("LIVE-")
  ) {
    notFound();
  }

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
