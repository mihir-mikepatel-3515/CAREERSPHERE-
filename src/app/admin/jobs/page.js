"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Flag, Plus, Pencil, Trash2, Eye, EyeOff, Star } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { adminApi } from "@/lib/admin/apiClient";
import { migrateLegacyAdminData } from "@/lib/admin/legacyJobsMigration";

export default function AdminJobsPage() {
  const toast = useToast();
  const [jobs, setJobs] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadJobs = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      await migrateLegacyAdminData();
      const payload = await adminApi(`/api/admin/jobs${search ? `?q=${encodeURIComponent(search)}` : ""}`);
      setJobs(payload.jobs || []);
    } catch (loadError) {
      setError(loadError.message || "Unable to load jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { queueMicrotask(() => { void loadJobs(""); }); }, [loadJobs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((job) => [job.title, job.company, job.category, job.location, job.sourceName]
      .filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [jobs, query]);

  async function updateJob(job, action, value) {
    try {
      await adminApi("/api/admin/jobs", {
        method: "PATCH",
        body: JSON.stringify(action === "visibility"
          ? { id: job.id, action, status: value }
          : { id: job.id, action, featured: value }),
      });
      await loadJobs();
      toast.success(action === "feature" ? (value ? "Job featured." : "Feature removed.") : "Job visibility updated.");
    } catch (updateError) {
      toast.error(updateError.message || "Unable to update this job.");
    }
  }

  async function handleDelete(job) {
    if (!window.confirm(`Permanently delete “${job.title}” at “${job.company}”? Existing applications retain their job snapshot.`)) return;
    try {
      await adminApi(`/api/admin/jobs?id=${encodeURIComponent(job.id)}`, { method: "DELETE" });
      setJobs((current) => current.filter((item) => item.id !== job.id));
      toast.success(`Deleted “${job.title}”.`);
    } catch (deleteError) {
      toast.error(deleteError.message || "Unable to delete this job.");
    }
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Manage Jobs</h1>
          <p>{jobs.length.toLocaleString()} Supabase listings across CareerSphere and configured providers.</p>
        </div>
        <div className="cs-admin-actions">
          <Link href="/admin/jobs/reports" className="cs-admin-btn-secondary"><Flag size={16} /> Reported Jobs</Link>
          <Link href="/admin/jobs/new" className="cs-admin-btn"><Plus size={16} /> Post New Job</Link>
        </div>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-field" style={{ maxWidth: 360, marginBottom: 16 }}>
          <label htmlFor="admin-jobs-search">Search listings</label>
          <input id="admin-jobs-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, company, category, or city..." />
        </div>
        {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
        <div className="cs-admin-table-wrap">
          <table className="cs-admin-table">
            <thead><tr><th>Title</th><th>Company</th><th>Category</th><th>Location</th><th>Source / status</th><th>Actions</th></tr></thead>
            <tbody>
              {filtered.map((job) => (
                <tr key={job.id}>
                  <td><strong>{job.title}</strong><div style={{ fontSize: 11, color: "#64748b" }}>{job.id}</div></td>
                  <td>{job.company}</td>
                  <td><span className="cs-admin-badge">{job.category}</span></td>
                  <td>{job.location}</td>
                  <td>{job.sourceName || job.source}<div><span className="cs-admin-badge">{job.status}</span></div></td>
                  <td><div className="cs-admin-actions">
                    {job.source === "careersphere" && <Link href={`/admin/jobs/${job.id}/edit`} className="cs-admin-btn-secondary"><Pencil size={14} /> Edit</Link>}
                    <button type="button" className="cs-admin-btn-secondary" onClick={() => updateJob(job, "visibility", job.status === "hidden" ? "active" : "hidden")} aria-label={job.status === "hidden" ? "Show job" : "Hide job"}>
                      {job.status === "hidden" ? <Eye size={14} /> : <EyeOff size={14} />}{job.status === "hidden" ? "Show" : "Hide"}
                    </button>
                    <button type="button" className="cs-admin-btn-secondary" onClick={() => updateJob(job, "feature", !job.featured)}><Star size={14} fill={job.featured ? "currentColor" : "none"} />{job.featured ? "Unfeature" : "Feature"}</button>
                    <button type="button" className="cs-admin-btn-danger" onClick={() => handleDelete(job)}><Trash2 size={14} /> Delete</button>
                  </div></td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && <tr><td colSpan={6} style={{ textAlign: "center", color: "#64748b", padding: 24 }}>{error ? "Could not load listings." : "No jobs match your search."}</td></tr>}
              {loading && <tr><td colSpan={6} style={{ textAlign: "center", padding: 24 }}>Loading Supabase listings…</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
