"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { useToast } from "@/context/ToastContext";

function AdminUserDetailsContent() {
  const params = useParams();
  const toast = useToast();
  const userId = Array.isArray(params?.userId) ? params.userId[0] : params?.userId;

  const [member, setMember] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/users?id=${encodeURIComponent(userId || "")}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "Unable to load member details.");
        if (!cancelled) setMember(payload.user || null);
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.message || "Unable to load member details.");
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, toast]);

  if (!loaded) return <div>Loading member details...</div>;

  if (!member) {
    return (
      <div className="cs-admin-card">
        <h2>Member not found</h2>
        <Link href="/admin/users" className="cs-admin-btn-secondary" style={{ marginTop: 12 }}>
          <ArrowLeft size={16} /> Back to Users
        </Link>
      </div>
    );
  }

  async function confirmEmail() {
    const response = await fetch(`/api/admin/users/${encodeURIComponent(member.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailVerified: true }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(payload.message || "Unable to confirm the member's email.");
      return;
    }
    setMember((current) => ({ ...current, ...payload.user }));
    toast.success("Member email confirmed in Supabase.");
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>{member.name}</h1>
          <p>Member ID: {member.id}</p>
        </div>
        <Link href="/admin/users" className="cs-admin-btn-secondary">
          <ArrowLeft size={16} /> Back to Users
        </Link>
      </div>

      <div className="cs-admin-card">
        <div className="cs-admin-form">
          <div>
            <strong>Email</strong>
            <p>{member.email}</p>
          </div>
          <div>
            <strong>Mobile</strong>
            <p>{member.mobile || "Not provided"}</p>
          </div>
          <div>
            <strong>Joined</strong>
            <p>{member.createdAt ? new Date(member.createdAt).toLocaleString() : "N/A"}</p>
          </div>
          <div>
            <strong>Verification Status</strong>
            <p>
              <span className={`cs-admin-badge ${member.emailVerified ? "is-green" : "is-amber"}`}>
                {member.emailVerified ? "Verified" : "Unverified"}
              </span>
            </p>
          </div>
          <div>
            <strong>Profile Completion</strong>
            <p>
              <span className={`cs-admin-badge ${(member.profileCompletion ?? 0) >= 20 ? "is-green" : "is-amber"}`}>
                {member.profileCompletion ?? 0}%
              </span>
            </p>
          </div>
        </div>

        <h2>Synced workspace activity</h2>
        <p>Counts exclude drafts stored only in the candidate’s browser.</p>
        <dl className="cs-admin-form">
          {Object.entries(member.activity || {}).map(([label,value]) => (
            <div key={label}><dt>{label}</dt><dd style={{margin:0}}><strong>{value}</strong></dd></div>
          ))}
        </dl>
        <div className="cs-admin-actions" style={{ marginTop: 20 }}>
          <button
            type="button"
            className="cs-admin-btn"
            onClick={confirmEmail}
            disabled={member.demo || member.emailVerified}
          >
            {member.demo ? "Demo identity" : member.emailVerified ? "Email Confirmed" : "Confirm Email"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminUserDetailsPage() {
  return (
    <Suspense fallback={<div>Loading member details...</div>}>
      <AdminUserDetailsContent />
    </Suspense>
  );
}
