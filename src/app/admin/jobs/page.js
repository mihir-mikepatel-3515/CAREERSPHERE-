"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const inFlight = useRef(null);

  const loadJobs = useCallback(async () => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setLoading(true);
    setError("");
    try {
      await migrateLegacyAdminData();
      const params = new URLSearchParams({q:query.trim(),status,page:String(page)});
      const payload = await adminApi("/api/admin/jobs?" + params, {signal:controller.signal});
      if (controller.signal.aborted) return;
      setJobs(payload.jobs);
      setMore(payload.hasMore);
      if (!payload.jobs.length && page > 1) setPage(page - 1);
    } catch (loadError) {
      if (!controller.signal.aborted) setError(loadError.message || "Unable to load jobs.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [page,query,status]);

  useEffect(() => {
    const timeout = setTimeout(loadJobs, 250);
    return () => {
      clearTimeout(timeout);
      inFlight.current?.abort();
    };
  }, [loadJobs]);

  const filtered = loading || error ? [] : jobs;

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
      await loadJobs();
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
          <p>Page {page}</p>
        </div>
        <div className="cs-admin-actions">
          <Link href="/admin/jobs/new" className="cs-admin-btn"><Plus size={16} /> Post New Job</Link>
        </div>
      </div>

      <div className="cs-admin-actions" role="navigation" aria-label="Job management sections" style={{ marginBottom: 16 }}>
        <Link href="/admin/jobs" className="cs-admin-btn">Listings</Link>
        <Link href="/admin/jobs/reports" className="cs-admin-btn-secondary"><Flag size={15} /> Reports</Link>
        <Link href="/admin/jobs/employers" className="cs-admin-btn-secondary">Employer Management</Link>
        <Link href="/admin/jobs/intelligence" className="cs-admin-btn-secondary">Job Intelligence</Link>
        <Link href="/admin/jobs/sync" className="cs-admin-btn-secondary">Job Sync</Link>
        <Link href="/admin/categories" className="cs-admin-btn-secondary">Categories</Link>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-field" style={{ maxWidth: 360, marginBottom: 16 }}>
          <label htmlFor="admin-jobs-search">Search listings</label>
          <input id="admin-jobs-search" type="search" value={query} maxLength={100} onChange={(event) => {setQuery(event.target.value); setPage(1);}} placeholder="Title, company, category, or city..." />
        </div>
        <div className="cs-admin-actions" style={{marginBottom:16}}>
          <select aria-label="Listing status" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}
            style={{background:"var(--input-bg)",color:"var(--text-primary)",padding:10,border:"1px solid var(--border-subtle)",borderRadius:8}}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="hidden">Hidden</option>
          </select>
          <button className="cs-admin-btn-secondary" disabled={loading || page===1} onClick={()=>setPage(page-1)}>Previous</button>
          <button className="cs-admin-btn-secondary" disabled={loading || !more} onClick={()=>setPage(page+1)}>Next</button>
        </div>
        {error && <p role="alert" style={{ color: "var(--text-primary)" }}>{error}</p>}
        <div className="cs-admin-table-wrap">
          <table className="cs-admin-table">
            <thead><tr><th>Title</th><th>Company</th><th>Category</th><th>Location</th><th>Source / status</th><th>Actions</th></tr></thead>
            <tbody>
              {filtered.map((job) => (
                <tr key={job.id}>
                  <td><strong>{job.title}</strong><div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{job.id}</div></td>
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
              {!loading && filtered.length === 0 && <tr><td colSpan={6} style={{ textAlign: "center", color: "var(--text-secondary)", padding: 24 }}>{error ? "Could not load listings." : "No jobs match your search."}</td></tr>}
              {loading && <tr><td colSpan={6} style={{ textAlign: "center", padding: 24 }}>Loading Supabase listings…</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
