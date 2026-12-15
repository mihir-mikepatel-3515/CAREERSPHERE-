"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";

import { createAdminJob, getManagedCategories } from "@/services/jobService";

export default function AdminNewJobPage() {
  const router = useRouter();
  const [categories, setCategories] = useState(["IT & Software", "Engineering", "Sales & Marketing", "Other"]);

  useEffect(() => {
    queueMicrotask(() => {
      const list = getManagedCategories();
      if (Array.isArray(list) && list.length > 0) setCategories(list);
    });
  }, []);

  const [form, setForm] = useState({
    title: "",
    company: "",
    location: "",
    country: "India",
    category: categories[0] || "IT & Software",
    workMode: "Hybrid",
    employmentType: "Full-time",
    experience: "1-3 years",
    minExperience: 1,
    maxExperience: 3,
    salary: "",
    salaryMin: 600000,
    salaryMax: 1200000,
    skills: "",
    description: "",
    responsibilities: "",
    requirements: "",
  });

  const [error, setError] = useState("");

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!form.title.trim() || !form.company.trim() || !form.location.trim()) {
      setError("Please complete Title, Company, and Location.");
      return;
    }

    const result = createAdminJob({
      ...form,
      title: form.title.trim(),
      company: form.company.trim(),
      location: form.location.trim(),
      salary: form.salary.trim() || "Competitive",
      minExperience: Number(form.minExperience) || 0,
      maxExperience: Number(form.maxExperience) || 0,
      salaryMin: Number(form.salaryMin) || 0,
      salaryMax: Number(form.salaryMax) || 0,
      skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
      responsibilities: form.responsibilities.split("\n").map((s) => s.trim()).filter(Boolean),
      requirements: form.requirements.split("\n").map((s) => s.trim()).filter(Boolean),
    });

    if (!result.success) {
      setError("Unable to save job in browser storage.");
      return;
    }

    router.push("/admin/jobs");
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Post New Job</h1>
          <p>Create a new job listing that appears immediately in Job Discovery.</p>
        </div>
        <Link href="/admin/jobs" className="cs-admin-btn-secondary">
          <ArrowLeft size={16} /> Back to Jobs
        </Link>
      </div>

      <div className="cs-admin-card">
        <form className="cs-admin-form" onSubmit={handleSubmit}>
          <div className="cs-admin-field">
            <label htmlFor="job-title">Job Title *</label>
            <input id="job-title" value={form.title} onChange={(e) => update("title", e.target.value)} required />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-company">Company *</label>
            <input id="job-company" value={form.company} onChange={(e) => update("company", e.target.value)} required />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-location">Location *</label>
            <input id="job-location" value={form.location} onChange={(e) => update("location", e.target.value)} placeholder="e.g. Ahmedabad, Gujarat" required />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-country">Country</label>
            <input id="job-country" value={form.country} onChange={(e) => update("country", e.target.value)} />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-category">Category</label>
            <select id="job-category" value={form.category} onChange={(e) => update("category", e.target.value)}>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-mode">Work Mode</label>
            <select id="job-mode" value={form.workMode} onChange={(e) => update("workMode", e.target.value)}>
              <option value="On-site">On-site</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
            </select>
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-type">Employment Type</label>
            <select id="job-type" value={form.employmentType} onChange={(e) => update("employmentType", e.target.value)}>
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Contract">Contract</option>
              <option value="Internship">Internship</option>
            </select>
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-salary">Display Salary</label>
            <input id="job-salary" value={form.salary} onChange={(e) => update("salary", e.target.value)} placeholder="e.g. 8 - 14 LPA" />
          </div>

          <div className="cs-admin-field is-full">
            <label htmlFor="job-skills">Skills (comma-separated)</label>
            <input id="job-skills" value={form.skills} onChange={(e) => update("skills", e.target.value)} placeholder="React, TypeScript, Node.js" />
          </div>

          <div className="cs-admin-field is-full">
            <label htmlFor="job-description">Role Description</label>
            <textarea id="job-description" rows={4} value={form.description} onChange={(e) => update("description", e.target.value)} />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-resp">Responsibilities (one per line)</label>
            <textarea id="job-resp" rows={4} value={form.responsibilities} onChange={(e) => update("responsibilities", e.target.value)} />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="job-req">Requirements (one per line)</label>
            <textarea id="job-req" rows={4} value={form.requirements} onChange={(e) => update("requirements", e.target.value)} />
          </div>

          {error && (
            <p className="cs-admin-field is-full" style={{ color: "#b91c1c", fontWeight: 600 }}>
              {error}
            </p>
          )}

          <div className="cs-admin-field is-full">
            <button type="submit" className="cs-admin-btn">
              <Save size={16} /> Publish Job Listing
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
