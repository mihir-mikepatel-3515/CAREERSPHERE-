"use client";

import { useState } from "react";
import Link from "next/link";
import { getMembers, updateMember } from "@/lib/memberAuth";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [accountName, setAccountName] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function handleReset(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    const member = getMembers().find(
      (item) => String(item.email || "").toLowerCase() === normalizedEmail
    );

    if (!member) {
      setError("No registered member found with that email in this browser.");
      return;
    }

    if (
      String(accountName || "").trim().toLowerCase() !==
      String(member.name || "").trim().toLowerCase()
    ) {
      setError("Registered full name does not match this account.");
      return;
    }

    const digits = newMobile.replace(/\D/g, "");
    if (!/^\d{7,15}$/.test(digits)) {
      setError("Please enter a valid new mobile number (7 to 15 digits).");
      return;
    }

    const result = updateMember(member.id, { mobile: newMobile.trim() });
    if (!result.success) {
      setError(result.message || "Unable to update member details.");
      return;
    }

    setMessage("Your registered mobile number has been updated. You can now sign in with demo OTP 123456.");
    setNewMobile("");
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
            <span className="auth-eyebrow">UPDATE ACCESS DETAILS</span>
            <h1>Reset your verification contact.</h1>
            <p>
              Update the mobile number associated with your local CareerSphere
              member account so you can continue signing in seamlessly.
            </p>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere. All rights reserved.</p>
        </section>

        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-heading">
              <span className="auth-eyebrow">LOCAL ACCOUNT RESET</span>
              <h2>Update verification mobile</h2>
              <p>Enter your registered email and your new mobile number.</p>
            </div>

            <form className="auth-form" onSubmit={handleReset}>
              <div className="auth-field">
                <label htmlFor="reset-email">Registered email</label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="reset-name">Registered full name</label>
                <input
                  id="reset-name"
                  type="text"
                  value={accountName}
                  onChange={(event) => setAccountName(event.target.value)}
                  placeholder="Verify your registered name"
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="reset-mobile">New mobile number</label>
                <input
                  id="reset-mobile"
                  type="tel"
                  value={newMobile}
                  onChange={(event) => setNewMobile(event.target.value)}
                  placeholder="Enter 7 to 15 digit mobile number"
                  maxLength={18}
                  required
                />
              </div>

              {error && (
                <div className="auth-message" role="alert">
                  {error}
                </div>
              )}

              {message && (
                <div className="auth-message" role="status">
                  {message}
                </div>
              )}

              <button type="submit" className="auth-submit">
                Update Access Details
              </button>
            </form>

            <div className="auth-switch">
              <Link href="/signin">Proceed to Sign In</Link>
              {" · "}
              <Link href="/forgot-password">Back to Lookup</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
