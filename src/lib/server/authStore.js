import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { createClient as createSupabaseServiceClient } from "@supabase/supabase-js";
import { AUTH_COOKIE_NAME, signSessionToken, verifySessionToken } from "@/lib/authToken";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";

const STORE_FILE = path.join("/tmp", "careersphere-phase1-accounts.json");

const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const ADMIN_PASSCODE = String(process.env.ADMIN_PASSCODE || "").trim();

function getMemoryStore() {
  if (!globalThis.__csAuthAccountsStore) {
    globalThis.__csAuthAccountsStore = null;
  }
  return globalThis.__csAuthAccountsStore;
}

function setMemoryStore(users) {
  globalThis.__csAuthAccountsStore = users;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string" || !storedHash.includes(":")) {
    return false;
  }
  try {
    const [salt, expectedHex] = storedHash.split(":");
    const actual = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function ensureSeedAdmin(users) {
  const nonSeedUsers = users.filter((user) => user.id !== "ADM-DEFAULT");
  if (!ADMIN_EMAIL || !ADMIN_PASSCODE) return nonSeedUsers;
  const hasAdmin = nonSeedUsers.some(
    (u) => u.email === ADMIN_EMAIL && u.role === "admin"
  );
  if (hasAdmin) return nonSeedUsers;
  const now = new Date().toISOString();
  return [
    {
      id: "ADM-DEFAULT",
      name: "CareerSphere Admin",
      email: ADMIN_EMAIL,
      mobile: "",
      role: "admin",
      emailVerified: true,
      passwordHash: hashPassword(ADMIN_PASSCODE),
      createdAt: now,
      updatedAt: now,
    },
    ...nonSeedUsers,
  ];
}

export function readServerUsers() {
  const mem = getMemoryStore();
  if (Array.isArray(mem)) {
    return ensureSeedAdmin(mem);
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      if (Array.isArray(raw)) {
        const seeded = ensureSeedAdmin(raw);
        setMemoryStore(seeded);
        return seeded;
      }
    }
  } catch {
    // Fallback cleanly to memory store when filesystem is unavailable
  }
  const seeded = ensureSeedAdmin([]);
  writeServerUsers(seeded);
  return seeded;
}

export function writeServerUsers(users, { requirePersistence = false } = {}) {
  const seeded = ensureSeedAdmin(users);
  if (requirePersistence) {
    try {
      fs.writeFileSync(STORE_FILE, JSON.stringify(seeded, null, 2), "utf8");
    } catch {
      throw new Error("Server account storage is unavailable.");
    }
    setMemoryStore(seeded);
    return seeded;
  }

  setMemoryStore(seeded);
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(seeded, null, 2), "utf8");
  } catch {
    // Ignore read-only fs errors cleanly
  }
  return seeded;
}

export function findServerUserByEmail(email, role) {
  const normalized = String(email || "").trim().toLowerCase();
  return (
    readServerUsers().find(
      (u) => u.email === normalized && (!role || u.role === role)
    ) || null
  );
}

export function findServerUserById(userId) {
  return readServerUsers().find((u) => u.id === userId) || null;
}

export function sanitizeServerUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile || "",
    role: user.role === "admin" ? "admin" : "member",
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function attachAuthCookie(response, user) {
  const token = await signSessionToken(user);
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}

export function clearAuthCookie(response) {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseServiceClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function readSupabaseProfileRow(supabase, userId) {
  if (!supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, mobile, role, email_verified, created_at, updated_at")
      .eq("id", userId)
      .maybeSingle();
    if (error) return null;
    return data || null;
  } catch {
    return null;
  }
}

export async function getRequestSessionUser(request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user) {
      const profileRow = await readSupabaseProfileRow(supabase, data.user.id);
      return mapSupabaseUser(data.user, profileRow);
    }
  } catch {
    // Fall through cleanly to signed cookie check (used for configured admin login)
  }

  const cookieToken = request?.cookies?.get(AUTH_COOKIE_NAME)?.value;
  if (!cookieToken) return null;
  const payload = await verifySessionToken(cookieToken);
  if (!payload) return null;

  const existing = findServerUserById(payload.userId);
  if (existing) {
    return existing.email === payload.email ? existing : null;
  }
  if (
    payload.userId === "ADM-DEFAULT" &&
    (!ADMIN_EMAIL || !ADMIN_PASSCODE)
  ) {
    return null;
  }

  return {
    id: payload.userId,
    name: payload.name || "CareerSphere Member",
    email: payload.email,
    mobile: "",
    role: payload.role === "admin" ? "admin" : "member",
    emailVerified: Boolean(payload.emailVerified),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    authProvider: "server-cookie",
  };
}

export function jsonError(message, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}
