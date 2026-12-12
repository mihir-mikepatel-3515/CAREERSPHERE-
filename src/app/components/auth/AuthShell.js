
"use client";

import { useState } from "react";
import Link from "next/link";

export default function AuthShell({ mode = "signin" }) {
  const isRegister = mode === "register";

  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    const formData = new FormData(event.currentTarget);
    const password = formData.get("password");
    const confirmPassword = formData.get("confirmPassword");

    if (isRegister && password !== confirmPassword) {
      setMessage("Passwords do not match. Please check and try again.");
      return;
    }

    setMessage(
      "Your form is ready. Account services will be connected when the backend is implemented."
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-layout">
        <div className="auth-intro">
          <Link href="/" className="auth-brand">
            <span className="brand-mark">C</span>
            <span>Career<span>Sphere</span></span>
          </Link>

          <div className="auth-intro-content">
            <span className="auth-eyebrow">YOUR CAREER. YOUR FUTURE.</span>

            <h1>
              {isRegister
                ? "Your next chapter starts here."
                : "Welcome back to your career journey."}
            </h1>

            <p>
              {isRegister
                ? "Create your account and bring your resume, portfolio, and job search together in one place."
                : "Continue building your professional profile, managing your applications, and discovering new opportunities."}
            </p>

            <div className="auth-benefits">
              <div>
                <span className="auth-benefit-icon">✦</span>
                <div>
                  <strong>AI-assisted resume builder</strong>
                  <p>Keep control of every resume change.</p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">▣</span>
                <div>
                  <strong>Professional portfolio</strong>
                  <p>Showcase your work with modern templates.</p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">⌕</span>
                <div>
                  <strong>India and global job discovery</strong>
                  <p>Explore opportunities that match your goals.</p>
                </div>
              </div>
            </div>
          </div>

          <p className="auth-copyright">
            © {2026} CareerSphere. All rights reserved.
          </p>
        </div>

        <div className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-mobile-brand">
              <Link href="/" className="auth-brand">
                <span className="brand-mark">C</span>
                <span>Career<span>Sphere</span></span>
              </Link>
            </div>

            <div className="auth-heading">
              <span className="section-eyebrow">
                {isRegister ? "GET STARTED" : "WELCOME BACK"}
              </span>

              <h2>
                {isRegister ? "Create your account" : "Sign in to CareerSphere"}
              </h2>

              <p>
                {isRegister
                  ? "Enter your details to create your candidate account."
                  : "Enter your account details to continue."}
              </p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="fullName">Full name</label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    autoComplete="name"
                    minLength={2}
                    maxLength={80}
                    required
                  />
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="phone">Phone number (optional)</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    placeholder="Enter your phone number"
                    autoComplete="tel"
                  />
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="password">Password</label>
                <div className="password-input-wrap">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    minLength={8}
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>

                {isRegister && (
                  <span className="auth-field-hint">
                    Use at least 8 characters.
                  </span>
                )}
              </div>

              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="confirmPassword">Confirm password</label>
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
              )}

              {!isRegister && (
                <div className="auth-form-options">
                  <label className="auth-checkbox">
                    <input type="checkbox" name="rememberMe" />
                    <span>Remember me</span>
                  </label>

                  <Link href="/forgot-password">
                    Forgot password?
                  </Link>
                </div>
              )}

              {message && (
                <div className="auth-message" role="status">
                  {message}
                </div>
              )}

              {isRegister && (
                <label className="auth-checkbox auth-terms">
                  <input type="checkbox" name="terms" required />
                  <span>
                    I agree to the <Link href="/terms">Terms of Service</Link>
                    {" "}and <Link href="/privacy">Privacy Policy</Link>.
                  </span>
                </label>
              )}

              <button type="submit" className="auth-submit">
                {isRegister ? "Create Account" : "Sign In"}
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <div className="auth-switch">
              {isRegister ? (
                <>
                  Already have an account?{" "}
                  <Link href="/signin">Sign in</Link>
                </>
              ) : (
                <>
                  Don&apos;t have an account?{" "}
                  <Link href="/register">Create account</Link>
                </>
              )}
            </div>

            <div className="auth-back-home">
              <Link href="/">← Back to homepage</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
