import { createHmac, timingSafeEqual } from "node:crypto";

export function createJobAlertUnsubscribeToken(searchId, userId, secret = process.env.JOB_ALERT_UNSUBSCRIBE_SECRET) {
  if (!secret) throw new Error("JOB_ALERT_UNSUBSCRIBE_SECRET is not configured.");
  const payload = Buffer.from(`${searchId}:${userId}`).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyJobAlertUnsubscribeToken(token, secret = process.env.JOB_ALERT_UNSUBSCRIBE_SECRET) {
  if (!secret || typeof token !== "string") return null;
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  let actual;
  try { actual = Buffer.from(supplied, "base64url"); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const decoded = Buffer.from(payload, "base64url").toString("utf8");
    const separator = decoded.indexOf(":");
    const searchId = decoded.slice(0, separator);
    const userId = decoded.slice(separator + 1);
    if (separator < 1 || !searchId || !userId) return null;
    return { searchId, userId };
  } catch {
    return null;
  }
}
