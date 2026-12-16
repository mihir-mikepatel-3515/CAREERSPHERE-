"use client";

export const CS_USERS_KEY = "cs_users";
export const CS_SESSION_KEY = "cs_session";

// Legacy keys retained only for automatic one-time migration so existing browser accounts carry over.
const LEGACY_MEMBERS_KEY = "careersphere-members";
const LEGACY_SESSION_KEY = "careersphere-member-session";

function notifyAuthUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("careersphere-auth-updated"));
  window.dispatchEvent(new Event("storage"));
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
          localStorage.setItem(CS_USERS_KEY, JSON.stringify(parsed));
        }
      }
    }

    const existingSessionRaw = localStorage.getItem(CS_SESSION_KEY);
    if (!existingSessionRaw) {
      const legacySessionRaw = localStorage.getItem(LEGACY_SESSION_KEY);
      if (legacySessionRaw) {
        const parsedSession = JSON.parse(legacySessionRaw);
        const userId = parsedSession?.userId || parsedSession?.memberId;
        if (userId) {
          const users = JSON.parse(localStorage.getItem(CS_USERS_KEY) || "[]");
          const matched = Array.isArray(users)
            ? users.find((u) => u.id === userId)
            : null;
          localStorage.setItem(
            CS_SESSION_KEY,
            JSON.stringify({
              userId,
              email: matched?.email || "",
              loggedInAt: parsedSession.loggedInAt || new Date().toISOString(),
            })
          );
        }
      }
    }
  } catch {
    // Ignore storage migration errors cleanly
  }
}

export function getUsers() {
  if (typeof window === "undefined") return [];
  migrateLegacyStorageIfNeeded();

  try {
    const raw = JSON.parse(localStorage.getItem(CS_USERS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveUsers(users) {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(CS_USERS_KEY, JSON.stringify(users));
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

export function registerUser({ name, email, password, confirmPassword }) {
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

  const users = getUsers();
  const duplicate = users.find(
    (item) => String(item.email || "").toLowerCase() === normalizedEmail
  );
  if (duplicate) {
    return {
      success: false,
      message: "An account with this email already exists. Please sign in.",
    };
  }

  const newUser = {
    id: `USR-${Date.now()}`,
    name: trimmedName,
    email: normalizedEmail,
    password: rawPassword,
    mobile: "",
    role: "member",
    plan: "free",
    emailVerified: false,
    mobileVerified: false,
    profile: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (!saveUsers([...users, newUser])) {
    return { success: false, message: "Unable to save account in browser storage." };
  }

  if (!setSession(newUser)) {
    saveUsers(users);
    return { success: false, message: "Unable to create user session." };
  }

  return { success: true, user: newUser, member: newUser };
}

export function loginUser({ email, password }) {
  if (typeof window === "undefined") {
    return { success: false, message: "Sign in is available in the browser only." };
  }

  const normalizedEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (!normalizedEmail || !rawPassword) {
    return { success: false, message: "Please enter your email and password." };
  }

  const users = getUsers();
  const matched = users.find(
    (u) =>
      String(u.email || "").toLowerCase() === normalizedEmail &&
      String(u.password || "") === rawPassword
  );

  if (!matched) {
    return { success: false, message: "Invalid email or password." };
  }

  if (!setSession(matched)) {
    return { success: false, message: "Unable to start sign-in session." };
  }

  return { success: true, user: matched, member: matched };
}

export function verifyResetEmail(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { success: false, message: "Please enter a valid email address." };
  }

  const matched = getUsers().find(
    (u) => String(u.email || "").toLowerCase() === normalizedEmail
  );

  if (!matched) {
    return {
      success: false,
      message: "No account was found with that email address.",
    };
  }

  return {
    success: true,
    user: { id: matched.id, name: matched.name, email: matched.email },
  };
}

export function resetPassword({ email, newPassword, confirmPassword }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const nextPass = String(newPassword || "");
  const confirmPass = String(confirmPassword || "");

  if (nextPass.length < 8) {
    return { success: false, message: "New password must be at least 8 characters." };
  }
  if (nextPass !== confirmPass) {
    return { success: false, message: "New password and confirm password do not match." };
  }

  const users = getUsers();
  const index = users.findIndex(
    (u) => String(u.email || "").toLowerCase() === normalizedEmail
  );

  if (index === -1) {
    return { success: false, message: "Registered email could not be found." };
  }

  const updated = {
    ...users[index],
    password: nextPass,
    updatedAt: new Date().toISOString(),
  };

  const nextUsers = [...users];
  nextUsers[index] = updated;

  if (!saveUsers(nextUsers)) {
    return { success: false, message: "Unable to save new password." };
  }

  return { success: true, user: updated };
}

export function changePassword({ currentPassword, newPassword, confirmPassword }) {
  const active = getCurrentUser();
  if (!active) {
    return { success: false, message: "Please sign in first." };
  }

  const currentInput = String(currentPassword || "");
  const nextInput = String(newPassword || "");
  const confirmInput = String(confirmPassword || "");

  if (currentInput !== String(active.password || "")) {
    return { success: false, message: "Current password is incorrect." };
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

  const users = getUsers();
  const index = users.findIndex((u) => u.id === active.id);
  if (index === -1) {
    return { success: false, message: "Account record could not be found." };
  }

  const updated = {
    ...users[index],
    password: nextInput,
    updatedAt: new Date().toISOString(),
  };

  const nextUsers = [...users];
  nextUsers[index] = updated;

  if (!saveUsers(nextUsers)) {
    return { success: false, message: "Unable to save updated password." };
  }

  return { success: true, user: updated };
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

  const updated = {
    ...users[index],
    name: nextProfile?.personalInfo?.fullName || users[index].name,
    profile: nextProfile,
    updatedAt: new Date().toISOString(),
  };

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
    password: member?.password || "CareerSphere2026",
    confirmPassword: member?.password || "CareerSphere2026",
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

  const updatedMember = {
    ...currentMember,
    name: updatedName,
    email: updatedEmail,
    mobile: updatedMobile,
    role: changes.role || currentMember.role || "member",
    plan: changes.plan === "pro" ? "pro" : changes.plan === "free" ? "free" : currentMember.plan || "free",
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
  };

  const nextUsers = [...users];
  nextUsers[memberIndex] = updatedMember;

  if (!saveUsers(nextUsers)) {
    return { success: false, message: "Unable to update member details." };
  }

  return { success: true, member: updatedMember, user: updatedMember };
}

export function upsertSyncedUser(serverUser, passwordForLocalMirror = "") {
  if (typeof window === "undefined" || !serverUser?.id) return null;
  const users = getUsers();
  const normalizedEmail = String(serverUser.email || "").trim().toLowerCase();
  const existingIdx = users.findIndex(
    (u) => u.id === serverUser.id || String(u.email || "").toLowerCase() === normalizedEmail
  );

  const mergedUser =
    existingIdx >= 0
      ? {
          ...users[existingIdx],
          ...serverUser,
          email: normalizedEmail,
          password: passwordForLocalMirror || users[existingIdx].password || "",
          role: serverUser.role || users[existingIdx].role || "member",
          plan: serverUser.plan || users[existingIdx].plan || "free",
          profile: users[existingIdx].profile || {},
        }
      : {
          ...serverUser,
          email: normalizedEmail,
          password: passwordForLocalMirror,
          role: serverUser.role || "member",
          plan: serverUser.plan || "free",
          profile: {},
        };

  const nextUsers =
    existingIdx >= 0
      ? users.map((u, i) => (i === existingIdx ? mergedUser : u))
      : [...users, mergedUser];

  saveUsers(nextUsers);
  setSession(mergedUser);
  return mergedUser;
}

export function deleteUserLocally(userId) {
  if (typeof window === "undefined" || !userId) return false;
  const users = getUsers().filter((u) => u.id !== userId);
  saveUsers(users);
  clearSession();
  return true;
}
