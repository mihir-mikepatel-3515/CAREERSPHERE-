"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const { verifyEmailWithToken } = useAuth();
  const toast = useToast();

  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState(token ? "verifying" : "missing");
  const [message, setMessage] = useState(
    token ? "Verifying your email address..." : "Missing verification token."
  );

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;

    verifyEmailWithToken(token).then((res) => {
      if (cancelled) return;
      if (res?.success) {
        setStatus("verified");
        setMessage("Your email address is now verified!");
        toast.success("Email verified successfully!");
      } else {
        setStatus("error");
        const err = res?.message || "Verification link is invalid or has expired.";
        setMessage(err);
        toast.error(err);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [token, verifyEmailWithToken, toast]);

  return (
    <main className="auth-page cs-auth-page">
      <div className="auth-layout">
        <section className="auth-intro">
          <Link href="/" className="auth-brand">
            <span>✦</span>
            <span>Career<span>Sphere</span></span>
          </Link>

          <div className="auth-intro-content">
            <span className="auth-eyebrow">EMAIL VERIFICATION</span>
            <h1>Confirm your CareerSphere account email.</h1>
            <p>
              Verified emails protect your Master Profile, resumes, and live
              portfolio links.
            </p>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere. All rights reserved.</p>
        </section>

        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-heading">
              <span className="auth-eyebrow">ACCOUNT SECURITY</span>
              <h2>Email Verification</h2>
            </div>

            {status === "verifying" && (
              <div className="auth-message" role="status">
                <MailCheck size={18} />
                <span>{message}</span>
              </div>
            )}

            {status === "verified" && (
              <div className="auth-message is-success" role="status">
                <CheckCircle2 size={18} />
                <span>{message}</span>
              </div>
            )}

            {(status === "error" || status === "missing") && (
              <div className="auth-message is-error" role="alert">
                <AlertCircle size={18} />
                <span>{message}</span>
              </div>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
              <Link href="/candidate/settings" className="auth-submit" style={{ textAlign: "center", textDecoration: "none", flex: 1 }}>
                Go to Account Settings
              </Link>
              <Link href="/candidate/dashboard" className="secondary-btn" style={{ textAlign: "center", textDecoration: "none" }}>
                Dashboard
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="auth-page cs-auth-page">Verifying email...</main>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
