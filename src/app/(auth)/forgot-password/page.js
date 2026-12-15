"use client";

import { useState } from "react";
import Link from "next/link";
import { getMembers } from "@/lib/memberAuth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function handleLookup(event) {
    event.preventDefault();
    setError("");
    setResult(null);

    const normalized = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setError("Please enter a valid email address.");
      return;
    }

    const member = getMembers().find(
      (item) => String(item.email || "").toLowerCase() === normalized
    );

    if (!member) {
      setError("No registered CareerSphere member was found with that email in this browser.");
      return;
    }

    const maskedMobile = String(member.mobile || "").replace(/^.*(\d{4})$/, "••••••$1");
    setResult({
      id: member.id,
      name: member.name,
      email: member.email,
      maskedMobile,
    });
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
            <span className="auth-eyebrow">ACCOUNT RECOVERY</span>
            <h1>Recover access to your CareerSphere workspace.</h1>
            <p>
              CareerSphere uses email and mobile OTP sign-in in this preview
              environment. Look up your registered email or update your recovery
              contact details.
            </p>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere. All rights reserved.</p>
        </section>

        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-heading">
              <span className="auth-eyebrow">MEMBER LOOKUP</span>
              <h2>Find your account</h2>
              <p>Enter the email address you registered with in this browser.</p>
            </div>

            <form className="auth-form" onSubmit={handleLookup}>
              <div className="auth-field">
                <label htmlFor="recover-email">Email address</label>
                <input
                  id="recover-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>

              {error && (
                <div className="auth-message" role="alert">
                  {error}
                </div>
              )}

              {result && (
                <div className="auth-message" role="status">
                  <strong>Account found: {result.name}</strong>
                  <p>Registered mobile ends in: {result.maskedMobile || "N/A"}</p>
                  <p>Demo verification OTP for sign-in: <code>123456</code></p>
                </div>
              )}

              <button type="submit" className="auth-submit">
                Check Account
              </button>
            </form>

            <div className="auth-switch">
              <Link href="/reset-password">Update registered mobile / reset access</Link>
              {" · "}
              <Link href="/signin">Back to Sign In</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
