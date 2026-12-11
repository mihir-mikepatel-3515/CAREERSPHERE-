import Link from "next/link";
import ApplicationStatus from "./ApplicationStatus";

function displayDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function ApplicationCard({ application = {}, href, onView }) {
  const job = application.job || {};
  const title = application.jobTitle || job.title || application.title || "Job title unavailable";
  const company = application.companyName || job.companyName || job.company || "Company not listed";
  const target = href || (application.id || application._id ? `/candidate/applications/${application.id || application._id}` : "#");

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="font-bold text-slate-900">{title}</h3><p className="mt-1 text-sm text-slate-500">{company}</p></div>
        <ApplicationStatus status={application.status || "Submitted"} />
      </div>
      <p className="mt-4 text-xs text-slate-500">Applied: {displayDate(application.appliedAt || application.createdAt || application.date)}</p>
      {onView ? <button type="button" onClick={() => onView(application)} className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-900">View application →</button> : <Link href={target} className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900">View application →</Link>}
    </article>
  );
}
