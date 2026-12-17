"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { adminApi } from "@/lib/admin/apiClient";
import { migrateLegacyAdminData } from "@/lib/admin/legacyJobsMigration";

export default function AdminCategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadCategories() {
    setLoading(true);
    try {
      await migrateLegacyAdminData();
      const payload = await adminApi("/api/admin/categories");
      setCategories(payload.categories || []);
      setErrorMsg("");
    } catch (error) {
      setErrorMsg(error.message || "Unable to load categories.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { queueMicrotask(() => { void loadCategories(); }); }, []);

  async function handleAdd(event) {
    event.preventDefault();
    const cleaned = newCategory.trim();
    if (!cleaned) return setErrorMsg("Enter a category name first.");
    try {
      const payload = await adminApi("/api/admin/categories", { method: "POST", body: JSON.stringify({ name: cleaned }) });
      setCategories((current) => [...current, payload.category].sort((a, b) => a.name.localeCompare(b.name)));
      setNewCategory("");
      setErrorMsg("");
      toast.success(`Added category “${cleaned}”.`);
    } catch (error) {
      setErrorMsg(error.message || "Unable to save this category.");
      toast.error(error.message || "Unable to save this category.");
    }
  }

  async function handleRemove(category) {
    if (!window.confirm(`Remove “${category.name}” from available categories? Existing jobs keep their current category.`)) return;
    try {
      await adminApi(`/api/admin/categories?name=${encodeURIComponent(category.name)}`, { method: "DELETE" });
      setCategories((current) => current.filter((item) => item.id !== category.id));
      toast.info(`Removed category “${category.name}”.`);
    } catch (error) {
      setErrorMsg(error.message || "Unable to remove this category.");
    }
  }

  return (
    <div>
      <div className="cs-admin-page-head"><div><h1>Job Categories</h1><p>Manage categories stored in Supabase and used for job postings.</p></div></div>
      <div className="cs-admin-card">
        <form onSubmit={handleAdd} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
          <input type="text" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="Add category name..." maxLength={100} style={{ flex: "1 1 260px", padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: 8 }} />
          <button type="submit" className="cs-admin-btn"><Plus size={16} /> Add Category</button>
        </form>
        {errorMsg && <p style={{ color: "#dc2626", fontSize: 12.5, marginTop: -10, marginBottom: 14 }} role="alert">{errorMsg}</p>}
        <div className="cs-admin-table-wrap"><table className="cs-admin-table">
          <thead><tr><th>Category</th><th>Active Jobs</th><th>Actions</th></tr></thead>
          <tbody>
            {categories.map((category) => <tr key={category.id}><td><strong>{category.name}</strong></td><td>{category.activeJobs}</td><td><button type="button" className="cs-admin-btn-danger" onClick={() => handleRemove(category)}><Trash2 size={14} /> Remove</button></td></tr>)}
            {!loading && categories.length === 0 && <tr><td colSpan={3} style={{ textAlign: "center", padding: 24 }}>No categories found.</td></tr>}
            {loading && <tr><td colSpan={3} style={{ textAlign: "center", padding: 24 }}>Loading Supabase categories…</td></tr>}
          </tbody>
        </table></div>
      </div>
    </div>
  );
}
