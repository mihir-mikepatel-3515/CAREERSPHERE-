"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function AdminUsersPage() {
  const [members, setMembers] = useState([]);
  const [query, setQuery] = useState("");
  const [loadError, setLoadError] = useState("");

  const [page,setPage] = useState(1);
  const [next,setNext] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/users?page=" + page, { cache: "no-store", signal:controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "Unable to load users.");
        setLoadError("");
        setNext(payload.next);
        setMembers(Array.isArray(payload.users) ? payload.users : []);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message || "Unable to load users.");
      });
    return () => controller.abort();
  }, [page]);

  const filtered = members.filter((member) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [member.name, member.email, member.mobile, member.id]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Registered Members</h1>
          <p>Page {page} · {members.length} accounts on this page</p>
          <button className="cs-admin-btn-secondary" disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>
          <button className="cs-admin-btn-secondary" disabled={!next || next <= page} onClick={() => setPage(next)}>Next</button>
        </div>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-field" style={{ maxWidth: 360, marginBottom: 16 }}>
          <label htmlFor="admin-users-search">Search this page</label>
          <input
            id="admin-users-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, email, or mobile..."
          />
        </div>

        <div className="cs-admin-table-wrap">
          {loadError && <p role="alert">{loadError}</p>}
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Verification</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => (
                <tr key={member.id}>
                  <td><strong>{member.name}</strong></td>
                  <td>{member.email}</td>
                  <td>{member.mobile || "—"}</td>
                  <td>
                    <span className={`cs-admin-badge ${member.emailVerified ? "is-green" : "is-amber"}`}>
                      {member.emailVerified ? "Verified" : "Pending"}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/admin/users/${member.id}`}
                      className="cs-admin-btn-secondary"
                    >
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#64748b", padding: 24 }}>
                    No registered members found in Supabase yet.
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
