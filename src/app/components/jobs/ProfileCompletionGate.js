"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, X } from "lucide-react";
import { getCurrentMember } from "@/lib/memberAuth";
import {
  getProfileCompletionDetails,
  getProfileData,
} from "@/lib/profileManager";
import { getApplicationProfileEligibility } from "@/lib/jobs/application-eligibility.mjs";
import {
  createPendingApplicationIntent,
  isSafeJobReturnPath,
  parsePendingApplicationIntent,
  PENDING_APPLICATION_KEY,
} from "@/lib/jobs/pending-application.mjs";

function readApplicationIntent(accountId, returnTo) {
  try {
    const stored = window.localStorage.getItem(PENDING_APPLICATION_KEY);
    if (stored) {
      const intent = parsePendingApplicationIntent(stored, { accountId });
      if (intent) return intent;
      window.localStorage.removeItem(PENDING_APPLICATION_KEY);
    }
  } catch {
    // The allow-listed URL fallback remains usable when browser storage is blocked.
  }

  if (!isSafeJobReturnPath(returnTo)) return null;
  const parsed = new URL(returnTo, window.location.origin);
  let jobId;
  try {
    jobId = decodeURIComponent(parsed.pathname.split("/").at(-1) || "");
  } catch {
    return null;
  }
  const fallbackIntent = parsePendingApplicationIntent(createPendingApplicationIntent({
    jobId,
    source: "",
    returnTo,
    accountId,
  }), { accountId });
  if (fallbackIntent) {
    try {
      window.localStorage.setItem(PENDING_APPLICATION_KEY, JSON.stringify(fallbackIntent));
    } catch {
      // Keep using the validated dashboard URL as a fallback when storage is blocked.
    }
  }
  return fallbackIntent;
}

function hasStoredApplicationIntent(accountId) {
  try {
    return Boolean(parsePendingApplicationIntent(
      window.localStorage.getItem(PENDING_APPLICATION_KEY),
      { accountId }
    ));
  } catch {
    return false;
  }
}

function getEligibility() {
  const profile = getProfileData();
  const completion = getProfileCompletionDetails(profile);
  return {
    profile,
    ...getApplicationProfileEligibility(profile, completion.percentage, getCurrentMember() || {}),
  };
}

function getProfileHref(intent) {
  return intent
    ? `/candidate/profile?returnTo=${encodeURIComponent(intent.returnTo)}`
    : "/candidate/profile";
}

function clearIntent() {
  try {
    window.localStorage.removeItem(PENDING_APPLICATION_KEY);
  } catch {
    return;
  }
}

export function PendingApplicationReturn() {
  const [intent, setIntent] = useState(null);
  const [eligibility, setEligibility] = useState(null);
  const [accountId, setAccountId] = useState("");

  useEffect(() => {
    const refreshAccount = () => setAccountId(getCurrentMember()?.id || "");
    window.addEventListener("careersphere-auth-updated", refreshAccount);
    window.addEventListener("storage", refreshAccount);
    refreshAccount();
    return () => {
      window.removeEventListener("careersphere-auth-updated", refreshAccount);
      window.removeEventListener("storage", refreshAccount);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (!active || !accountId) return;
      const url = new URL(window.location.href);
      const pending = readApplicationIntent(accountId, url.searchParams.get("returnTo") || "");
      const nextEligibility = getEligibility();
      setIntent(pending);
      setEligibility(nextEligibility);
    };
    refresh();
    window.addEventListener("careersphere-profile-updated", refresh);
    window.addEventListener("careersphere-user-data-ready", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("careersphere-profile-updated", refresh);
      window.removeEventListener("careersphere-user-data-ready", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [accountId]);

  if (!intent || !eligibility?.eligible) return null;
  return (
    <aside className="cs-pending-application-return" aria-live="polite">
      <div>
        <strong>Your profile is ready to continue</strong>
        <span>
          Return to the job you intended to apply for
          {intent.source ? ` via ${intent.source}` : ""}.
        </span>
      </div>
      <Link
        href={intent.returnTo}
        onClick={clearIntent}
        className="cs-pending-application-return-link"
      >
        Return to job <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </aside>
  );
}

export default function ProfileCompletionGate() {
  const router = useRouter();
  const dialogRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [intent, setIntent] = useState(null);
  const [eligibility, setEligibility] = useState(null);
  const [accountId, setAccountId] = useState("");

  useEffect(() => {
    let active = true;
    const refreshAccount = () => {
      if (!active) return;
      const nextAccountId = getCurrentMember()?.id || "";
      setAccountId(nextAccountId);
      if (!nextAccountId) {
        setIntent(null);
        setEligibility(null);
        setOpen(false);
        return;
      }

      const url = new URL(window.location.href);
      const prompted = url.searchParams.get("profileRequired") === "1" &&
        url.searchParams.get("action") === "apply";
      const pending = readApplicationIntent(nextAccountId, url.searchParams.get("returnTo") || "");
      const returnPathPersisted = pending && hasStoredApplicationIntent(nextAccountId);
      const nextEligibility = getEligibility();
      setIntent(pending);
      setEligibility(nextEligibility);
      if (nextEligibility.eligible) setOpen(false);
      else if (prompted) setOpen(true);

      const hadGateParams = url.searchParams.has("profileRequired") ||
        url.searchParams.has("action") || url.searchParams.has("returnTo");
      url.searchParams.delete("profileRequired");
      url.searchParams.delete("action");
      if (returnPathPersisted || !pending) url.searchParams.delete("returnTo");
      if (hadGateParams) {
        router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
      }
    };

    const timer = window.setTimeout(refreshAccount, 0);
    window.addEventListener("careersphere-auth-updated", refreshAccount);
    window.addEventListener("storage", refreshAccount);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("careersphere-auth-updated", refreshAccount);
      window.removeEventListener("storage", refreshAccount);
    };
  }, [router]);

  useEffect(() => {
    function refreshEligibility() {
      const nextEligibility = getEligibility();
      setEligibility(nextEligibility);
      if (nextEligibility.eligible) setOpen(false);
    }
    window.addEventListener("careersphere-profile-updated", refreshEligibility);
    window.addEventListener("careersphere-user-data-ready", refreshEligibility);
    return () => {
      window.removeEventListener("careersphere-profile-updated", refreshEligibility);
      window.removeEventListener("careersphere-user-data-ready", refreshEligibility);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;
    const focusable = () => [...(dialog?.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) || [])];
    focusable()[0]?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!accountId) return null;

  const returnToProfile = getProfileHref(intent);
  return (
    <>
      <PendingApplicationReturn />
      {open && !eligibility?.eligible && (
        <div
          className="cs-profile-required-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            ref={dialogRef}
            className="cs-profile-required-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cs-profile-required-title"
            aria-describedby="cs-profile-required-description"
            tabIndex={-1}
          >
            <button
              type="button"
              className="cs-profile-required-close"
              aria-label="Close profile reminder"
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </button>
            <span className="cs-profile-required-icon"><CheckCircle2 size={22} /></span>
            <h2 id="cs-profile-required-title">Complete Your Profile First</h2>
            <p id="cs-profile-required-description">
              Please fill in your required Master Profile details before applying for jobs.
            </p>
            <div className="cs-profile-required-progress">
              <span>
                Profile completion
                <strong>{eligibility?.percentage || 0}% / {eligibility?.threshold || 60}%</strong>
              </span>
              <div
                role="progressbar"
                aria-label="Master Profile completion"
                aria-valuemin={0}
                aria-valuemax={eligibility?.threshold || 60}
                aria-valuenow={Math.min(eligibility?.percentage || 0, eligibility?.threshold || 60)}
              >
                <span style={{ width: `${Math.min(100, eligibility?.percentage || 0)}%` }} />
              </div>
            </div>
            {eligibility?.missingSections?.length > 0 && (
              <p className="cs-profile-required-missing">
                Still needed: {eligibility.missingSections.join(", ")}.
              </p>
            )}
            <p className="cs-profile-required-context">
              Your intended job is saved. You can return to it after completing your profile.
            </p>
            <div className="cs-profile-required-actions">
              <Link href={returnToProfile} className="cs-primary-button">
                Complete Profile Now
              </Link>
              <button type="button" className="cs-secondary-button" onClick={() => setOpen(false)}>
                Maybe Later
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
