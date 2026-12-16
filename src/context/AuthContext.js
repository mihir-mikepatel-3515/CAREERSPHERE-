"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  changePassword as changePasswordStore,
  clearSession,
  deleteUserLocally,
  getCurrentUser,
  getSession,
  getUsers,
  loginUser as loginUserStore,
  registerUser as registerUserStore,
  resetPassword as resetPasswordStore,
  updateMember as updateMemberStore,
  upsertSyncedUser,
  verifyResetEmail as verifyResetEmailStore,
} from "@/lib/memberAuth";
import { getProfileData, saveProfileData } from "@/lib/profileManager";

const AuthContext = createContext(null);

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export function AuthProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [serverAuthenticated, setServerAuthenticated] = useState(false);
  const [users, setUsers] = useState([]);
  const [session, setSessionState] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  const syncFromStorage = useCallback(() => {
    const nextUsers = getUsers();
    const nextSession = getSession();
    const activeUser = getCurrentUser();

    if (activeUser) {
      const storageProfile = getProfileData();
      const mergedProfile =
        Object.keys(storageProfile || {}).length > 0
          ? storageProfile
          : activeUser.profile || {};
      setCurrentUser({
        ...activeUser,
        role: activeUser.role || "member",
        plan: activeUser.plan || "free",
        profile: mergedProfile,
      });
    } else {
      setCurrentUser(null);
    }

    setUsers(nextUsers);
    setSessionState(nextSession);
    setReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrateAuth() {
      syncFromStorage();

      try {
        const me = await apiJson("/api/auth/me", { method: "GET" });
        if (cancelled) return;

        if (me.ok && me.data?.user) {
          if (me.data.user.role === "member") {
            upsertSyncedUser(me.data.user);
            syncFromStorage();
          }
          setServerAuthenticated(true);
        } else {
          const localActive = getCurrentUser();
          if (localActive) {
            const bridged = await apiJson("/api/auth/sync", {
              method: "POST",
              body: JSON.stringify({
                id: localActive.id,
                name: localActive.name || "CareerSphere Member",
                email: localActive.email,
                password: localActive.password || "",
                mobile: localActive.mobile || "",
                plan: localActive.plan === "pro" ? "pro" : "free",
                emailVerified: Boolean(localActive.emailVerified),
              }),
            });
            if (!cancelled && bridged.ok && bridged.data?.user) {
              upsertSyncedUser(bridged.data.user, localActive.password || "");
              syncFromStorage();
              setServerAuthenticated(true);
            }
          } else {
            setServerAuthenticated(false);
          }
        }
      } catch {
        // Maintain local browser state if network is offline
      }
    }

    hydrateAuth();

    function handleSync() {
      syncFromStorage();
    }

    window.addEventListener("storage", handleSync);
    window.addEventListener("focus", handleSync);
    window.addEventListener("careersphere-auth-updated", handleSync);
    window.addEventListener("careersphere-profile-updated", handleSync);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("focus", handleSync);
      window.removeEventListener("careersphere-auth-updated", handleSync);
      window.removeEventListener("careersphere-profile-updated", handleSync);
    };
  }, [syncFromStorage]);

  const registerUser = useCallback(
    async (payload) => {
      const apiRes = await apiJson("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }).catch(() => null);

      if (apiRes && !apiRes.ok) {
        return {
          success: false,
          message: apiRes.data?.message || "Unable to register account.",
        };
      }

      if (apiRes?.ok && apiRes.data?.user) {
        const synced = upsertSyncedUser(apiRes.data.user, payload.password);
        saveProfileData(synced?.profile || {});
        setServerAuthenticated(true);
        syncFromStorage();
        return {
          success: true,
          user: synced,
          member: synced,
          verificationPath: apiRes.data.verificationPath || "",
          verificationToken: apiRes.data.verificationToken || "",
        };
      }

      // Offline fallback
      const localRes = registerUserStore(payload);
      if (localRes.success && localRes.user) {
        saveProfileData(localRes.user.profile || {});
      }
      syncFromStorage();
      return localRes;
    },
    [syncFromStorage]
  );

  const loginUser = useCallback(
    async (payload) => {
      const apiRes = await apiJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ ...payload, role: "member" }),
      }).catch(() => null);

      if (apiRes?.ok && apiRes.data?.user) {
        const synced = upsertSyncedUser(apiRes.data.user, payload.password);
        setServerAuthenticated(true);
        syncFromStorage();
        return { success: true, user: synced, member: synced };
      }

      // If browser has legacy local user not yet on server, bridge cleanly if password matches locally
      const localAttempt = loginUserStore(payload);
      if (localAttempt.success && localAttempt.user) {
        const bridged = await apiJson("/api/auth/sync", {
          method: "POST",
          body: JSON.stringify({
            id: localAttempt.user.id,
            name: localAttempt.user.name,
            email: localAttempt.user.email,
            password: payload.password,
            mobile: localAttempt.user.mobile || "",
            plan: localAttempt.user.plan === "pro" ? "pro" : "free",
            emailVerified: Boolean(localAttempt.user.emailVerified),
          }),
        }).catch(() => null);

        if (bridged?.ok && bridged.data?.user) {
          upsertSyncedUser(bridged.data.user, payload.password);
          setServerAuthenticated(true);
        }
        syncFromStorage();
        return localAttempt;
      }

      return {
        success: false,
        message: apiRes?.data?.message || localAttempt.message || "Invalid email or password.",
      };
    },
    [syncFromStorage]
  );

  const logoutUser = useCallback(async () => {
    await apiJson("/api/auth/logout", { method: "POST" }).catch(() => null);
    clearSession();
    setServerAuthenticated(false);
    syncFromStorage();
  }, [syncFromStorage]);

  const requestPasswordReset = useCallback(async (email) => {
    const apiRes = await apiJson("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }).catch(() => null);

    if (apiRes?.ok) {
      return {
        success: true,
        message: apiRes.data.message,
        resetPath: apiRes.data.resetPath,
        resetToken: apiRes.data.resetToken,
        email: apiRes.data.email,
      };
    }

    const fallback = verifyResetEmailStore(email);
    if (!fallback.success) {
      return {
        success: false,
        message: apiRes?.data?.message || fallback.message,
      };
    }

    // Bridge user to server store then retry issuing signed reset token
    await apiJson("/api/auth/sync", {
      method: "POST",
      body: JSON.stringify({
        id: fallback.user.id,
        name: fallback.user.name,
        email: fallback.user.email,
      }),
    }).catch(() => null);

    const retry = await apiJson("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }).catch(() => null);

    if (retry?.ok) {
      return {
        success: true,
        message: retry.data.message,
        resetPath: retry.data.resetPath,
        resetToken: retry.data.resetToken,
        email: retry.data.email,
      };
    }

    return {
      success: false,
      message: apiRes?.data?.message || "No account found for that email address.",
    };
  }, []);

  const resetPasswordWithToken = useCallback(
    async ({ token, newPassword, confirmPassword }) => {
      const apiRes = await apiJson("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, newPassword, confirmPassword }),
      }).catch(() => null);

      if (!apiRes?.ok) {
        return {
          success: false,
          message: apiRes?.data?.message || "Unable to reset password.",
        };
      }

      if (apiRes.data?.user?.email) {
        resetPasswordStore({
          email: apiRes.data.user.email,
          newPassword,
          confirmPassword,
        });
      }
      syncFromStorage();
      return { success: true, message: apiRes.data.message, user: apiRes.data.user };
    },
    [syncFromStorage]
  );

  const verifyEmailWithToken = useCallback(
    async (token) => {
      const apiRes = await apiJson("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token }),
      }).catch(() => null);

      if (!apiRes?.ok) {
        return {
          success: false,
          message: apiRes?.data?.message || "Invalid or expired verification link.",
        };
      }

      if (apiRes.data?.user) {
        const localActive = getCurrentUser();
        if (localActive && localActive.email === apiRes.data.user.email) {
          updateMemberStore(localActive.id, { emailVerified: true });
        }
        syncFromStorage();
      }

      return { success: true, message: apiRes.data.message, user: apiRes.data.user };
    },
    [syncFromStorage]
  );

  const resendVerification = useCallback(async () => {
    const apiRes = await apiJson("/api/auth/resend-verification", {
      method: "POST",
    }).catch(() => null);

    if (!apiRes?.ok) {
      return {
        success: false,
        message: apiRes?.data?.message || "Unable to generate verification link.",
      };
    }

    return {
      success: true,
      message: apiRes.data.message,
      verificationPath: apiRes.data.verificationPath,
      verificationToken: apiRes.data.verificationToken,
    };
  }, []);

  const changePassword = useCallback(
    async (payload) => {
      const apiRes = await apiJson("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(payload),
      }).catch(() => null);

      if (apiRes && !apiRes.ok) {
        return {
          success: false,
          message: apiRes.data?.message || "Unable to update password.",
        };
      }

      const localRes = changePasswordStore(payload);
      syncFromStorage();
      return apiRes?.ok ? { success: true, message: apiRes.data.message } : localRes;
    },
    [syncFromStorage]
  );

  const updateAccount = useCallback(
    async (changes) => {
      const active = getCurrentUser();
      if (!active) {
        return { success: false, message: "Please sign in first." };
      }

      const apiRes = await apiJson("/api/auth/account", {
        method: "PATCH",
        body: JSON.stringify(changes),
      }).catch(() => null);

      if (apiRes && !apiRes.ok) {
        return {
          success: false,
          message: apiRes.data?.message || "Unable to update account.",
        };
      }

      const nextChanges = apiRes?.data?.user
        ? {
            name: apiRes.data.user.name,
            email: apiRes.data.user.email,
            mobile: apiRes.data.user.mobile,
            plan: apiRes.data.user.plan,
            emailVerified: apiRes.data.user.emailVerified,
          }
        : changes;

      const localRes = updateMemberStore(active.id, nextChanges);
      syncFromStorage();
      return localRes.success
        ? { success: true, user: localRes.user, message: "Account updated." }
        : localRes;
    },
    [syncFromStorage]
  );

  const deleteAccount = useCallback(
    async (confirmation) => {
      const active = getCurrentUser();
      const apiRes = await apiJson("/api/auth/account", {
        method: "DELETE",
        body: JSON.stringify({ confirmation }),
      }).catch(() => null);

      if (apiRes && !apiRes.ok) {
        return {
          success: false,
          message: apiRes.data?.message || "Unable to delete account.",
        };
      }

      if (active?.id) {
        deleteUserLocally(active.id);
      } else {
        clearSession();
      }
      setServerAuthenticated(false);
      syncFromStorage();
      return { success: true, message: "Account deleted permanently." };
    },
    [syncFromStorage]
  );

  const exportMyData = useCallback(async () => {
    const active = getCurrentUser();
    if (!active || typeof window === "undefined") {
      return { success: false, message: "Please sign in first." };
    }

    const serverExport = await apiJson("/api/auth/export", { method: "GET" }).catch(
      () => null
    );

    let savedResumes = null;
    let savedPortfolios = null;
    let savedLetters = null;
    let savedJobs = null;
    let applications = null;
    try {
      savedResumes = JSON.parse(localStorage.getItem("careersphere-resumes") || "null");
      savedPortfolios = JSON.parse(localStorage.getItem("careersphere-portfolios") || "null");
      savedLetters = JSON.parse(localStorage.getItem("careersphere-cover-letters") || "null");
      savedJobs = JSON.parse(localStorage.getItem("careersphere-saved-jobs") || "null");
      applications = JSON.parse(localStorage.getItem("careersphere-applications") || "null");
    } catch {
      // Ignore parse failures cleanly
    }

    const bundle = {
      exportedAt: new Date().toISOString(),
      account: serverExport?.ok ? serverExport.data?.account : {
        id: active.id,
        name: active.name,
        email: active.email,
        mobile: active.mobile || "",
        role: active.role || "member",
        plan: active.plan || "free",
        emailVerified: Boolean(active.emailVerified),
        createdAt: active.createdAt,
      },
      masterProfile: getProfileData(),
      resumes: savedResumes,
      coverLetters: savedLetters,
      portfolios: savedPortfolios,
      savedJobs,
      applications,
    };

    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `careersphere-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    return { success: true };
  }, []);

  const verifyResetEmail = useCallback((email) => verifyResetEmailStore(email), []);

  const resetPassword = useCallback(
    (payload) => {
      const res = resetPasswordStore(payload);
      syncFromStorage();
      return res;
    },
    [syncFromStorage]
  );

  const updateProfile = useCallback(
    (nextProfile) => {
      const saved = saveProfileData(nextProfile);
      syncFromStorage();
      return saved;
    },
    [syncFromStorage]
  );

  const value = useMemo(
    () => ({
      ready,
      serverAuthenticated,
      users,
      session,
      currentUser,
      isAuthenticated: Boolean(currentUser),
      registerUser,
      loginUser,
      logoutUser,
      requestPasswordReset,
      resetPasswordWithToken,
      verifyEmailWithToken,
      resendVerification,
      verifyResetEmail,
      resetPassword,
      changePassword,
      updateAccount,
      deleteAccount,
      exportMyData,
      updateProfile,
      refreshAuth: syncFromStorage,
    }),
    [
      ready,
      serverAuthenticated,
      users,
      session,
      currentUser,
      registerUser,
      loginUser,
      logoutUser,
      requestPasswordReset,
      resetPasswordWithToken,
      verifyEmailWithToken,
      resendVerification,
      verifyResetEmail,
      resetPassword,
      changePassword,
      updateAccount,
      deleteAccount,
      exportMyData,
      updateProfile,
      syncFromStorage,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider />");
  }
  return ctx;
}
