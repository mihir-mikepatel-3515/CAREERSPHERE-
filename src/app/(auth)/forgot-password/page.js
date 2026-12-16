"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Mail } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetResult, setResetResult] = useState(null);

  async function handleRequestReset(event) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    const res = await requestPasswordReset(email);
    setLoading(false);

    if (!res?.success) {
      const msg = res?.message || "Unable to issue reset link.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setResetResult(res);
    toast.success("Password reset token generated.");
  }

  return (
    <main className="auth-page cs-auth-page">
      <div className="auth-layout">
        <section className="auth-intro">
          <Link href="/" className="auth-brand">
            <span>✦</span>
            <span>Career<span>Sphere</span></span>
          </Link>

          <div className="auth-intro-content">
            <span className="auth-eyebrow">ACCOUNT RECOVERY</span>
            <h1>Reset your CareerSphere password securely.</h1>
            <p>
              Enter your registered email address to receive a signed 30-minute
              password reset token.
            </p>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere. All rights reserved.</p>
        </section>

        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-mobile-brand">
              <Link href="/" className="auth-brand">
                <span>✦</span>
                <span>Career<span>Sphere</span></span>
              </Link>
            </div>

            <div className="auth-heading">
              <span className="auth-eyebrow">
                {resetResult ? "TOKEN ISSUED · CHECK INBOX" : "PASSWORD RECOVERY"}
              </span>
              <h2>{resetResult ? "Reset link ready" : "Forgot your password?"}</h2>
              <p>
                {resetResult
                  ? `A signed password reset link for ${resetResult.email} is valid for 30 minutes.`
                  : "Enter the email address associated with your CareerSphere account."}
              </p>
            </div>

            {!resetResult ? (
              <form className="auth-form" onSubmit={handleRequestReset}>
                <div className="auth-field">
                  <label htmlFor="recover-email">Registered Email</label>
                  <div className="auth-input-wrap">
                    <Mail size={16} />
                    <input
                      id="recover-email"
                      type="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setError("");
                      }}
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div className="auth-message is-error" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="auth-submit" disabled={loading}>
                  {loading ? "Generating Reset Link..." : "Send Reset Link"}
                </button>
              </form>
            ) : (
              <div className="auth-form">
                <div className="auth-message is-success" role="status">
                  <CheckCircle2 size={18} />
                  <span>{resetResult.message}</span>
                </div>

                {resetResult.resetPath && (
                  <Link href={resetResult.resetPath} className="auth-submit" style={{ textAlign: "center", textDecoration: "none" }}>
                    Open Reset Password Page
                  </Link>
                )}

                <button
                  type="button"
                  className="secondary-btn"
                  style={{ width: "100%" }}
                  onClick={() => setResetResult(null)}
                >
                  Try Another Email
                </button>
              </div>
            )}

            <div className="auth-switch">
              Remembered your password? <Link href="/login">Back to Sign In</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
