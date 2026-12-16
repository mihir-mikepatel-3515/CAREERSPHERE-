"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getMembers } from "@/lib/memberAuth";

export default function AdminUsersPage() {
  const [members, setMembers] = useState([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    queueMicrotask(() => setMembers(getMembers()));
  }, []);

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
          <p>{members.length} candidate accounts registered in this browser.</p>
        </div>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-field" style={{ maxWidth: 360, marginBottom: 16 }}>
          <label htmlFor="admin-users-search">Search members</label>
          <input
            id="admin-users-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, email, or mobile..."
          />
        </div>

        <div className="cs-admin-table-wrap">
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Plan</th>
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
                    <span className={`cs-admin-badge ${member.plan === "pro" ? "is-green" : ""}`}>
                      {member.plan === "pro" ? "Pro" : "Free"}
                    </span>
                  </td>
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
                  <td colSpan={6} style={{ textAlign: "center", color: "#64748b", padding: 24 }}>
                    No registered members found in this browser yet.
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
