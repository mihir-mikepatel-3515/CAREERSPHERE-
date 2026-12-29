"use client";

import RoyalLoader from "@/app/components/common/RoyalLoader";
import { useRef, useState } from "react";
import Link from "next/link";

import { useToast } from "@/context/ToastContext";

export default function AdminLoginPage() {

  const submitting = useRef(false);
  const unavailable = "Administrator sign-in is temporarily unavailable. Please try again shortly.";
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: passcode,
          role: "admin",
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        const msg = res.status === 429 ? "Too many attempts. Please wait before trying again."
          : [400, 401, 403].includes(res.status) ? "Check your administrator email and password."
          : unavailable;
        setError(msg);
        toast.error(msg);
        submitting.current = false;
        setLoading(false);
        return;
      }

      toast.success("Signed in to Admin Panel.");
      window.location.replace("/admin/dashboard");
    } catch {
      setError(unavailable);
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-intro">
          <Link href="/" className="auth-brand">
            <span>✦</span>
            <span>Career<span>Sphere</span></span>
          </Link>

          <div className="auth-intro-content">
            <span className="auth-eyebrow">ADMINISTRATION PORTAL</span>
            <h1>Manage opportunities, categories, and members.</h1>
            <p>
              Sign in to manage CareerSphere settings and inspect local member
              records.
            </p>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere Admin</p>
        </section>

        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-heading">
              <span className="auth-eyebrow">ADMIN ACCESS</span>
              <h2>Administrator Sign In</h2>
              <p>Use the administrator credentials configured for this installation.</p>
            </div>

            <form aria-busy={loading} className="auth-form" onSubmit={handleSubmit}>
              <div className="auth-field">
                <label htmlFor="admin-email">Admin email</label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  aria-describedby={error ? "admin-error" : undefined}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="admin-passcode">Administrator password</label>
                <button type="button" className="cs-text-link" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"} password</button>
                <input
                  id="admin-passcode"
                  type={visible ? "text" : "password"}
                  value={passcode}
                  onChange={(event) => setPasscode(event.target.value)}
                  placeholder="Enter administrator passcode"
                  autoComplete="current-password"
                  aria-describedby={error ? "admin-error" : undefined}
                  required
                />
              </div>

              {error && (
                <div className="auth-message" id="admin-error" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" className="auth-submit" disabled={loading}>
                {loading ? <RoyalLoader variant="inline" label="Signing in…" /> : "Sign In to Admin Panel"}
              </button>
            </form>

            <div className="auth-back-home">
              <Link href="/">← Back to website</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
