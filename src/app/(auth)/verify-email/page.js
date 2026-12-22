"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentUser, verifyEmailWithToken, resendVerification } = useAuth();
  const toast = useToast();

  const tokenHash = searchParams.get("token_hash") || searchParams.get("token") || "";
  const tokenType = searchParams.get("type") || "signup";
  const verifiedParam = searchParams.get("verified") === "1";
  const errorParam = searchParams.get("error") || "";
  const next = searchParams.get("next");
  const nextQuery = next?.startsWith("/candidate/") ? "&next="+encodeURIComponent(next) : "";
  const confirmedEmail = searchParams.get("email") || "";
  const [redirectCountdown, setRedirectCountdown] = useState(5);

  const [status, setStatus] = useState(() => {
    if (errorParam) return "error";
    if (verifiedParam || currentUser?.emailVerified) return "verified";
    if (tokenHash) return "verifying";
    return "missing";
  });
  const [message, setMessage] = useState(() => {
    if (errorParam) return errorParam;
    if (verifiedParam || currentUser?.emailVerified) {
      return "Thank you for confirming your email address!";
    }
    if (tokenHash) return "Verifying your email address...";
    return "Open the confirmation link from your email inbox to verify your account.";
  });
  const [resendEmail, setResendEmail] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!tokenHash || verifiedParam || errorParam) return undefined;
    let cancelled = false;

    verifyEmailWithToken(tokenHash, tokenType).then((res) => {
      if (cancelled) return;
      if (res?.success) {
        setStatus("verified");
        setMessage("Your email address is now verified!");
        toast.success("Email verified successfully!");
      } else {
        setStatus("error");
        const err = res?.message || "Verification link is invalid or has expired.";
        setMessage(err);
        toast.error(err);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [tokenHash, tokenType, verifiedParam, errorParam, verifyEmailWithToken, toast]);

  useEffect(() => {
    if (!verifiedParam) return undefined;

    const countdown = window.setInterval(() => {
      setRedirectCountdown((remaining) => Math.max(remaining - 1, 0));
    }, 1000);
    const emailQuery = confirmedEmail
      ? `&email=${encodeURIComponent(confirmedEmail)}`
      : "";
    const redirect = window.setTimeout(() => {
      router.replace(`/login?confirmed=1${nextQuery}${emailQuery}`);
    }, 5000);

    return () => {
      window.clearInterval(countdown);
      window.clearTimeout(redirect);
    };
  }, [verifiedParam, confirmedEmail, nextQuery, router]);

  async function handleResend(event) {
    event.preventDefault();
    setSending(true);
    const res = await resendVerification(resendEmail || currentUser?.email);
    setSending(false);
    if (res?.success) {
      toast.success(res.message);
      setMessage(res.message);
    } else {
      toast.error(res?.message || "Unable to resend confirmation email.");
    }
  }

  const isAlreadyVerified = status === "verified" || (Boolean(currentUser?.emailVerified) && !errorParam);

  return (
    <main className="auth-page cs-auth-page">
      <div className="auth-layout">
        <section className="auth-intro">
          <Link href="/" className="auth-brand">
            <span>✦</span>
            <span>Career<span>Sphere</span></span>
          </Link>

          <div className="auth-intro-content">
            <span className="auth-eyebrow">EMAIL VERIFICATION</span>
            <h1>Confirm your CareerSphere account email.</h1>
            <p>
              Verified emails protect your Master Profile, resumes, and live
              portfolio links.
            </p>
          </div>

          <p className="auth-copyright">© 2026 CareerSphere. All rights reserved.</p>
        </section>

        <section className="auth-form-side">
          <div className="auth-form-card">
            <div className="auth-heading">
              <span className="auth-eyebrow">ACCOUNT SECURITY</span>
              <h2>Email Verification</h2>
            </div>

            {!isAlreadyVerified && status === "verifying" && (
              <div className="auth-message" role="status">
                <MailCheck size={18} />
                <span>{message}</span>
              </div>
            )}

            {isAlreadyVerified && (
              <div className="auth-message is-success" role="status">
                <CheckCircle2 size={18} />
                <span>
                  {verifiedParam
                    ? `${message} Redirecting you to sign in in ${redirectCountdown} seconds.`
                    : status === "verified"
                      ? message
                      : "Your email address is verified and active!"}
                </span>
              </div>
            )}

            {!isAlreadyVerified && (status === "error" || status === "missing") && (
              <div className="auth-form">
                <div className="auth-message is-error" role="alert">
                  <AlertCircle size={18} />
                  <span>{message}</span>
                </div>

                <form onSubmit={handleResend} style={{ display: "grid", gap: 10, marginTop: 10 }}>
                  {!currentUser?.email && (
                    <input
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="Enter your account email"
                      required
                    />
                  )}
                  <button type="submit" className="secondary-btn" disabled={sending}>
                    {sending ? "Sending..." : "Resend Confirmation Email"}
                  </button>
                </form>
              </div>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
              <Link
                href={
                  verifiedParam
                    ? `/login?confirmed=1${nextQuery}${confirmedEmail ? `&email=${encodeURIComponent(confirmedEmail)}` : ""}`
                    : currentUser
                      ? "/candidate/dashboard"
                      : "/login"
                }
                className="auth-submit"
                style={{ textAlign: "center", textDecoration: "none", flex: 1 }}
              >
                {verifiedParam ? "Sign In Now" : currentUser ? "Open Dashboard" : "Sign In"}
              </Link>
              {currentUser && (
                <Link href="/candidate/settings" className="secondary-btn" style={{ textAlign: "center", textDecoration: "none" }}>
                  Settings
                </Link>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="auth-page cs-auth-page">Verifying email...</main>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
