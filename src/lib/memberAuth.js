"use client";

import { createClient } from "@/lib/supabase/client";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";

export const CS_USERS_KEY = "cs_users";
export const CS_SESSION_KEY = "cs_session";

const LEGACY_MEMBERS_KEY = "careersphere-members";
const LEGACY_SESSION_KEY = "careersphere-member-session";

const WORKSPACE_STORAGE_PREFIXES = [
  "careersphere-profile-",
  "careersphere-proposals-",
  "careersphere-resumes-",
  "careersphere-portfolios-",
  "careersphere-cover-letters-",
  "careersphere-applications-",
  "careersphere-saved-jobs-",
  "careersphere-notification-preferences-",
  "careersphere-profile-draft-",
];

function notifyAuthUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("careersphere-auth-updated"));
  window.dispatchEvent(new Event("storage"));
}

function sanitizeLocalUserRecord(record) {
  if (!record || typeof record !== "object") return null;
  const cleaned = { ...record };
  delete cleaned.password;
  delete cleaned.passwordHash;
  delete cleaned.accessToken;
  delete cleaned.refreshToken;
  delete cleaned.token;
  return {
    ...cleaned,
    email: String(cleaned.email || "").trim().toLowerCase(),
    role: cleaned.role === "admin" ? "admin" : "member",
  };
}

function migrateLegacyStorageIfNeeded() {
  if (typeof window === "undefined") return;

  try {
    const existingUsersRaw = localStorage.getItem(CS_USERS_KEY);
    if (!existingUsersRaw) {
      const legacyMembersRaw = localStorage.getItem(LEGACY_MEMBERS_KEY);
      if (legacyMembersRaw) {
        const parsed = JSON.parse(legacyMembersRaw);
        if (Array.isArray(parsed)) {
          localStorage.setItem(
            CS_USERS_KEY,
            JSON.stringify(parsed.map(sanitizeLocalUserRecord).filter(Boolean))
          );
        }
      }
    } else {
      const parsed = JSON.parse(existingUsersRaw);
      if (
        Array.isArray(parsed) &&
        parsed.some((u) => u && ("password" in u || "passwordHash" in u || "token" in u))
      ) {
        localStorage.setItem(
          CS_USERS_KEY,
          JSON.stringify(parsed.map(sanitizeLocalUserRecord).filter(Boolean))
        );
      }
    }

    if (localStorage.getItem(LEGACY_SESSION_KEY)) {
      localStorage.removeItem(LEGACY_SESSION_KEY);
    }
  } catch {
    // Ignore storage migration errors cleanly
  }
}

export function migrateLegacyWorkspaceData(oldUserId, newUserId) {
  if (
    typeof window === "undefined" ||
    !oldUserId ||
    !newUserId ||
    String(oldUserId) === String(newUserId)
  ) {
    return false;
  }

  let migrated = false;
  try {
    for (const prefix of WORKSPACE_STORAGE_PREFIXES) {
      const oldKey = `${prefix}${oldUserId}`;
      const newKey = `${prefix}${newUserId}`;
      const oldValue = localStorage.getItem(oldKey);
      const existingNewValue = localStorage.getItem(newKey);
      if (oldValue && !existingNewValue) {
        localStorage.setItem(newKey, oldValue);
        migrated = true;
      }
    }
    if (migrated) {
      localStorage.setItem(
        `careersphere-migrated-from-${newUserId}`,
        JSON.stringify({
          previousUserId: String(oldUserId),
          migratedAt: new Date().toISOString(),
        })
      );
    }
  } catch {
    // Preserve existing keys without failing sign-in
  }
  return migrated;
}

export function getUsers() {
  if (typeof window === "undefined") return [];
  migrateLegacyStorageIfNeeded();

  try {
    const raw = JSON.parse(localStorage.getItem(CS_USERS_KEY) || "[]");
    return Array.isArray(raw) ? raw.map(sanitizeLocalUserRecord).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function saveUsers(users) {
  if (typeof window === "undefined") return false;
  try {
    const sanitized = Array.isArray(users)
      ? users.map(sanitizeLocalUserRecord).filter(Boolean)
      : [];
    localStorage.setItem(CS_USERS_KEY, JSON.stringify(sanitized));
    notifyAuthUpdated();
    return true;
  } catch {
    return false;
  }
}

export function getSession() {
  if (typeof window === "undefined") return null;
  migrateLegacyStorageIfNeeded();

  try {
    const parsed = JSON.parse(localStorage.getItem(CS_SESSION_KEY) || "null");
    if (!parsed?.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setSession(user) {
  if (typeof window === "undefined" || !user?.id) return false;
  try {
    localStorage.setItem(
      CS_SESSION_KEY,
      JSON.stringify({
        userId: user.id,
        email: String(user.email || "").trim().toLowerCase(),
        loggedInAt: new Date().toISOString(),
      })
    );
    notifyAuthUpdated();
    return true;
  } catch {
    return false;
  }
}

export function clearSession() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CS_SESSION_KEY);
    localStorage.removeItem(LEGACY_SESSION_KEY);
    notifyAuthUpdated();
  } catch {
    // Ignore
  }
}

export function getCurrentUser() {
  const session = getSession();
  if (!session?.userId) return null;
  return getUsers().find((u) => u.id === session.userId) || null;
}

export function upsertSyncedUser(serverUser) {
  if (typeof window === "undefined" || !serverUser?.id) return null;
  const users = getUsers();
  const normalizedEmail = String(serverUser.email || "").trim().toLowerCase();

  const byIdIdx = users.findIndex((u) => u.id === serverUser.id);
  const byEmailIdx =
    byIdIdx >= 0
      ? byIdIdx
      : users.findIndex(
          (u) => normalizedEmail && String(u.email || "").toLowerCase() === normalizedEmail
        );

  const previousRecord = byEmailIdx >= 0 ? users[byEmailIdx] : null;
  if (previousRecord?.id && previousRecord.id !== serverUser.id) {
    migrateLegacyWorkspaceData(previousRecord.id, serverUser.id);
  }

  const mergedUser = sanitizeLocalUserRecord(
    previousRecord
      ? {
          ...previousRecord,
          ...serverUser,
          id: serverUser.id,
          email: normalizedEmail,
          role: serverUser.role === "admin" ? "admin" : "member",
          profile: previousRecord.profile || {},
        }
      : {
          ...serverUser,
          email: normalizedEmail,
          role: serverUser.role === "admin" ? "admin" : "member",
          profile: {},
        }
  );

  const nextUsers =
    byEmailIdx >= 0
      ? users.map((u, i) => (i === byEmailIdx ? mergedUser : u))
      : [...users, mergedUser];

  saveUsers(nextUsers);
  setSession(mergedUser);
  return mergedUser;
}

export async function registerUser({ name, email, password, confirmPassword }) {
  if (typeof window === "undefined") {
    return { success: false, message: "Registration is available in the browser only." };
  }

  const trimmedName = String(name || "").trim();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");
  const rawConfirm = String(confirmPassword ?? rawPassword);

  if (trimmedName.length < 2) {
    return { success: false, message: "Please enter your full name (at least 2 characters)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { success: false, message: "Please enter a valid email address." };
  }
  if (rawPassword.length < 8) {
    return { success: false, message: "Password must be at least 8 characters long." };
  }
  if (rawPassword !== rawConfirm) {
    return { success: false, message: "Passwords do not match." };
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: rawPassword,
      options: {
        data: {
          full_name: trimmedName,
        },
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=/candidate/dashboard`,
      },
    });

    if (error) {
      return {
        success: false,
        message: error.message || "Unable to register account.",
      };
    }

    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        success: false,
        message: "An account with this email already exists. Please sign in.",
      };
    }

    const mapped = mapSupabaseUser(data?.user);
    if (!mapped) {
      return { success: false, message: "Unable to create user account." };
    }

    if (data?.session) {
      const synced = upsertSyncedUser(mapped);
      return {
        success: true,
        user: synced,
        member: synced,
        needsEmailConfirmation: false,
      };
    }

    return {
      success: true,
      user: mapped,
      member: mapped,
      needsEmailConfirmation: true,
      email: normalizedEmail,
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Unable to connect to authentication service.",
    };
  }
}

export async function loginUser({ email, password }) {
  if (typeof window === "undefined") {
    return { success: false, message: "Sign in is available in the browser only." };
  }

  const normalizedEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (!normalizedEmail || !rawPassword) {
    return { success: false, message: "Please enter your email and password." };
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: rawPassword,
    });

    if (error) {
      const needsEmailConfirmation = /email not confirmed/i.test(error.message || "");
      return {
        success: false,
        needsEmailConfirmation,
        email: normalizedEmail,
        message: needsEmailConfirmation
          ? "Please confirm your email address before signing in."
          : "Invalid email or password.",
      };
    }

    const mapped = mapSupabaseUser(data?.user);
    if (!mapped) {
      return { success: false, message: "Unable to load user profile." };
    }

    const synced = upsertSyncedUser(mapped);
    return { success: true, user: synced, member: synced };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Unable to sign in right now.",
    };
  }
}

export async function verifyResetEmail(email) {
  if (typeof window === "undefined") {
    return { success: false, message: "Password recovery is available in the browser only." };
  }

  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { success: false, message: "Please enter a valid email address." };
  }

  try {
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: `${window.location.origin}/auth/confirm?type=recovery&next=/reset-password`,
    });
    if (error) {
      return {
        success: false,
        message: error.message || "Unable to send password reset email.",
      };
    }
    return {
      success: true,
      email: normalizedEmail,
      message: "If an account exists for this email, a password reset link has been sent.",
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Unable to send password reset email.",
    };
  }
}

export async function resetPassword({ newPassword, confirmPassword }) {
  const nextPass = String(newPassword || "");
  const confirmPass = String(confirmPassword || "");

  if (nextPass.length < 8) {
    return { success: false, message: "New password must be at least 8 characters." };
  }
  if (nextPass !== confirmPass) {
    return { success: false, message: "New password and confirm password do not match." };
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.updateUser({ password: nextPass });
    if (error) {
      return {
        success: false,
        message: error.message || "Password reset session is invalid or expired.",
      };
    }

    const mapped = mapSupabaseUser(data?.user);
    if (mapped) {
      upsertSyncedUser(mapped);
    }

    return {
      success: true,
      user: mapped,
      message: "Your password has been updated.",
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Unable to reset password.",
    };
  }
}

export async function changePassword({ currentPassword, newPassword, confirmPassword }) {
  const active = getCurrentUser();
  if (!active?.email) {
    return { success: false, message: "Please sign in first." };
  }

  const currentInput = String(currentPassword || "");
  const nextInput = String(newPassword || "");
  const confirmInput = String(confirmPassword || "");

  if (!currentInput) {
    return { success: false, message: "Please enter your current password." };
  }
  if (nextInput.length < 8) {
    return { success: false, message: "New password must be at least 8 characters." };
  }
  if (nextInput === currentInput) {
    return {
      success: false,
      message: "New password must be different from your current password.",
    };
  }
  if (nextInput !== confirmInput) {
    return {
      success: false,
      message: "New password and confirm password do not match.",
    };
  }

  try {
    const supabase = createClient();
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: active.email,
      password: currentInput,
    });
    if (verifyErr) {
      return { success: false, message: "Current password is incorrect." };
    }

    const { data, error: updateErr } = await supabase.auth.updateUser({
      password: nextInput,
    });
    if (updateErr) {
      return {
        success: false,
        message: updateErr.message || "Unable to update password.",
      };
    }

    const mapped = mapSupabaseUser(data?.user);
    return {
      success: true,
      user: mapped || active,
      message: "Password updated successfully.",
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Unable to update password.",
    };
  }
}

export function updateProfileForCurrentUser(nextProfile) {
  const active = getCurrentUser();
  if (!active) {
    return { success: false, message: "Please sign in first." };
  }

  const users = getUsers();
  const index = users.findIndex((u) => u.id === active.id);
  if (index === -1) {
    return { success: false, message: "Account record could not be found." };
  }

  const updated = sanitizeLocalUserRecord({
    ...users[index],
    name: nextProfile?.personalInfo?.fullName || users[index].name,
    profile: nextProfile,
    updatedAt: new Date().toISOString(),
  });

  const nextUsers = [...users];
  nextUsers[index] = updated;

  if (!saveUsers(nextUsers)) {
    return { success: false, message: "Unable to update saved profile." };
  }

  return { success: true, user: updated };
}

// ======================================================
// COMPATIBILITY ALIASES FOR EXISTING MODULES & ADMIN
// ======================================================

export function getMembers() {
  return getUsers();
}

export function getCurrentMember() {
  return getCurrentUser();
}

export function logoutMember() {
  clearSession();
  if (typeof window !== "undefined") {
    try {
      const supabase = createClient();
      supabase.auth.signOut().catch(() => null);
    } catch {
      // Ignore offline errors
    }
    fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
  }
}

export function createMemberSession(member) {
  return setSession(member);
}

export function findMember(email, mobile) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedDigits = String(mobile || "").replace(/\D/g, "");
  return getUsers().find(
    (u) =>
      String(u.email || "").toLowerCase() === normalizedEmail &&
      (!normalizedDigits || String(u.mobile || "").replace(/\D/g, "") === normalizedDigits)
  );
}

export function registerMember(member) {
  return registerUser({
    name: member?.name,
    email: member?.email,
    password: member?.password,
    confirmPassword: member?.confirmPassword ?? member?.password,
  });
}

export function registerMemberAndCreateSession(member) {
  return registerMember(member);
}

export function updateMember(memberId, changes = {}) {
  if (typeof window === "undefined") {
    return { success: false, message: "Browser storage unavailable." };
  }

  const users = getUsers();
  const memberIndex = users.findIndex((member) => member.id === memberId);
  if (memberIndex === -1) {
    return { success: false, message: "Member account could not be found." };
  }

  const currentMember = users[memberIndex];
  const updatedName =
    changes.name !== undefined ? String(changes.name).trim() : currentMember.name;
  const updatedEmail =
    changes.email !== undefined
      ? String(changes.email).trim().toLowerCase()
      : currentMember.email;
  const updatedMobile =
    changes.mobile !== undefined ? String(changes.mobile).trim() : currentMember.mobile;

  if (!updatedName || !updatedEmail) {
    return { success: false, message: "Name and email are required." };
  }

  const duplicate = users.find(
    (member) =>
      member.id !== memberId &&
      String(member.email || "").toLowerCase() === updatedEmail
  );
  if (duplicate) {
    return { success: false, message: "Another account already uses this email." };
  }

  // Never allow client-side elevation to admin
  const updatedMember = sanitizeLocalUserRecord({
    ...currentMember,
    name: updatedName,
    email: updatedEmail,
    mobile: updatedMobile,
    role: currentMember.role === "admin" ? "admin" : "member",
    profile: changes.profile !== undefined ? changes.profile : currentMember.profile,
    emailVerified:
      changes.emailVerified !== undefined
        ? Boolean(changes.emailVerified)
        : currentMember.emailVerified,
    mobileVerified:
      changes.mobileVerified !== undefined
        ? Boolean(changes.mobileVerified)
        : currentMember.mobileVerified,
    updatedAt: new Date().toISOString(),
  });

  const nextUsers = [...users];
  nextUsers[memberIndex] = updatedMember;

  if (!saveUsers(nextUsers)) {
    return { success: false, message: "Unable to update member details." };
  }

  return { success: true, member: updatedMember, user: updatedMember };
}

export function deleteUserLocally(userId) {
  if (typeof window === "undefined" || !userId) return false;
  const users = getUsers().filter((u) => u.id !== userId);
  saveUsers(users);
  clearSession();
  return true;
}
