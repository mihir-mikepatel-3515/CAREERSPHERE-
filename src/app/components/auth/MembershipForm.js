
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  createMemberSession,
  findMember,
  getMembers,
  registerMember,
} from "@/lib/memberAuth";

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
  const isRegister = mode === "register";
  const nextParam = searchParams.get("next");
  const redirectTarget = getSafeNextPath(nextParam);
  const nextQuery = nextParam ? `?next=${encodeURIComponent(redirectTarget)}` : "";

  const [step, setStep] = useState("details");
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    mobileOtp: "",
    emailOtp: "",
  });

  const [pendingMember, setPendingMember] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const DEMO_OTP = "123456";

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  function validateDetails() {
    if (isRegister && form.name.trim().length < 2) {
      return "Please enter your full name.";
    }

    const email = form.email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return "Please enter a valid email address.";
    }

    if (!/^[6-9]\d{9}$/.test(form.mobile.trim())) {
      return "Please enter a valid 10-digit Indian mobile number.";
    }

    return "";
  }

  function handleContinue(event) {
    event.preventDefault();
    setError("");

    const validationError = validateDetails();

    if (validationError) {
      setError(validationError);
      return;
    }

    const email = form.email.trim().toLowerCase();
    const mobile = form.mobile.trim();

    if (isRegister) {
      const members = getMembers();

      const duplicate = members.find(
        (member) =>
          member.email.toLowerCase() === email ||
          member.mobile === mobile
      );

      if (duplicate) {
        setError(
          "This email or mobile number is already registered. Please sign in."
        );
        return;
      }

      setPendingMember({
        id: `MEM-${Date.now()}`,
        name: form.name.trim(),
        email,
        mobile,
        emailVerified: false,
        mobileVerified: false,
        profile: {},
        createdAt: new Date().toISOString(),
      });
    } else {
      const member = findMember(email, mobile);

      if (!member) {
        setError(
          "Member not found. Please check your details or register first."
        );
        return;
      }

      setPendingMember(member);
    }

    setStep("verification");
    setError("");
  }

  function handleVerify(event) {
    event.preventDefault();
    setError("");

    if (!/^\d{6}$/.test(form.mobileOtp)) {
      setError("Please enter a valid 6-digit mobile OTP.");
      return;
    }

    if (!/^\d{6}$/.test(form.emailOtp)) {
      setError("Please enter a valid 6-digit email OTP.");
      return;
    }

    if (
      form.mobileOtp !== DEMO_OTP ||
      form.emailOtp !== DEMO_OTP
    ) {
      setError("Incorrect OTP. Please check both OTP fields.");
      return;
    }

    if (!pendingMember) {
      setError("Your verification session expired. Please try again.");
      setStep("details");
      return;
    }

    setLoading(true);

    try {
      let verifiedMember = {
        ...pendingMember,
        emailVerified: true,
        mobileVerified: true,
        verifiedAt: new Date().toISOString(),
      };

      if (isRegister) {
        const result = registerMember(verifiedMember);

        if (!result.success) {
          setError(result.message);
          setLoading(false);
          return;
        }

        verifiedMember = result.member;
      }

      createMemberSession(verifiedMember);

      router.push(redirectTarget);
    } catch (err) {
      console.error("Membership verification error:", err);
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  function handleBack() {
    setStep("details");
    setPendingMember(null);
    setError("");

    setForm((previous) => ({
      ...previous,
      mobileOtp: "",
      emailOtp: "",
    }));
  }

  return (
    <main className="auth-page">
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
            <span className="auth-eyebrow">
              YOUR CAREER. YOUR FUTURE.
            </span>

            <h1>
              Build your professional identity with confidence.
            </h1>

            <p>
              Create your professional profile, build impressive
              resumes and publish your online portfolio with CareerSphere.
            </p>

            <div className="auth-benefits">
              <div>
                <span className="auth-benefit-icon">✦</span>
                <div>
                  <strong>AI-Powered Profile</strong>
                  <p>
                    Turn your career information into an organized
                    professional profile.
                  </p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">▤</span>
                <div>
                  <strong>20 Resume Templates</strong>
                  <p>
                    Choose a professional resume design that matches
                    your career goals.
                  </p>
                </div>
              </div>

              <div>
                <span className="auth-benefit-icon">◈</span>
                <div>
                  <strong>Online Portfolio</strong>
                  <p>
                    Publish your professional portfolio and share
                    it with companies.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="auth-copyright">
       © 2026 CareerSphere. All rights reserved.
          </p>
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

            {step === "details" ? (
              <>
                <div className="auth-heading">
                  <span className="auth-eyebrow">
                    {isRegister ? "JOIN CAREERSPHERE" : "MEMBER ACCESS"}
                  </span>

                  <h2>
                    {isRegister
                      ? "Create your account"
                      : "Welcome back"}
                  </h2>

                  <p>
                    {isRegister
                      ? "Enter your basic details to become a CareerSphere member."
                      : "Enter your registered details to continue to your profile."}
                  </p>
                </div>

                <form
                  className="auth-form"
                  onSubmit={handleContinue}
                >
                  {isRegister && (
                    <div className="auth-field">
                      <label htmlFor="name">Full name</label>
                      <input
                        id="name"
                        name="name"
                        type="text"
                        placeholder="Enter your full name"
                        value={form.name}
                        onChange={updateField}
                        autoComplete="name"
                        maxLength={100}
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
                      value={form.email}
                      onChange={updateField}
                      autoComplete="email"
                      maxLength={150}
                    />
                  </div>

                  <div className="auth-field">
                    <label htmlFor="mobile">Mobile number</label>
                    <input
                      id="mobile"
                      name="mobile"
                      type="tel"
                      placeholder="Enter 10-digit mobile number"
                      value={form.mobile}
                      onChange={updateField}
                      autoComplete="tel"
                      inputMode="numeric"
                      maxLength={10}
                    />
                    <span className="auth-field-hint">
                      Indian mobile number with 10 digits.
                    </span>
                  </div>

                  {error && (
                    <div className="auth-message" role="alert">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="auth-submit"
                  >
                    {isRegister
                      ? "Continue to Verification →"
                      : "Continue to Sign In →"}
                  </button>
                </form>

                <div className="auth-switch">
                  {isRegister ? (
                    <>
                      Already have an account?{" "}
                      <Link href={`/signin${nextQuery}`}>Sign in</Link>
                    </>
                  ) : (
                    <>
                      New to CareerSphere?{" "}
                      <Link href={`/register${nextQuery}`}>Create an account</Link>
                    </>
                  )}
                </div>

                <div className="auth-back-home">
                  <Link href="/">← Back to homepage</Link>
                </div>
              </>
            ) : (
              <>
                <div className="auth-heading">
                  <span className="auth-eyebrow">
                    ACCOUNT VERIFICATION
                  </span>

                  <h2>Verify your account</h2>

                  <p>
                    Complete mobile and email verification to
                    continue to your CareerSphere profile.
                  </p>
                </div>

                <div className="auth-message">
                  <strong>Verification details</strong>
                  <p>Email: {pendingMember?.email}</p>
                  <p>Mobile: +91 {pendingMember?.mobile}</p>
                </div>

                <form
                  className="auth-form"
                  onSubmit={handleVerify}
                >
                  <div className="auth-field">
                    <label htmlFor="mobileOtp">Mobile OTP</label>
                    <input
                      id="mobileOtp"
                      name="mobileOtp"
                      type="text"
                      placeholder="Enter 6-digit mobile OTP"
                      value={form.mobileOtp}
                      onChange={updateField}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                    />
                  </div>

                  <div className="auth-field">
                    <label htmlFor="emailOtp">Email OTP</label>
                    <input
                      id="emailOtp"
                      name="emailOtp"
                      type="text"
                      placeholder="Enter 6-digit email OTP"
                      value={form.emailOtp}
                      onChange={updateField}
                      inputMode="numeric"
                      maxLength={6}
                    />
                  </div>

                  <div className="auth-message">
                    <strong>Frontend demonstration OTP</strong>
                    <p>
                      Enter <strong>123456</strong> in both fields.
                      Actual SMS and email OTP delivery will be
                      connected during backend development.
                    </p>
                  </div>

                  {error && (
                    <div className="auth-message" role="alert">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="auth-submit"
                    disabled={loading}
                  >
                    {loading ? "Verifying..." : "Verify & Continue →"}
                  </button>

                  <button
                    type="button"
                    className="auth-submit"
                    onClick={handleBack}
                    disabled={loading}
                    style={{
                      background: "#64748b",
                      marginTop: "-8px",
                    }}
                  >
                    ← Go Back
                  </button>
                </form>

                <div className="auth-switch">
                  Need help?{" "}
                  <Link href="/contact">Contact us</Link>
                </div>
              </>
            )}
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
        <main className="auth-page">
          <div style={{ padding: "2rem" }}>Loading...</div>
        </main>
      }
    >
      <MembershipFormContent mode={mode} />
    </Suspense>
  );
}
