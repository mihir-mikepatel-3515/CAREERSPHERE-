"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, BriefcaseBusiness, Users, FolderOpen } from "lucide-react";

import { getAllJobs, getManagedCategories } from "@/services/jobService";

export default function AdminDashboardPage() {
  const [jobs, setJobs] = useState([]);
  const [members, setMembers] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    queueMicrotask(() => {
      setJobs(getAllJobs());
      setCategories(getManagedCategories());
    });
    fetch("/api/admin/users", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => setMembers(Array.isArray(payload?.users) ? payload.users : []))
      .catch(() => setMembers([]));
  }, []);

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Platform Overview</h1>
          <p>Manage opportunities, registered candidates, and industry categories.</p>
        </div>

        <Link href="/admin/jobs/new" className="cs-admin-btn">
          <Plus size={16} /> Post New Job
        </Link>
      </div>

      <section className="cs-admin-stats">
        <div className="cs-admin-stat-card">
          <span>Curated Job Listings</span>
          <strong>{jobs.length}</strong>
          <small>Sample + locally posted jobs; live feeds are searched separately</small>
        </div>

        <div className="cs-admin-stat-card">
          <span>Registered Members</span>
          <strong>{members.length}</strong>
            <small>Supabase Auth accounts</small>
        </div>

        <div className="cs-admin-stat-card">
          <span>Categories</span>
          <strong>{categories.length}</strong>
          <small>Industry filters</small>
        </div>

        <div className="cs-admin-stat-card">
          <span>Remote Roles</span>
          <strong>{jobs.filter((job) => job.workMode === "Remote").length}</strong>
          <small>Global &amp; hybrid ready</small>
        </div>
      </section>

      <div className="cs-admin-card">
        <div className="cs-admin-page-head">
          <div>
            <h2>Quick Management</h2>
            <p>Jump directly to core admin workflows.</p>
          </div>
        </div>

        <div className="cs-admin-actions">
          <Link href="/admin/jobs" className="cs-admin-btn">
            <BriefcaseBusiness size={16} /> Manage Jobs
          </Link>
          <Link href="/admin/users" className="cs-admin-btn-secondary">
            <Users size={16} /> View Members
          </Link>
          <Link href="/admin/categories" className="cs-admin-btn-secondary">
            <FolderOpen size={16} /> Manage Categories
          </Link>
        </div>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-page-head">
          <div>
            <h2>Recent Job Listings</h2>
            <p>Latest sample and locally posted listings managed in this panel.</p>
          </div>
          <Link href="/admin/jobs" className="cs-admin-btn-secondary">
            View All
          </Link>
        </div>

        <div className="cs-admin-table-wrap">
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Company</th>
                <th>Category</th>
                <th>Location</th>
                <th>Mode</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs.slice(0, 8).map((job) => (
                <tr key={job.id}>
                  <td><strong>{job.title}</strong></td>
                  <td>{job.company}</td>
                  <td><span className="cs-admin-badge">{job.category}</span></td>
                  <td>{job.location}</td>
                  <td>{job.workMode}</td>
                  <td>
                    <Link
                      href={`/admin/jobs/${job.id}/edit`}
                      className="cs-admin-btn-secondary"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="cs-admin-feed-note">
        Live job-provider results are fetched on demand in Job Discovery. They are not stored in this admin catalog, and the provider does not expose a global listing total.
      </p>
    </div>
  );
}
