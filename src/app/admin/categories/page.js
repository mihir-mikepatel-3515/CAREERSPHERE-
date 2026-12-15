"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import {
  getAllJobs,
  getManagedCategories,
  saveManagedCategories,
} from "@/services/jobService";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [newCategory, setNewCategory] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      setCategories(getManagedCategories());
      setJobs(getAllJobs());
    });
  }, []);

  function handleAdd(event) {
    event.preventDefault();
    const cleaned = newCategory.trim();
    if (!cleaned) return;
    const exists = categories.some(
      (item) => item.toLowerCase() === cleaned.toLowerCase()
    );
    if (exists) return;
    const next = [...categories, cleaned];
    saveManagedCategories(next);
    setCategories(next);
    setNewCategory("");
  }

  function handleRemove(category) {
    if (categories.length <= 1) return;
    const next = categories.filter((item) => item !== category);
    saveManagedCategories(next);
    setCategories(next);
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Job Categories</h1>
          <p>Manage industry categories available to new job postings.</p>
        </div>
      </div>

      <div className="cs-admin-card">
        <form onSubmit={handleAdd} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
          <input
            type="text"
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            placeholder="Add category name..."
            style={{
              flex: "1 1 260px",
              padding: "10px 12px",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          />
          <button type="submit" className="cs-admin-btn">
            <Plus size={16} /> Add Category
          </button>
        </form>

        <div className="cs-admin-table-wrap">
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Active Jobs</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category}>
                  <td><strong>{category}</strong></td>
                  <td>{jobs.filter((job) => job.category === category).length}</td>
                  <td>
                    <button
                      type="button"
                      className="cs-admin-btn-danger"
                      onClick={() => handleRemove(category)}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
