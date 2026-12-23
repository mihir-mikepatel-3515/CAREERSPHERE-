"use client";

const OVERLAY_KEY = "careersphere-admin-jobs";
const CATEGORIES_KEY = "careersphere-admin-categories";
const IMPORTED_KEY = "careersphere-admin-supabase-migration-v1";

export async function migrateLegacyAdminData() {
  if (typeof window === "undefined" || localStorage.getItem(IMPORTED_KEY) === "done") return;
  let overlay = {};
  let categories = [];
  try { overlay = JSON.parse(localStorage.getItem(OVERLAY_KEY) || "{}"); } catch { overlay = {}; }
  try { categories = JSON.parse(localStorage.getItem(CATEGORIES_KEY) || "[]"); } catch { categories = []; }
  const jobs = Array.isArray(overlay?.added) ? overlay.added : [];
  if (!jobs.length && (!Array.isArray(categories) || !categories.length)) {
    localStorage.setItem(IMPORTED_KEY, "done");
    return;
  }
  try {
    const response = await fetch("/api/admin/jobs/import-local", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobs, categories: Array.isArray(categories) ? categories : [] }),
    });
    if (response.ok) localStorage.setItem(IMPORTED_KEY, "done");
  } catch {
    // Retry the transfer next time an admin page is opened.
  }
}
