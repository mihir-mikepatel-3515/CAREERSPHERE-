"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { getMembers, updateMember } from "@/lib/memberAuth";
import { useToast } from "@/context/ToastContext";

function AdminUserDetailsContent() {
  const params = useParams();
  const toast = useToast();
  const userId = Array.isArray(params?.userId) ? params.userId[0] : params?.userId;

  const [member, setMember] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const found = getMembers().find((item) => item.id === userId) || null;
      setMember(found);
      setLoaded(true);
    });
  }, [userId]);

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

  function toggleVerification() {
    const next = !member.emailVerified;
    const res = updateMember(member.id, {
      emailVerified: next,
      mobileVerified: next,
    });
    if (res.success) {
      setMember(res.member);
      toast.success(next ? "Member marked verified." : "Member marked unverified.");
    }
  }

  function togglePlan() {
    const nextPlan = member.plan === "pro" ? "free" : "pro";
    const res = updateMember(member.id, { plan: nextPlan });
    if (res.success) {
      setMember(res.member);
      toast.success(`Switched member to ${nextPlan === "pro" ? "Pro" : "Free"} plan.`);
    }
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
            <strong>Plan Tier</strong>
            <p>
              <span className={`cs-admin-badge ${member.plan === "pro" ? "is-green" : ""}`}>
                {member.plan === "pro" ? "Pro Plan" : "Free Plan"}
              </span>
            </p>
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
        </div>

        <div className="cs-admin-actions" style={{ marginTop: 20 }}>
          <button
            type="button"
            className="cs-admin-btn"
            onClick={toggleVerification}
          >
            {member.emailVerified ? "Mark Unverified" : "Mark Verified"}
          </button>
          <button
            type="button"
            className="cs-admin-btn-secondary"
            onClick={togglePlan}
          >
            {member.plan === "pro" ? "Switch to Free Plan" : "Grant Pro Plan"}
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
