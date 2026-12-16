"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createAdminSession,
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASSCODE,
} from "@/lib/adminAuth";
import { useToast } from "@/context/ToastContext";

export default function AdminLoginPage() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState(DEMO_ADMIN_EMAIL);
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: passcode.trim(),
          role: "admin",
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        const msg = data?.message || "Invalid administrator credentials.";
        setError(msg);
        toast.error(msg);
        setLoading(false);
        return;
      }

      createAdminSession(email.trim().toLowerCase());
      toast.success("Signed in to Admin Panel.");
      router.push("/admin/dashboard");
    } catch {
      setError("Unable to reach authentication server.");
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
              Sign in to the CareerSphere Administration Panel to review demo
              listings, manage categories, and inspect local member records.
            </p>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere Admin</p>
        </section>

        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-heading">
              <span className="auth-eyebrow">DEMO ADMIN ACCESS</span>
              <h2>Administrator Sign In</h2>
              <p>Use the demo credentials below for local preview.</p>
            </div>

            <div className="auth-message">
              <strong>Demo Credentials</strong>
              <p>Email: <code>{DEMO_ADMIN_EMAIL}</code></p>
              <p>Passcode: <code>{DEMO_ADMIN_PASSCODE}</code></p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="auth-field">
                <label htmlFor="admin-email">Admin email</label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="admin-passcode">Admin passcode</label>
                <input
                  id="admin-passcode"
                  type="password"
                  value={passcode}
                  onChange={(event) => setPasscode(event.target.value)}
                  placeholder="Enter admin passcode"
                  required
                />
              </div>

              {error && (
                <div className="auth-message" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" className="auth-submit">
                Sign In to Admin Panel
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
