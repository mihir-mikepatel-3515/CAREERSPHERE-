/**
 * Shared Web-Crypto HMAC-SHA256 Token Engine
 * Compatible with both Next.js 16 Proxy (`src/proxy.js`) and Node.js API routes.
 */

export const AUTH_COOKIE_NAME = "cs_auth_token";

function getSecret() {
  const secret = String(process.env.AUTH_SECRET || "").trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be configured in production.");
  }
  return "careersphere-dev-auth-secret-change-in-production";
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  if (typeof atob === "function") {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}

async function importHmacKey() {
  const encoder = new TextEncoder();
  return globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signToken(payload, ttlSeconds = 60 * 60 * 24 * 7) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const fullPayload = { ...payload, exp };
  const encoder = new TextEncoder();
  const dataPart = bytesToBase64Url(encoder.encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey();
  const sigBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(dataPart)
  );
  const sigPart = bytesToBase64Url(new Uint8Array(sigBuffer));
  return `${dataPart}.${sigPart}`;
}

export async function verifyToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  try {
    const [dataPart, sigPart] = token.split(".");
    if (!dataPart || !sigPart) return null;
    const key = await importHmacKey();
    const encoder = new TextEncoder();
    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBytes(sigPart),
      encoder.encode(dataPart)
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToBytes(dataPart));
    const parsed = JSON.parse(payloadJson);
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.exp && Math.floor(Date.now() / 1000) > Number(parsed.exp)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function signSessionToken(user) {
  return signToken(
    {
      typ: "session",
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role === "admin" ? "admin" : "member",
      emailVerified: Boolean(user.emailVerified),
    },
    60 * 60 * 24 * 7
  );
}

export async function verifySessionToken(token) {
  const payload = await verifyToken(token);
  if (!payload || payload.typ !== "session" || !payload.userId) return null;
  return payload;
}

export async function signActionToken({ purpose, userId, email, ttlSeconds = 1800 }) {
  return signToken({ typ: purpose, userId, email }, ttlSeconds);
}

export async function verifyActionToken(token, expectedPurpose) {
  const payload = await verifyToken(token);
  if (!payload || payload.typ !== expectedPurpose || !payload.email) return null;
  return payload;
}
