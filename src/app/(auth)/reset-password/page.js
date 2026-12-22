"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Lock } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { createClient } from "@/lib/supabase/client";
import {
  getSupabaseConfigError,
  getSupabasePublicConfig,
} from "@/lib/supabase/config.mjs";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { resetPasswordWithToken } = useAuth();
  const toast = useToast();

  const tokenHash = searchParams.get("token_hash") || searchParams.get("token") || "";
  const isDemoFlow = searchParams.get("demo") === "1";
  const supabaseConfigured = Boolean(getSupabasePublicConfig());
  const [recoveryReady, setRecoveryReady] = useState(
    Boolean(tokenHash) && supabaseConfigured
  );
  const [checkingSession, setCheckingSession] = useState(
    (!tokenHash && supabaseConfigured) || isDemoFlow
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) return undefined;

    let cancelled = false;
    if (isDemoFlow) {
      fetch("/api/auth/reset-password", { cache: "no-store" })
        .then((res) => {
          if (cancelled) return;
          setRecoveryReady(res.ok);
          setCheckingSession(false);
        })
        .catch(() => {
          if (!cancelled) setCheckingSession(false);
        });
      return () => {
        cancelled = true;
      };
    }

    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      if (data?.user) {
        setRecoveryReady(true);
      }
      setCheckingSession(false);
    }).catch(() => {
      if (!cancelled) setCheckingSession(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === "PASSWORD_RECOVERY" || session?.user) {
        setRecoveryReady(true);
        setCheckingSession(false);
      }
    });

    return () => {
      cancelled = true;
      listener?.subscription?.unsubscribe();
    };
  }, [supabaseConfigured, isDemoFlow]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError("");

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    setLoading(true);
    const res = await resetPasswordWithToken({
      tokenHash: tokenHash.trim(),
      newPassword,
      confirmPassword,
    });
    setLoading(false);

    if (!res?.success) {
      const msg = res?.message || "Unable to reset password. Request a fresh recovery link.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setDone(true);
    toast.success("Password reset successful! Redirecting to Sign In...");
    window.setTimeout(() => {
      router.replace("/login");
    }, 1100);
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
            <span className="auth-eyebrow">SECURE PASSWORD RESET</span>
            <h1>Choose a new CareerSphere password.</h1>
            <p>
              Set a strong password with at least 8 characters. Once updated, you
              will be redirected to sign in.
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
              <span className="auth-eyebrow">NEW CREDENTIALS</span>
              <h2>{done ? "Password updated" : "Reset your password"}</h2>
              <p>
                {done
                  ? "Your password has been securely updated."
                  : "Enter your new password below."}
              </p>
            </div>

            {!supabaseConfigured ? (
              <div className="auth-message is-error" role="alert">
                {getSupabaseConfigError()}
              </div>
            ) : done ? (
              <div className="auth-message is-success" role="status">
                <CheckCircle2 size={18} />
                <span>Password reset successful! Redirecting to Sign In...</span>
              </div>
            ) : checkingSession ? (
              <div className="auth-message" role="status">
                <span>Verifying recovery session...</span>
              </div>
            ) : !recoveryReady ? (
              <div className="auth-form">
                <div className="auth-message is-error" role="alert">
                  Your password recovery link is missing or expired. Request a fresh link from Forgot Password.
                </div>
                <Link href="/forgot-password" className="auth-submit" style={{ textAlign: "center", textDecoration: "none" }}>
                  Request New Reset Link
                </Link>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-field">
                  <label htmlFor="reset-pw-new">New Password</label>
                  <div className="auth-input-wrap">
                    <Lock size={16} />
                    <input
                      id="reset-pw-new"
                      type="password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setError("");
                      }}
                      placeholder="At least 8 characters"
                      minLength={8}
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="reset-pw-confirm">Confirm New Password</label>
                  <div className="auth-input-wrap">
                    <Lock size={16} />
                    <input
                      id="reset-pw-confirm"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setError("");
                      }}
                      placeholder="Re-enter new password"
                      minLength={8}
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
                  {loading ? "Updating Password..." : "Save New Password"}
                </button>
              </form>
            )}

            <div className="auth-switch">
              Need a new reset link? <Link href="/forgot-password">Forgot Password</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="auth-page cs-auth-page">Loading reset form...</main>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
