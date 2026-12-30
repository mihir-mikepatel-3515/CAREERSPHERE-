"use client";
import RoyalLoader from "../common/RoyalLoader";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, LoaderCircle, Lock, Mail, UserRound } from "lucide-react";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";

import Phone from "./Phone";
import phoneStyles from "./Phone.module.css";
import Verification from "./Verification";
import { registerSchema, formatZodError } from "@/lib/authValidation";
import { useAuth } from "@/context/AuthContext";
import { recordLoginEvent } from "@/lib/onboardingState";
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
  const oauthErrorParam = searchParams.get("error") || "";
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
    firstName:"",lastName:"",country:"IN", mobile:"",
    email: confirmedEmail,
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [googleError, setGoogleError] = useState(() => oauthErrorParam);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const registrationInProgress = useRef(false);

  async function handleGoogleAuth() {
    if (googleLoading || loading) return;
    setError("");
    setGoogleError("");
    setGoogleLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        console.warn("Google OAuth unavailable: Supabase public auth configuration is missing.");
        throw new Error("Google sign-in is not configured in this environment.");
      }
      const target = getPostAuthTarget();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`;
      const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (oauthErr || !data?.url) {
        throw new Error(oauthErr?.message || "Unable to start Google sign-in right now.");
      }

      // Verify Supabase accepts the OAuth request before navigating away so provider errors stay inline.
      try {
        const probe = await fetch(data.url, { method: "GET", redirect: "manual" });
        if (!probe.ok && probe.type !== "opaqueredirect" && !(probe.status >= 300 && probe.status < 400)) {
          const payload = await probe.json().catch(() => null);
          const rawMsg = payload?.msg || payload?.error_description || payload?.message || "";
          if (/provider is not enabled/i.test(rawMsg)) {
            throw new Error("Google sign-in is not enabled in Supabase yet. Configure Google Client ID & Secret in Supabase Auth.");
          }
          throw new Error(rawMsg || "Unable to start Google sign-in right now.");
        }
      } catch (probeErr) {
        // Network/CORS errors on redirect mean the browser should follow the OAuth URL directly.
        if (probeErr instanceof Error && !/fetch|network|cors/i.test(probeErr.message)) {
          throw probeErr;
        }
      }

      window.location.assign(data.url);
    } catch (err) {
      const msg = err?.message || "Unable to start Google sign-in.";
      setGoogleError(msg);
      toast.error(msg);
      setGoogleLoading(false);
    }
  }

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
      const payload = !action || action==="start" ? {...form,action,next:redirectTarget} :
        action==="create" ? {action,password:form.password,confirmPassword:form.confirmPassword} : {action,code};
      const response = await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data = await response.json();
      if (!response.ok) {
        if (response.status===410) setStage({demo:true});
        setError(data.message);
      } else if (data.success) {
        setForm({firstName:"",lastName:"",country:"IN",mobile:"",email:"",password:"",confirmPassword:""});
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
    const target = getPostAuthTarget();
    try {
      const uid = currentUser?.id;
      if (uid && target.includes("template=")) {
        const parsedTarget = new URL(target, window.location.origin);
        const tpl = parsedTarget.searchParams.get("template");
        const acc = parsedTarget.searchParams.get("accent") || "";
        if (tpl) {
          window.localStorage.setItem(
            `careersphere-pending-template-${uid}`,
            JSON.stringify({ template: tpl, accent: acc, next: target })
          );
        }
      }
    } catch {
      // ignore storage errors
    }

    if (ready && currentUser && serverAuthenticated && !cameFromConfirmation && !loading) {
      router.replace(target);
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
      if (!form.firstName.trim() || !form.lastName.trim()) {
        setError("Please enter your first and last names.");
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
    const target = getPostAuthTarget();
    const uid = res.user?.id;
    if (uid) recordLoginEvent(uid);
    if ((res.profileCompletion ?? 0) < 20) {
      try {
        if (uid && target.includes("template=")) {
          const parsedTarget = new URL(target, window.location.origin);
          const tpl = parsedTarget.searchParams.get("template");
          const acc = parsedTarget.searchParams.get("accent") || "";
          if (tpl) {
            window.localStorage.setItem(
              `careersphere-pending-template-${uid}`,
              JSON.stringify({ template: tpl, accent: acc, next: target })
            );
          }
        }
      } catch {
        // ignore storage errors
      }
      router.replace("/candidate/dashboard?welcomeTour=1");
      return;
    }
    router.replace(target);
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
              Create a resume or CV, save your drafts and find your next job.
            </p>

            <div className="auth-benefits">
              <div>
                <span className="auth-benefit-icon">✦</span>
                <div>
                  <strong>Three ways to start</strong>
                  <p>
                    Start fresh, use a saved profile or paste resume text.
                  </p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">▤</span>
                <div>
                  <strong>Flexible templates</strong>
                  <p>Change designs and print or save as PDF.</p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">◈</span>
                <div>
                  <strong>Job search</strong>
                  <p>Save jobs and apply on the original listing site.</p>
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
                  ? "Save your resumes, CVs and favorite jobs."
                  : "Use your email address or username and password."}
              </p>
            </div>

            {!isRegister && cameFromConfirmation && (
              <div className="auth-message is-success" role="status">
                Email confirmed. Sign in with your email address and the password you chose when you created your account.
              </div>
            )}

            {!stage?.step && (
              <>
                <button
                  type="button"
                  className="auth-google-btn"
                  onClick={handleGoogleAuth}
                  disabled={googleLoading || loading}
                >
                  {googleLoading ? (
                    <LoaderCircle size={18} className="auth-google-spin" aria-hidden="true" />
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                  )}
                  <span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
                </button>
                {googleError && (
                  <div className="auth-message is-error" role="alert" style={{ marginTop: 10 }}>
                    {googleError}
                  </div>
                )}
                <div className="auth-divider" role="separator">
                  <span>or</span>
                </div>
              </>
            )}

            {stage?.step ? <Verification key={stage.step} {...{stage,form,updateField,error,loading,submitRegistration,nextQuery}} /> :
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {isRegister && <>
                <small>{stage?.demo ? "1 of 4 · Details → Email → Mobile → Create" : "Account details · Confirm by email"}</small>
                <div className={phoneStyles.names}>{["firstName","lastName"].map((field,i)=><div className="auth-field" key={field}><label htmlFor={field}>{i?"Last Name":"First Name"}</label><div className="auth-input-wrap"><UserRound size={16}/><input id={field} name={field} autoComplete={i?"family-name":"given-name"} value={form[field]} onChange={updateField} required /></div></div>)}</div>
                <Phone form={form} setForm={setForm}/>
              </>}
              <div className="auth-field">
                <label htmlFor="auth-email">Email Address</label>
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
                    aria-pressed={showPassword}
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
                      aria-pressed={showConfirmPassword}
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
                    ? <RoyalLoader variant="inline" label="Creating account…"/>
                    : <RoyalLoader variant="inline" label="Signing you in…"/>
                  : isRegister
                    ? "Create Account"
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
