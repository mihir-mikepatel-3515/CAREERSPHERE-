"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./Verification.module.css";

const OTP_LENGTH = 5;

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const sec = String(totalSec % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

export default function Verification({
  stage,
  form,
  updateField,
  error,
  loading,
  submitRegistration,
  nextQuery = "",
}) {
  const [formatError, setFormatError] = useState("");
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(""));
  const [seconds, setSeconds] = useState(stage.retry || 0);
  const [remainingMs, setRemainingMs] = useState(() =>
    stage.expiresAt ? Math.max(0, stage.expiresAt - Date.now()) : 300_000
  );
  const [visible, setVisible] = useState(false);
  const inputs = useRef([]);
  const { step } = stage;

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  useEffect(() => {
    if (!stage.expiresAt || step === "create" || step === "done") return;
    const timer = setInterval(() => {
      setRemainingMs(Math.max(0, stage.expiresAt - Date.now()));
    }, 1000);
    return () => clearInterval(timer);
  }, [stage.expiresAt, step]);

  if (step === "done") {
    return (
      <section role="status" className={styles.panel}>
        <h2>Account created</h2>
        Your account has been created successfully. Please sign in to continue.
        <Link href={`/login${nextQuery}`}>Sign in</Link>
      </section>
    );
  }

  function insert(index, text) {
    setFormatError("");
    if (!/^\d*$/.test(text) || (text.length > 1 && text.length !== OTP_LENGTH)) {
      setFormatError("Enter exactly five digits.");
      setDigits(Array(OTP_LENGTH).fill(""));
      inputs.current[0]?.focus();
      return;
    }
    const numbers = text;
    const start = numbers.length === OTP_LENGTH ? 0 : index;
    const next = digits.slice();
    next.splice(start, numbers.length || 1, ...(numbers ? [...numbers] : [""]));
    setDigits(next.slice(0, OTP_LENGTH));
    const focusIdx = Math.min(OTP_LENGTH - 1, start + numbers.length);
    inputs.current[focusIdx]?.focus();
  }

  const expired = stage.expiresAt ? remainingMs <= 0 : false;

  return (
    <form
      className={styles.panel}
      onSubmit={(event) => {
        event.preventDefault();
        if (step !== "create" && !/^\d{5}$/.test(digits.join(""))) {
          setFormatError("Enter exactly five digits.");
          return;
        }
        submitRegistration(step, digits.join(""));
      }}
    >
      <small>Demo · Step {step === "email" ? 2 : step === "mobile" ? 3 : 4} of 4</small>
      {step !== "email" && <strong>✓ Email code accepted</strong>}
      {step === "create" ? (
        <>
          <strong>✓ Mobile code accepted</strong>
          <h2>Finish registration</h2>
          <p>
            {form.firstName} {form.lastName} · {form.email}
          </p>
          {!form.password || !form.confirmPassword ? (
            <small>After refreshing, enter your password again.</small>
          ) : null}
          {["password", "confirmPassword"].map((name) => (
            <label key={name}>
              {name === "password" ? "Password" : "Confirm password"}
              <input
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                required
                name={name}
                value={form[name]}
                onChange={updateField}
              />
            </label>
          ))}
          <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
            {visible ? "Hide" : "Show"} passwords
          </button>
        </>
      ) : (
        <>
          <h2>Verify your {step}</h2>
          <p>{form[step]}</p>
          <div className="auth-message is-success" role="status">
            Demo Mode: No message was sent. Use OTP 12345 to continue.
          </div>
          <small>
            {expired
              ? "Code expired. Request a new code below."
              : `Expires in ${formatCountdown(remainingMs)}`}
          </small>
          <div className={styles.digits} role="group" aria-label={step + " code"}>
            {digits.map((value, index) => (
              <input
                key={index}
                ref={(node) => {
                  inputs.current[index] = node;
                }}
                aria-label={step + " digit " + (index + 1)}
                autoComplete={index ? "off" : "one-time-code"}
                inputMode="numeric"
                pattern="[0-9]"
                autoFocus={index===0}
                required
                value={value}
                onFocus={(event) => event.target.select()}
                onChange={(event) => insert(index, event.target.value)}
                onPaste={(event) => {
                  event.preventDefault();
                  insert(index, event.clipboardData.getData("text"));
                }}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !value && index) {
                    event.preventDefault();
                    insert(index - 1, "");
                  } else if (event.key === "ArrowLeft" && index > 0) {
                    event.preventDefault();
                    inputs.current[index - 1]?.focus();
                  } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
                    event.preventDefault();
                    inputs.current[index + 1]?.focus();
                  }
                }}
              />
            ))}
          </div>
          <button
            type="button"
            disabled={loading || seconds > 0}
            onClick={async () => {
              await submitRegistration("resend");
              setSeconds(30);
              setDigits(Array(OTP_LENGTH).fill(""));
              inputs.current[0]?.focus();
            }}
          >
            {seconds ? "Resend in " + seconds + "s" : "Resend OTP"}
          </button>
        </>
      )}
      {(formatError || error) && (
        <div role="alert" className="auth-message is-error">
          {formatError || error}
        </div>
      )}
      <button className="auth-submit" disabled={loading || (step !== "create" && expired)}>
        {loading ? "Please wait…" : step === "create" ? "Create account" : "Verify " + step}
      </button>
      <button type="button" disabled={loading} onClick={() => submitRegistration("cancel")}>
        Start again
      </button>
    </form>
  );
}
