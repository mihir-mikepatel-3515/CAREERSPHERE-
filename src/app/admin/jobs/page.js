"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2 } from "lucide-react";

import { deleteAdminJob, getAllJobs } from "@/services/jobService";
import { useToast } from "@/context/ToastContext";

export default function AdminJobsPage() {
  const toast = useToast();
  const [jobs, setJobs] = useState([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    queueMicrotask(() => setJobs(getAllJobs()));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((job) =>
      [job.title, job.company, job.category, job.location]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [jobs, query]);

  function handleDelete(job) {
    if (!window.confirm(`Remove "${job.title}" at "${job.company}" from local listings?`)) {
      return;
    }
    deleteAdminJob(job.id);
    setJobs(getAllJobs());
    toast.success(`Removed "${job.title}".`);
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Manage Jobs</h1>
          <p>{jobs.length} sample and locally posted listings in the admin catalog. Live-provider listings are searched separately.</p>
        </div>

        <Link href="/admin/jobs/new" className="cs-admin-btn">
          <Plus size={16} /> Post New Job
        </Link>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-field" style={{ maxWidth: 360, marginBottom: 16 }}>
          <label htmlFor="admin-jobs-search">Search listings</label>
          <input
            id="admin-jobs-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Title, company, category, or city..."
          />
        </div>

        <div className="cs-admin-table-wrap">
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Company</th>
                <th>Category</th>
                <th>Location</th>
                <th>Salary</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((job) => (
                <tr key={job.id}>
                  <td>
                    <strong>{job.title}</strong>
                    <div style={{ fontSize: 11, color: "#64748b" }}>{job.id}</div>
                  </td>
                  <td>{job.company}</td>
                  <td><span className="cs-admin-badge">{job.category}</span></td>
                  <td>{job.location}</td>
                  <td>{job.salary || "Not specified"}</td>
                  <td>
                    <div className="cs-admin-actions">
                      <Link
                        href={`/admin/jobs/${job.id}/edit`}
                        className="cs-admin-btn-secondary"
                      >
                        <Pencil size={14} /> Edit
                      </Link>
                      <button
                        type="button"
                        className="cs-admin-btn-danger"
                        onClick={() => handleDelete(job)}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "#64748b", padding: 24 }}>
                    No jobs match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
