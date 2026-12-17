"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { adminApi } from "@/lib/admin/apiClient";

function AdminEditJobContent() {
  const params = useParams();
  const router = useRouter();
  const jobId = Array.isArray(params?.jobId) ? params.jobId[0] : params?.jobId;
  const [categories, setCategories] = useState(["IT & Software", "Engineering", "Sales & Marketing", "Other"]);
  const [form, setForm] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi(`/api/admin/jobs?id=${encodeURIComponent(jobId)}`),
      adminApi("/api/admin/categories"),
    ]).then(([jobsPayload, categoriesPayload]) => {
      if (!active) return;
      const existing = (jobsPayload.jobs || []).find((job) => job.id === jobId && job.source === "careersphere");
      const cats = (categoriesPayload.categories || []).map((item) => item.name);
      if (cats.length) setCategories(cats);
      if (existing) setForm({
        title: existing.title || "",
        company: existing.company || "",
        location: existing.location || "",
        country: existing.country || "",
        category: existing.category || cats[0] || "Other",
        workMode: existing.workMode || "On-site",
        employmentType: existing.employmentType || "full-time",
        salaryMin: existing.salaryMin ?? "",
        salaryMax: existing.salaryMax ?? "",
        currency: existing.currency || "INR",
        skills: Array.isArray(existing.skills) ? existing.skills.join(", ") : "",
        description: existing.description || "",
      });
    }).catch((loadError) => {
      if (active) setError(loadError.message || "Unable to load the Supabase job listing.");
    }).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [jobId]);

  if (!loaded) return <div>Loading Supabase job record…</div>;
  if (error && !form) return <div className="cs-admin-card" role="alert">{error}</div>;
  if (!form) return <div className="cs-admin-card"><h2>Manually posted job not found</h2><Link href="/admin/jobs" className="cs-admin-btn-secondary" style={{ marginTop: 12 }}><ArrowLeft size={16} /> Back to Jobs</Link></div>;

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    try {
      await adminApi("/api/admin/jobs", {
        method: "PATCH",
        body: JSON.stringify({
          id: jobId,
          job: {
            ...form,
            salaryMin: form.salaryMin === "" ? null : Number(form.salaryMin),
            salaryMax: form.salaryMax === "" ? null : Number(form.salaryMax),
            skills: form.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
            description: form.description.slice(0, 600),
          },
        }),
      });
      router.push("/admin/jobs");
    } catch (saveError) {
      setError(saveError.message || "Unable to update this Supabase listing.");
    }
  }

  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  return (
    <div>
      <div className="cs-admin-page-head"><div><h1>Edit Job: {form.title}</h1><p>Update a manually posted CareerSphere listing in Supabase.</p></div><Link href="/admin/jobs" className="cs-admin-btn-secondary"><ArrowLeft size={16} /> Back to Jobs</Link></div>
      <div className="cs-admin-card"><form className="cs-admin-form" onSubmit={handleSave}>
        <div className="cs-admin-field"><label htmlFor="edit-title">Job Title</label><input id="edit-title" value={form.title} onChange={(event) => update("title", event.target.value)} required /></div>
        <div className="cs-admin-field"><label htmlFor="edit-company">Company</label><input id="edit-company" value={form.company} onChange={(event) => update("company", event.target.value)} required /></div>
        <div className="cs-admin-field"><label htmlFor="edit-location">Location</label><input id="edit-location" value={form.location} onChange={(event) => update("location", event.target.value)} required /></div>
        <div className="cs-admin-field"><label htmlFor="edit-country">Country</label><input id="edit-country" value={form.country} onChange={(event) => update("country", event.target.value)} /></div>
        <div className="cs-admin-field"><label htmlFor="edit-category">Category</label><select id="edit-category" value={form.category} onChange={(event) => update("category", event.target.value)}>{categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}</select></div>
        <div className="cs-admin-field"><label htmlFor="edit-mode">Work Mode</label><select id="edit-mode" value={form.workMode} onChange={(event) => update("workMode", event.target.value)}><option value="On-site">On-site</option><option value="Hybrid">Hybrid</option><option value="Remote">Remote</option></select></div>
        <div className="cs-admin-field"><label htmlFor="edit-type">Employment Type</label><select id="edit-type" value={form.employmentType} onChange={(event) => update("employmentType", event.target.value)}>{[["full-time", "Full-time"], ["part-time", "Part-time"], ["contract", "Contract"], ["freelance", "Freelance"], ["internship", "Internship"]].map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div>
        <div className="cs-admin-field"><label htmlFor="edit-currency">Currency</label><input id="edit-currency" value={form.currency} maxLength={8} onChange={(event) => update("currency", event.target.value)} /></div>
        <div className="cs-admin-field"><label htmlFor="edit-salary-min">Minimum salary</label><input id="edit-salary-min" type="number" min="0" value={form.salaryMin} onChange={(event) => update("salaryMin", event.target.value)} /></div>
        <div className="cs-admin-field"><label htmlFor="edit-salary-max">Maximum salary</label><input id="edit-salary-max" type="number" min="0" value={form.salaryMax} onChange={(event) => update("salaryMax", event.target.value)} /></div>
        <div className="cs-admin-field is-full"><label htmlFor="edit-skills">Skills (comma-separated)</label><input id="edit-skills" value={form.skills} onChange={(event) => update("skills", event.target.value)} /></div>
        <div className="cs-admin-field is-full"><label htmlFor="edit-desc">Description (600 characters max)</label><textarea id="edit-desc" rows={4} maxLength={600} value={form.description} onChange={(event) => update("description", event.target.value)} /></div>
        {error && <p role="alert" className="cs-admin-field is-full" style={{ color: "#b91c1c", fontWeight: 600 }}>{error}</p>}
        <div className="cs-admin-field is-full"><button type="submit" className="cs-admin-btn"><Save size={16} /> Save Changes</button></div>
      </form></div>
    </div>
  );
}

export default function AdminEditJobPage() {
  return <Suspense fallback={<div>Loading job record…</div>}><AdminEditJobContent /></Suspense>;
}
