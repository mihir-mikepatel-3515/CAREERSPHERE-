"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, UserRound } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

function getSafeNextPath(nextParam) {
  if (
    typeof nextParam === "string" &&
    nextParam.startsWith("/") &&
    !nextParam.startsWith("//")
  ) {
    return nextParam;
  }
  return "/candidate/dashboard";
}

function MembershipFormContent({ mode = "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    ready,
    currentUser,
    serverAuthenticated,
    registerUser,
    loginUser,
    resendVerification,
  } = useAuth();
  const toast = useToast();

  const isRegister = mode === "register";
  const nextParam = searchParams.get("next");
  const redirectTarget = getSafeNextPath(nextParam);
  const confirmedEmail = searchParams.get("email") || "";
  const cameFromConfirmation = searchParams.get("confirmed") === "1";
  const nextQuery = nextParam ? `?next=${encodeURIComponent(redirectTarget)}` : "";

  const [form, setForm] = useState({
    name: "",
    email: confirmedEmail,
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  // Route Guard: redirect logged-in users once server cookie session is active (prevents proxy loops)
  useEffect(() => {
    if (ready && currentUser && serverAuthenticated && !cameFromConfirmation) {
      router.replace(redirectTarget);
    }
  }, [ready, currentUser, serverAuthenticated, cameFromConfirmation, router, redirectTarget]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError("");

    const email = form.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (isRegister) {
      if (form.name.trim().length < 2) {
        setError("Please enter your full name.");
        return;
      }
      if (form.password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
      if (form.password !== form.confirmPassword) {
        setError("Password and confirm password do not match.");
        return;
      }

      setLoading(true);
      const res = await registerUser({
        name: form.name,
        email,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });

      if (!res?.success) {
        const msg = res?.message || "Unable to register account.";
        setError(msg);
        toast.error(msg);
        setLoading(false);
        return;
      }

      if (res.needsEmailConfirmation) {
        setConfirmationEmail(res.email || email);
        setLoading(false);
        toast.success("Account created! Please check your email inbox to confirm your address.");
        return;
      }

      toast.success("Account created! Welcome to CareerSphere.");
      router.replace(redirectTarget);
      return;
    }

    if (!form.password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    const res = await loginUser({ email, password: form.password });

    if (!res?.success) {
      const msg = res?.message || "Invalid email or password.";
      if (res?.needsEmailConfirmation) {
        setConfirmationEmail(res.email || email);
      }
      setError(msg);
      toast.error(msg);
      setLoading(false);
      return;
    }

    toast.success(`Welcome back, ${res.user?.name || "Member"}!`);
    router.replace(redirectTarget);
  }

  return (
    <main className="auth-page cs-auth-page">
      <div className="auth-layout">
        {/* LEFT INTRODUCTION PANEL */}
        <section className="auth-intro">
          <Link href="/" className="auth-brand">
            <span>✦</span>
            <span>
              Career<span>Sphere</span>
            </span>
          </Link>

          <div className="auth-intro-content">
            <span className="auth-eyebrow">YOUR CAREER. YOUR FUTURE.</span>
            <h1>Build your professional identity with confidence.</h1>
            <p>
              Create one Master Profile, generate ATS-aware resumes and cover
              letters, and publish your live online portfolio website.
            </p>

            <div className="auth-benefits">
              <div>
                <span className="auth-benefit-icon">✦</span>
                <div>
                  <strong>Master Profile + AI Review</strong>
                  <p>
                    Paste career notes or upload PDF/DOCX CVs—you review and approve every update.
                  </p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">▤</span>
                <div>
                  <strong>All Resume Templates</strong>
                  <p>Switch layouts live and export clean A4 PDF or Word (.doc).</p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">◈</span>
                <div>
                  <strong>All Live Portfolio Designs</strong>
                  <p>Publish a shareable online portfolio straight from your profile.</p>
                </div>
              </div>
            </div>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere. All rights reserved.</p>
        </section>

        {/* RIGHT FORM PANEL */}
        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-mobile-brand">
              <Link href="/" className="auth-brand">
                <span>✦</span>
                <span>
                  Career<span>Sphere</span>
                </span>
              </Link>
            </div>

            <div className="auth-heading">
              <span className="auth-eyebrow">
                {isRegister ? "CREATE ACCOUNT" : "MEMBER SIGN IN"}
              </span>
              <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>
              <p>
                {isRegister
                  ? "Register once to save your Master Profile, resumes, and portfolios in this browser."
                  : "Sign in with your registered email and password."}
              </p>
            </div>

            {!isRegister && cameFromConfirmation && (
              <div className="auth-message is-success" role="status">
                Email confirmed. Sign in with your email address and the password you chose when you created your account.
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit}>
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-name">Full Name</label>
                  <div className="auth-input-wrap">
                    <UserRound size={16} />
                    <input
                      id="auth-name"
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={updateField}
                      placeholder="Alex Morgan"
                      autoComplete="name"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email">Email Address</label>
                <div className="auth-input-wrap">
                  <Mail size={16} />
                  <input
                    id="auth-email"
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={updateField}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="auth-password">Password</label>
                <div className="auth-input-wrap">
                  <Lock size={16} />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={form.password}
                    onChange={updateField}
                    placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    minLength={isRegister ? 8 : undefined}
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-confirm-password">Confirm Password</label>
                  <div className="auth-input-wrap">
                    <Lock size={16} />
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      value={form.confirmPassword}
                      onChange={updateField}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              )}

              {confirmationEmail && (
                <div className="auth-message is-success" role="status" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
                  <span>
                    Confirmation link sent to <strong>{confirmationEmail}</strong>. Please open your inbox and click the confirmation link before signing in.
                  </span>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={resending}
                    onClick={async () => {
                      setResending(true);
                      const resendRes = await resendVerification(confirmationEmail);
                      setResending(false);
                      if (resendRes?.success) {
                        toast.success(resendRes.message);
                      } else {
                        toast.error(resendRes?.message || "Unable to resend confirmation email.");
                      }
                    }}
                  >
                    {resending ? "Sending..." : "Resend Confirmation Email"}
                  </button>
                </div>
              )}

              {error && (
                <div className="auth-message is-error" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" className="auth-submit" disabled={loading}>
                {loading
                  ? isRegister
                    ? "Creating account..."
                    : "Signing in..."
                  : isRegister
                    ? "Create Account"
                    : "Sign In"}
              </button>
            </form>

            <div className="auth-switch">
              {isRegister ? (
                <>
                  Already have an account?{" "}
                  <Link href={`/login${nextQuery}`}>Sign In</Link>
                </>
              ) : (
                <>
                  New to CareerSphere?{" "}
                  <Link href={`/register${nextQuery}`}>Create Account</Link>
                  {" · "}
                  <Link href="/forgot-password">Forgot Password?</Link>
                </>
              )}
            </div>

            <div className="auth-back-home">
              <Link href="/">← Back to home</Link>
              {" · "}
              <Link href="/admin/login">Admin Panel</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function MembershipForm({ mode = "register" }) {
  return (
    <Suspense
      fallback={
        <main className="auth-page cs-auth-page">
          <div style={{ padding: "48px 24px", textAlign: "center" }}>
            Loading CareerSphere...
          </div>
        </main>
      }
    >
      <MembershipFormContent mode={mode} />
    </Suspense>
  );
}
