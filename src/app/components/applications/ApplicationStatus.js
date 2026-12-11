const styles = {
  submitted: "bg-blue-50 text-blue-700 ring-blue-600/15",
  applied: "bg-blue-50 text-blue-700 ring-blue-600/15",
  "under review": "bg-amber-50 text-amber-700 ring-amber-600/15",
  review: "bg-amber-50 text-amber-700 ring-amber-600/15",
  interview: "bg-violet-50 text-violet-700 ring-violet-600/15",
  accepted: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  shortlisted: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  rejected: "bg-red-50 text-red-700 ring-red-600/15",
};

export default function ApplicationStatus({ status = "Submitted", className = "" }) {
  const key = String(status).trim().toLowerCase();
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${styles[key] || "bg-slate-100 text-slate-700 ring-slate-500/15"} ${className}`}>{status}</span>;
}
