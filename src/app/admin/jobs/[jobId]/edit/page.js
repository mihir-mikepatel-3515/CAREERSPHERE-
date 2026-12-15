"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";

import {
  getManagedCategories,
  getManagedJobById,
  updateAdminJob,
} from "@/services/jobService";

function AdminEditJobContent() {
  const params = useParams();
  const router = useRouter();
  const jobId = Array.isArray(params?.jobId) ? params.jobId[0] : params?.jobId;

  const [categories, setCategories] = useState(["IT & Software", "Engineering", "Sales & Marketing", "Other"]);
  const [form, setForm] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const cats = getManagedCategories();
      if (Array.isArray(cats) && cats.length > 0) setCategories(cats);
      const existing = getManagedJobById(jobId);
      if (existing) {
        setForm({
          title: existing.title || "",
          company: existing.company || "",
          location: existing.location || "",
          country: existing.country || "India",
          category: existing.category || "IT & Software",
          workMode: existing.workMode || "On-site",
          employmentType: existing.employmentType || "Full-time",
          salary: existing.salary || "",
          skills: Array.isArray(existing.skills) ? existing.skills.join(", ") : "",
          description: existing.description || "",
        });
      }
      setLoaded(true);
    });
  }, [jobId]);

  if (!loaded) {
    return <div>Loading job record...</div>;
  }

  if (!form) {
    return (
      <div className="cs-admin-card">
        <h2>Job listing not found</h2>
        <Link href="/admin/jobs" className="cs-admin-btn-secondary" style={{ marginTop: 12 }}>
          <ArrowLeft size={16} /> Back to Jobs
        </Link>
      </div>
    );
  }

  function handleSave(event) {
    event.preventDefault();
    updateAdminJob(jobId, {
      ...form,
      skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
    });
    router.push("/admin/jobs");
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Edit Job: {form.title}</h1>
          <p>Update job details stored in local admin overlay.</p>
        </div>
        <Link href="/admin/jobs" className="cs-admin-btn-secondary">
          <ArrowLeft size={16} /> Back to Jobs
        </Link>
      </div>

      <div className="cs-admin-card">
        <form className="cs-admin-form" onSubmit={handleSave}>
          <div className="cs-admin-field">
            <label htmlFor="edit-title">Job Title</label>
            <input id="edit-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="edit-company">Company</label>
            <input id="edit-company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} required />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="edit-location">Location</label>
            <input id="edit-location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="edit-category">Category</label>
            <select id="edit-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="cs-admin-field">
            <label htmlFor="edit-mode">Work Mode</label>
            <select id="edit-mode" value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })}>
              <option value="On-site">On-site</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
            </select>
          </div>

          <div className="cs-admin-field">
            <label htmlFor="edit-salary">Salary</label>
            <input id="edit-salary" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} />
          </div>

          <div className="cs-admin-field is-full">
            <label htmlFor="edit-skills">Skills (comma-separated)</label>
            <input id="edit-skills" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
          </div>

          <div className="cs-admin-field is-full">
            <label htmlFor="edit-desc">Description</label>
            <textarea id="edit-desc" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          <div className="cs-admin-field is-full">
            <button type="submit" className="cs-admin-btn">
              <Save size={16} /> Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminEditJobPage() {
  return (
    <Suspense fallback={<div>Loading job record...</div>}>
      <AdminEditJobContent />
    </Suspense>
  );
}
