import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const RESET_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
export const PW_RESET_COOKIE = "cs_pw_reset";

const challenges = (globalThis.csDemoOtpChallenges ??= new Map());
const usedResetJtis = (globalThis.csUsedResetJtis ??= new Set());

function getDemoFlag() {
  return process.env.DEMO_OTP_ENABLED === "true" || process.env.AUTH_DEMO_MODE === "true";
}

function getDemoCodeRaw() {
  return (process.env.DEMO_OTP_CODE || process.env.AUTH_DEMO_OTP || "").trim();
}

export function isLocalSupabaseUrl() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  return url === "http://127.0.0.1:54321" || url === "http://localhost:54321";
}

export function isDemoModeMisconfigured() {
  if (!getDemoFlag()) return false;
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
  return isProd || !isLocalSupabaseUrl();
}

export function isDemoOtpMode() {
  if (isDemoModeMisconfigured()) return false;
  return (
    process.env.NODE_ENV === "development" &&
    isLocalSupabaseUrl() &&
    getDemoFlag() &&
    /^\d{5}$/.test(getDemoCodeRaw())
  );
}

export function demoAddress(email) {
  return createHash("sha256").update(String(email || "").trim().toLowerCase()).digest("hex") + "@demo.invalid";
}

function pruneChallenges() {
  const now = Date.now();
  for (const [id, entry] of challenges) {
    if (entry.expiresAt <= now || entry.used) {
      challenges.delete(id);
    }
  }
}

export function createOtpChallenge({ purpose, email }) {
  pruneChallenges();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const challengeId = randomBytes(16).toString("hex");
  const expiresAt = Date.now() + CHALLENGE_TTL_MS;
  challenges.set(challengeId, {
    challengeId,
    purpose,
    email: normalizedEmail,
    expiresAt,
    attempts: 0,
    used: false,
  });
  return { challengeId, expiresAt, ttlSeconds: CHALLENGE_TTL_MS / 1000 };
}

export function verifyOtpChallenge({ challengeId, purpose, email, otp }) {
  pruneChallenges();
  const entry = challenges.get(challengeId);
  if (!entry) {
    return { ok: false, status: 400, message: "Verification code expired or invalid. Please request a new code." };
  }
  if (entry.used) {
    return { ok: false, status: 400, message: "This verification code has already been used. Request a new code." };
  }
  if (entry.expiresAt <= Date.now()) {
    challenges.delete(challengeId);
    return { ok: false, status: 400, message: "Verification code has expired. Please request a new code." };
  }
  if (entry.purpose !== purpose) {
    return { ok: false, status: 403, message: "Verification challenge does not match this action." };
  }
  if (email && entry.email !== String(email).trim().toLowerCase()) {
    return { ok: false, status: 403, message: "Verification challenge does not match this email address." };
  }
  if (entry.attempts >= MAX_OTP_ATTEMPTS) {
    challenges.delete(challengeId);
    return { ok: false, status: 429, message: "Too many incorrect attempts. Please request a new code." };
  }

  entry.attempts += 1;
  if (!isDemoOtpMode() || typeof otp !== "string" || !/^\d{5}$/.test(otp)) return {ok:false,status:400,message:"Enter exactly five digits."};
  const submitted = Buffer.from(otp);
  const expected = Buffer.from(getDemoCodeRaw());
  const matches = submitted.length === expected.length && timingSafeEqual(submitted, expected);
  if (!matches) {
    const remaining = MAX_OTP_ATTEMPTS - entry.attempts;
    if (remaining <= 0) challenges.delete(challengeId);
    return {
      ok: false,
      status: 400,
      message: remaining > 0 ? `Invalid verification code. ${remaining} attempt(s) remaining.` : "Too many incorrect attempts. Please request a new code.",
    };
  }

  entry.used = true;
  challenges.delete(challengeId);
  return { ok: true, email: entry.email };
}

function getSigningSecret() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

export function issuePasswordResetToken({ userId, email }) {
  const secret = getSigningSecret();
  if (!secret) throw new Error("Server signing secret not configured.");
  const payload = {
    sub: userId,
    email: String(email || "").trim().toLowerCase(),
    purpose: "password_reset",
    jti: randomBytes(12).toString("hex"),
    exp: Date.now() + RESET_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPasswordResetToken(token) {
  try {
    const secret = getSigningSecret();
    if (!secret || !token || !token.includes(".")) return null;
    const [body, sig] = token.split(".");
    const expectedSig = createHmac("sha256", secret).update(body).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (payload.purpose !== "password_reset" || !payload.sub || !payload.jti) return null;
    if (payload.exp <= Date.now()) return null;
    if (usedResetJtis.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function consumePasswordResetJti(jti) {
  if (jti) usedResetJtis.add(jti);
}

export function setPasswordResetCookie(response, token) {
  response.cookies.set(PW_RESET_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: RESET_TTL_MS / 1000,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export function clearPasswordResetCookie(response) {
  response.cookies.set(PW_RESET_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
