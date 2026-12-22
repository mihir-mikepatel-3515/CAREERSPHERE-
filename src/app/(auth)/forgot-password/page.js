"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Mail } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import styles from "@/app/components/auth/Verification.module.css";

const OTP_LENGTH = 5;

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const sec = String(totalSec % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { requestPasswordReset } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetResult, setResetResult] = useState(null);
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(""));
  const [resendSec, setResendSec] = useState(30);
  const [remainingMs, setRemainingMs] = useState(300_000);
  const inputs = useRef([]);

  useEffect(() => {
    if (!resetResult?.demoMode || !resendSec) return;
    const t = setTimeout(() => setResendSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resetResult?.demoMode, resendSec]);

  useEffect(() => {
    if (!resetResult?.demoMode || !resetResult?.expiresAt) return;
    const t = setInterval(() => {
      setRemainingMs(Math.max(0, resetResult.expiresAt - Date.now()));
    }, 1000);
    return () => clearInterval(t);
  }, [resetResult?.demoMode, resetResult?.expiresAt]);

  function insertDigit(index, text) {
    if (!/^\d*$/.test(text) || (text.length > 1 && text.length !== OTP_LENGTH)) {
      setDigits(Array(OTP_LENGTH).fill(""));
      inputs.current[0]?.focus();
      return;
    }
    const numbers = text;
    const start = numbers.length === OTP_LENGTH ? 0 : index;
    const next = digits.slice();
    next.splice(start, numbers.length || 1, ...(numbers ? [...numbers] : [""]));
    setDigits(next.slice(0, OTP_LENGTH));
    inputs.current[Math.min(OTP_LENGTH - 1, start + numbers.length)]?.focus();
  }

  async function handleRequestReset(event) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    const res = await requestPasswordReset(email);
    setLoading(false);

    if (!res?.success) {
      const msg = res?.message || "Unable to start password recovery.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setResetResult(res);
    setDigits(Array(OTP_LENGTH).fill(""));
    setResendSec(30);
    if (res.expiresAt) setRemainingMs(Math.max(0, res.expiresAt - Date.now()));
    toast.success(res.demoMode ? "Demo OTP ready." : "Reset email requested.");
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    if (loading || !resetResult?.challengeId) return;
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          email,
          challengeId: resetResult.challengeId,
          code: digits.join(""),
        }),
      });
      const data = await res.json().catch(() => ({}));
      setLoading(false);
      if (!res.ok || !data?.success) {
        const msg = data?.message || "Invalid verification code.";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("OTP verified! Redirecting to reset password...");
      router.push(data.resetPath || "/reset-password?demo=1");
    } catch {
      setLoading(false);
      setError("Unable to verify OTP right now.");
    }
  }

  async function handleResendOtp() {
    if (loading || resendSec > 0) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend", email }),
      });
      const data = await res.json().catch(() => ({}));
      setLoading(false);
      if (!res.ok || !data?.success) {
        const msg = data?.message || "Unable to resend OTP.";
        setError(msg);
        return;
      }
      setResetResult(data);
      setDigits(Array(OTP_LENGTH).fill(""));
      setResendSec(30);
      if (data.expiresAt) setRemainingMs(Math.max(0, data.expiresAt - Date.now()));
      inputs.current[0]?.focus();
      toast.success("New Demo OTP challenge generated.");
    } catch {
      setLoading(false);
      setError("Unable to resend OTP right now.");
    }
  }

  const expired = resetResult?.expiresAt ? remainingMs <= 0 : false;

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
              Enter your registered email address to verify your identity and reset your password.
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
                {resetResult?.demoMode
                  ? "DEMO OTP VERIFICATION"
                  : resetResult
                    ? "EMAIL SENT · CHECK INBOX"
                    : "PASSWORD RECOVERY"}
              </span>
              <h2>
                {resetResult?.demoMode
                  ? "Verify recovery OTP"
                  : resetResult
                    ? "Check your email inbox"
                    : "Forgot your password?"}
              </h2>
              <p>
                {resetResult?.demoMode
                  ? `Enter the 5-digit code for ${email}.`
                  : resetResult
                    ? `If an account exists for ${resetResult.email}, we sent a password recovery link to your inbox.`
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
                  {loading ? "Starting Recovery..." : "Continue"}
                </button>
              </form>
            ) : resetResult.demoMode ? (
              <form className={styles.panel} onSubmit={handleVerifyOtp}>
                <div className="auth-message is-success" role="status">
                  Demo Mode: No message was sent. Use OTP 12345 to reset your password.
                </div>

                <small>
                  {expired
                    ? "Code expired. Request a new code below."
                    : `Expires in ${formatCountdown(remainingMs)}`}
                </small>

                <div className={styles.digits} role="group" aria-label="recovery otp code">
                  {digits.map((value, index) => (
                    <input
                      key={index}
                      ref={(node) => {
                        inputs.current[index] = node;
                      }}
                      aria-label={`recovery digit ${index + 1}`}
                      autoComplete={index ? "off" : "one-time-code"}
                      inputMode="numeric"
                      pattern="[0-9]"
                      maxLength={1}
                      required
                      value={value}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => insertDigit(index, e.target.value)}
                      onPaste={(e) => {
                        e.preventDefault();
                        insertDigit(index, e.clipboardData.getData("text"));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Backspace" && !value && index) {
                          e.preventDefault();
                          insertDigit(index - 1, "");
                        }
                      }}
                    />
                  ))}
                </div>

                {error && (
                  <div className="auth-message is-error" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="auth-submit" disabled={loading || expired}>
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>

                <button type="button" disabled={loading || resendSec > 0} onClick={handleResendOtp}>
                  {resendSec ? `Resend in ${resendSec}s` : "Resend OTP"}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setResetResult(null);
                    setError("");
                    setDigits(Array(OTP_LENGTH).fill(""));
                  }}
                >
                  Change email
                </button>
              </form>
            ) : (
              <div className="auth-form">
                <div className="auth-message is-success" role="status">
                  <CheckCircle2 size={18} />
                  <span>{resetResult.message}</span>
                </div>

                <Link href="/login" className="auth-submit" style={{ textAlign: "center", textDecoration: "none" }}>
                  Back to Sign In
                </Link>
              </div>
            )}

            <div className="auth-switch">
              Remember your password? <Link href="/login">Sign In</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
