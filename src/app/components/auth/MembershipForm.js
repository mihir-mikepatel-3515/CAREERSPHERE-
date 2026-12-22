"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, UserRound } from "lucide-react";

import Verification from "./Verification";
import { registerSchema, formatZodError } from "@/lib/authValidation";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  buildCandidateJobSearchUrl,
  parsePendingJobSearch,
  PENDING_JOB_SEARCH_KEY,
} from "@/lib/jobs/pending-search.mjs";

function getSafeNextPath(nextParam) {
  if (
    typeof nextParam === "string" &&
    nextParam.startsWith("/candidate/") && !/[\\\x00-\x1f]/.test(nextParam)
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

    loginUser,
    resendVerification,
  } = useAuth();
  const toast = useToast();

  const isRegister = mode === "register";
  const nextParam = searchParams.get("next");
  const redirectTarget = getSafeNextPath(nextParam);
  const confirmedEmail = searchParams.get("email") || "";
  const cameFromConfirmation = searchParams.get("confirmed") === "1";
  const isJobSearchFlow = searchParams.get("jobSearch") === "1";
  const jobSearchTimestamp = Number(searchParams.get("jobSearchTimestamp"));
  const jobSearchStorage = searchParams.get("jobSearchStorage") === "0" ? "0" : "1";
  const nextQueryParams = new URLSearchParams();
  if (nextParam) nextQueryParams.set("next", redirectTarget);
  if (isJobSearchFlow) {
    nextQueryParams.set("jobSearch", "1");
    nextQueryParams.set("jobSearchTimestamp", String(jobSearchTimestamp));
    nextQueryParams.set("jobSearchStorage", jobSearchStorage);
  }
  const nextQuery = nextQueryParams.size ? `?${nextQueryParams.toString()}` : "";

  const getPostAuthTarget = useCallback(() => {
    try {
      const rawPendingSearch = window.localStorage.getItem(PENDING_JOB_SEARCH_KEY);
      if (rawPendingSearch !== null) {
        const pendingSearch = parsePendingJobSearch(rawPendingSearch);
        const targetMatches = isJobSearchFlow && (
          pendingSearch &&
          pendingSearch.timestamp === jobSearchTimestamp &&
          buildCandidateJobSearchUrl(pendingSearch) === redirectTarget
        );
        window.localStorage.removeItem(PENDING_JOB_SEARCH_KEY);
        if (pendingSearch && targetMatches) return buildCandidateJobSearchUrl(pendingSearch);
      }
    } catch {
      if (isJobSearchFlow && jobSearchStorage === "0" && Number.isFinite(jobSearchTimestamp)) {
        const age = Date.now() - jobSearchTimestamp;
        if (age >= 0 && age <= 24 * 60 * 60 * 1000) return redirectTarget;
      }
    }

    if (isJobSearchFlow) {
      const age = Date.now() - jobSearchTimestamp;
      if (
        jobSearchStorage === "0" &&
        Number.isFinite(jobSearchTimestamp) &&
        age >= 0 &&
        age <= 24 * 60 * 60 * 1000
      ) {
        return redirectTarget;
      }
      return "/candidate/dashboard";
    }

    return redirectTarget;
  }, [isJobSearchFlow, jobSearchStorage, jobSearchTimestamp, redirectTarget]);

  const [form, setForm] = useState({
    name: "", username:"", mobile:"",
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
  const registrationInProgress = useRef(false);

  const [stage,setStage] = useState(null);
  useEffect(() => {
    if (!isRegister) return;
    const controller = new AbortController();
    fetch("/api/auth/register",{cache:"no-store",signal:controller.signal}).then(r=>r.json()).then(data=>{
      if (data.fields) setForm(previous=>({...previous,...data.fields}));
      setStage(data);
    }).catch(()=>{ if (!controller.signal.aborted) setError("Unable to load registration. Refresh to retry."); });
    return ()=>controller.abort();
  },[isRegister]);

  async function submitRegistration(action,code) {
    if (registrationInProgress.current) return;
    registrationInProgress.current = true;
    setLoading(true);
    setError("");
    try {
      const payload = !action || action==="start" ? {...form,action} :
        action==="create" ? {action,password:form.password,confirmPassword:form.confirmPassword} : {action,code};
      const response = await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data = await response.json();
      if (!response.ok) {
        if (response.status===410) setStage({demo:true});
        setError(data.message);
      } else if (data.success) {
        setForm({name:"",username:"",mobile:"",email:"",password:"",confirmPassword:""});
        if (data.needsEmailConfirmation) setConfirmationEmail(form.email);
        else {
          setStage({step:"done"});
          setTimeout(()=>window.location.replace(`/login${nextQuery}`),2500);
        }
      } else setStage(data);
    } catch { setError("Unable to reach registration. Please retry."); }
    finally {
      registrationInProgress.current = false;
      setLoading(false);
    }
  }

  // Route Guard: redirect logged-in users once server cookie session is active (prevents proxy loops)
  useEffect(() => {
    if (ready && currentUser && serverAuthenticated && !cameFromConfirmation && !loading) {
      router.replace(getPostAuthTarget());
    }
  }, [ready, currentUser, serverAuthenticated, cameFromConfirmation, loading, router, getPostAuthTarget]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError("");

    // Autofill and typing before hydration can precede React change events.
    const fields = new FormData(event.currentTarget);
    const email = (isRegister ? form.email : String(fields.get("email") ?? "")).trim().toLowerCase();
    if (!isRegister && email==="admin") return router.push("/admin/login");
    const usernameLogin = !isRegister && /^[a-z0-9_]{3,32}$/.test(email);
    if (!usernameLogin && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError(isRegister ? "Please enter a valid email address." : "Enter your email address or username.");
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

      const parsed = registerSchema.safeParse(form);
      if (!parsed.success) return setError(formatZodError(parsed.error));
      return submitRegistration(stage?.demo ? "start" : undefined);
    }

    const password = String(fields.get("password") ?? "");
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    const res = await loginUser({ email, password });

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
    router.replace(res.user?.role === "admin" ? redirectTarget : getPostAuthTarget());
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
                  : "Use your email or username and password."}
              </p>
            </div>

            {!isRegister && cameFromConfirmation && (
              <div className="auth-message is-success" role="status">
                Email confirmed. Sign in with your email address and the password you chose when you created your account.
              </div>
            )}

            {stage?.step ? <Verification key={stage.step} {...{stage,form,updateField,error,loading,submitRegistration,nextQuery}} /> :
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {isRegister && <>
                <small>{stage?.demo ? "1 of 4 · Details → Email → Mobile → Create" : "Account details · Confirm by email"}</small>
                {["username","mobile"].map(field => <div className="auth-field" key={field}>
                  <label htmlFor={field}>{field==="username"?"Username":"Mobile with country code"}</label>
                  <div className="auth-input-wrap"><UserRound size={16}/><input id={field} name={field} type={field==="mobile"?"tel":"text"} value={form[field]} onChange={updateField} required /></div>
                </div>)}
              </>}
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
                <label htmlFor="auth-email">{isRegister ? "Email Address" : "Email or username"}</label>
                <div className="auth-input-wrap">
                  <Mail size={16} />
                  <input
                    id="auth-email"
                    type={isRegister ? "email" : "text"}
                    name="email"
                    {...(isRegister ? { value: form.email, onChange: updateField } : {})}
                    placeholder="you@example.com"
                    autoComplete={isRegister ? "email" : "username"}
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
                    {...(isRegister ? { value: form.password, onChange: updateField } : {})}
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

              <button type="submit" className="auth-submit" disabled={loading || (isRegister && !stage)}>
                {loading
                  ? isRegister
                    ? "Creating account..."
                    : "Signing in..."
                  : isRegister
                    ? stage?.demo ? "Verify email" : "Create Account"
                    : "Sign In"}
              </button>
            </form>}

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
