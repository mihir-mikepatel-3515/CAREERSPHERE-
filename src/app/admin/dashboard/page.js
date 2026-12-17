"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, BriefcaseBusiness, Users, FolderOpen, Flag } from "lucide-react";
import { adminApi } from "@/lib/admin/apiClient";
import { migrateLegacyAdminData } from "@/lib/admin/legacyJobsMigration";

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState({ stats: {}, recentJobs: [] });
  const [memberCount, setMemberCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await migrateLegacyAdminData();
        const [summary, members] = await Promise.all([
          adminApi("/api/admin/dashboard"),
          adminApi("/api/admin/users"),
        ]);
        if (!active) return;
        setDashboard(summary);
        setMemberCount(Array.isArray(members.users) ? members.users.length : 0);
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load dashboard data.");
      }
    })();
    return () => { active = false; };
  }, []);

  const stats = dashboard.stats || {};
  const jobs = dashboard.recentJobs || [];
  return (
    <div>
      <div className="cs-admin-page-head"><div><h1>Platform Overview</h1><p>Supabase-backed jobs, candidates, categories and reports.</p></div><Link href="/admin/jobs/new" className="cs-admin-btn"><Plus size={16} /> Post New Job</Link></div>
      {error && <p role="alert" className="cs-admin-card" style={{ color: "#b91c1c" }}>{error}</p>}
      <section className="cs-admin-stats">
        <div className="cs-admin-stat-card"><span>All Job Listings</span><strong>{Number(stats.totalJobs || 0).toLocaleString()}</strong><small>Supabase Postgres</small></div>
        <div className="cs-admin-stat-card"><span>Active Listings</span><strong>{Number(stats.activeJobs || 0).toLocaleString()}</strong><small>Visible on public search</small></div>
        <div className="cs-admin-stat-card"><span>Registered Members</span><strong>{memberCount.toLocaleString()}</strong><small>Supabase Auth accounts</small></div>
        <div className="cs-admin-stat-card"><span>Categories</span><strong>{Number(stats.categories || 0).toLocaleString()}</strong><small>Admin-managed filters</small></div>
        <div className="cs-admin-stat-card"><span>Remote Roles</span><strong>{Number(stats.remoteJobs || 0).toLocaleString()}</strong><small>Active remote listings</small></div>
        <div className="cs-admin-stat-card"><span>Open Reports</span><strong>{Number(stats.unresolvedReports || 0).toLocaleString()}</strong><small>Reported job listings</small></div>
      </section>

      <div className="cs-admin-card">
        <div className="cs-admin-page-head"><div><h2>Quick Management</h2><p>Open core admin workflows.</p></div></div>
        <div className="cs-admin-actions">
          <Link href="/admin/jobs" className="cs-admin-btn"><BriefcaseBusiness size={16} /> Manage Jobs</Link>
          <Link href="/admin/users" className="cs-admin-btn-secondary"><Users size={16} /> View Members</Link>
          <Link href="/admin/categories" className="cs-admin-btn-secondary"><FolderOpen size={16} /> Manage Categories</Link>
          <Link href="/admin/jobs/reports" className="cs-admin-btn-secondary"><Flag size={16} /> Report Queue</Link>
        </div>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-page-head"><div><h2>Recent Job Listings</h2><p>Latest records stored in Supabase.</p></div><Link href="/admin/jobs" className="cs-admin-btn-secondary">View All</Link></div>
        <div className="cs-admin-table-wrap"><table className="cs-admin-table">
          <thead><tr><th>Role</th><th>Company</th><th>Category</th><th>Location</th><th>Source</th><th>Actions</th></tr></thead>
          <tbody>{jobs.map((job) => <tr key={job.id}><td><strong>{job.title}</strong></td><td>{job.company}</td><td><span className="cs-admin-badge">{job.category}</span></td><td>{job.location}</td><td>{job.sourceName || job.source}</td><td>{job.source === "careersphere" ? <Link href={`/admin/jobs/${job.id}/edit`} className="cs-admin-btn-secondary">Edit</Link> : <Link href={`/jobs/${job.id}`} className="cs-admin-btn-secondary">View</Link>}</td></tr>)}{jobs.length === 0 && <tr><td colSpan={6} style={{ textAlign: "center", padding: 24 }}>No Supabase job records yet.</td></tr>}</tbody>
        </table></div>
      </div>
    </div>
  );
}
