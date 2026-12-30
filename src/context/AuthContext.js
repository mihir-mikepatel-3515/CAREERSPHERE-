"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfigError } from "@/lib/supabase/config.mjs";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import {
  deactivateSupabaseUserData,
  hydrateSupabaseUserData,
} from "@/lib/supabase/userDataSync";
import {
  changePassword as changePasswordWithSupabase,
  clearSession,
  deleteUserLocally,
  getCurrentUser,
  getSession,
  getUsers,
  loginUser as loginUserWithSupabase,
  registerUser as registerUserWithSupabase,
  resetPassword as resetPasswordWithSupabase,
  updateMember as updateMemberStore,
  upsertSyncedUser,
  verifyResetEmail as requestSupabaseResetEmail,
} from "@/lib/memberAuth";
import { getProfileData, saveProfileData } from "@/lib/profileManager";

const AuthContext = createContext(null);

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    signal: options.signal || (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined),
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function withTimeout(promise, ms, fallback) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

export function AuthProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [serverAuthenticated, setServerAuthenticated] = useState(false);
  const [dataStoreReady, setDataStoreReady] = useState(false);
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
        role: activeUser.role === "admin" ? "admin" : "member",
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
    const supabase = createClient();

    if (!supabase) {
      deactivateSupabaseUserData();
      queueMicrotask(() => {
        if (!cancelled) syncFromStorage();
      });
      return () => {
        cancelled = true;
      };
    }

    // Hard safety net: never leave candidate pages stuck on the session loader indefinitely.
    const safetyTimer = setTimeout(() => {
      if (!cancelled) syncFromStorage();
    }, 10000);

    async function hydrateAuth() {
      try {
        // Read local session first so guests without cookies do not trigger unnecessary network fetches.
        const { data: sessionData } = await withTimeout(
          supabase.auth.getSession().catch(() => ({ data: { session: null } })),
          5000,
          { data: { session: null } }
        );
        if (!sessionData?.session) {
          if (cancelled) return;
          deactivateSupabaseUserData();
          setDataStoreReady(false);
          clearSession();
          setServerAuthenticated(false);
          return;
        }
        const { data: supaData } = await withTimeout(
          supabase.auth.getUser().catch(() => ({ data: { user: null } })),
          8000,
          { data: { user: null } }
        );
        // The admin layout handles its own cookie. Member state only follows Supabase.
        const me = supaData?.user
          ? await apiJson("/api/auth/me", { method: "GET" }).catch(() => null)
          : null;

        if (cancelled) return;

        if (me?.ok && me.data?.user) {
          const userId = supaData?.user?.id || me.data.user.id;
          const dataStore = await withTimeout(
            hydrateSupabaseUserData(userId),
            8000,
            { success: false }
          );
          if (cancelled) return;
          setDataStoreReady(dataStore.success);
          if (me.data.user.role !== "admin" || supaData?.user) {
            upsertSyncedUser(me.data.user);
          }
          setServerAuthenticated(true);
        } else if (supaData?.user) {
          const dataStore = await withTimeout(
            hydrateSupabaseUserData(supaData.user.id),
            8000,
            { success: false }
          );
          if (cancelled) return;
          setDataStoreReady(dataStore.success);
          const mapped = mapSupabaseUser(supaData.user);
          if (mapped) upsertSyncedUser(mapped);
          setServerAuthenticated(true);
        } else {
          deactivateSupabaseUserData();
          setDataStoreReady(false);
          clearSession();
          setServerAuthenticated(false);
        }
      } catch {
        deactivateSupabaseUserData();
        setDataStoreReady(false);
        clearSession();
        setServerAuthenticated(false);
      } finally {
        clearTimeout(safetyTimer);
        if (!cancelled) {
          syncFromStorage();
        }
      }
    }

    hydrateAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSupaSession) => {
      if (cancelled || event === "INITIAL_SESSION") return;
      if (cancelled) return;
      if (nextSupaSession?.user) {
        void (async () => {
          const dataStore = await hydrateSupabaseUserData(nextSupaSession.user.id);
          if (cancelled) return;
          setDataStoreReady(dataStore.success);
          const mapped = mapSupabaseUser(nextSupaSession.user);
          if (mapped) upsertSyncedUser(mapped);
          setServerAuthenticated(true);
          syncFromStorage();
        })();
      } else {
        deactivateSupabaseUserData();
        setDataStoreReady(false);
        clearSession();
        setServerAuthenticated(false);
        syncFromStorage();
      }
    });

    function handleSync() {
      syncFromStorage();
    }

    window.addEventListener("storage", handleSync);
    window.addEventListener("focus", handleSync);
    window.addEventListener("careersphere-auth-updated", handleSync);
    window.addEventListener("careersphere-profile-updated", handleSync);

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      authListener?.subscription?.unsubscribe();
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("focus", handleSync);
      window.removeEventListener("careersphere-auth-updated", handleSync);
      window.removeEventListener("careersphere-profile-updated", handleSync);
    };
  }, [syncFromStorage]);

  const registerUser = useCallback(
    async (payload) => {
      if (!createClient()) {
        return { success: false, message: getSupabaseConfigError() };
      }

      const res = await registerUserWithSupabase(payload);
      if (!res.success) {
        return res;
      }

      if (!res.needsEmailConfirmation && res.user) {
        const dataStore = await hydrateSupabaseUserData(res.user.id);
        setDataStoreReady(dataStore.success);
        saveProfileData(res.user.profile || {});
        setServerAuthenticated(true);
      }
      syncFromStorage();
      return res;
    },
    [syncFromStorage]
  );

  const loginUser = useCallback(
    async (payload) => {
      if (!createClient()) {
        return { success: false, message: getSupabaseConfigError() };
      }

      const res = await loginUserWithSupabase(payload);
      if (!res.success) {
        return res;
      }

      // Refresh server profile metadata (e.g., profiles table role) cleanly
      const me = await apiJson("/api/auth/me", { method: "GET" }).catch(() => null);
      if (me?.ok && me.data?.user) {
        upsertSyncedUser(me.data.user);
      }

      const dataStore = await hydrateSupabaseUserData(res.user.id);
      setDataStoreReady(dataStore.success);
      setServerAuthenticated(true);
      syncFromStorage();
      return {
        ...res,
        user: getCurrentUser() || res.user,
      };
    },
    [syncFromStorage]
  );

  const logoutUser = useCallback(async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore client signOut errors
    }
    await apiJson("/api/auth/logout", { method: "POST" }).catch(() => null);
    deactivateSupabaseUserData();
    setDataStoreReady(false);
    clearSession();
    setServerAuthenticated(false);
    syncFromStorage();
  }, [syncFromStorage]);

  const requestPasswordReset = useCallback(async (email) => {
    return requestSupabaseResetEmail(email);
  }, []);

  const resetPasswordWithToken = useCallback(
    async ({ token, tokenHash, newPassword, confirmPassword }) => {
      if (tokenHash || token) {
        try {
          const supabase = createClient();
          if (tokenHash) {
            await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
          }
        } catch {
          // Session may already be active from /auth/confirm
        }
      }

      const res = await resetPasswordWithSupabase({ newPassword, confirmPassword });
      if (res.success) {
        syncFromStorage();
      }
      return res;
    },
    [syncFromStorage]
  );

  const verifyEmailWithToken = useCallback(
    async (tokenHash, type = "signup") => {
      if (!tokenHash) {
        return { success: false, message: "Missing verification token." };
      }

      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (error) {
          return {
            success: false,
            message: error.message || "Invalid or expired verification link.",
          };
        }

        const mapped = mapSupabaseUser(data?.user);
        if (mapped) {
          upsertSyncedUser({ ...mapped, emailVerified: true });
          const dataStore = await hydrateSupabaseUserData(mapped.id);
          setDataStoreReady(dataStore.success);
          setServerAuthenticated(true);
        }
        syncFromStorage();
        return {
          success: true,
          message: "Your email address has been verified!",
          user: mapped,
        };
      } catch (err) {
        return {
          success: false,
          message: err?.message || "Invalid or expired verification link.",
        };
      }
    },
    [syncFromStorage]
  );

  const resendVerification = useCallback(async (explicitEmail) => {
    const active = getCurrentUser();
    const targetEmail = String(explicitEmail || active?.email || "").trim().toLowerCase();
    if (!targetEmail) {
      return { success: false, message: "Please provide an email address first." };
    }

    try {
      const result = await apiJson("/api/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: targetEmail }),
      });
      if (!result.ok || !result.data?.success) {
        return { success: false, message: result.data?.message || "Unable to send verification email." };
      }
      return {
        success: true,
        message: result.data.message || `Confirmation email sent to ${targetEmail}. Please check your inbox.`,
      };
    } catch (err) {
      return {
        success: false,
        message: err?.message || "Unable to send verification email.",
      };
    }
  }, []);

  const changePassword = useCallback(
    async (payload) => {
      const res = await changePasswordWithSupabase(payload);
      if (res.success) {
        syncFromStorage();
      }
      return res;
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
            emailVerified: apiRes.data.user.emailVerified,
          }
        : changes;

      const localRes = updateMemberStore(active.id, nextChanges);
      syncFromStorage();
      return localRes.success
        ? {
            success: true,
            user: localRes.user,
            message: apiRes?.data?.message || "Account updated.",
          }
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

      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Ignore client signOut errors
      }

      if (active?.id) {
        deleteUserLocally(active.id);
      } else {
        clearSession();
      }
      setServerAuthenticated(false);
      syncFromStorage();
      return {
        success: true,
        message: apiRes?.data?.message || "Account deleted permanently.",
      };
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
      savedResumes = JSON.parse(localStorage.getItem(`careersphere-resumes-${active.id}`) || "null");
      savedPortfolios = JSON.parse(localStorage.getItem(`careersphere-portfolios-${active.id}`) || "null");
      savedLetters = JSON.parse(localStorage.getItem(`careersphere-cover-letters-${active.id}`) || "null");
      savedJobs = JSON.parse(localStorage.getItem(`careersphere-saved-jobs-${active.id}`) || "null");
      applications = JSON.parse(localStorage.getItem(`careersphere-applications-${active.id}`) || "null");
    } catch {
      // Ignore parse failures cleanly
    }

    const bundle = {
      exportedAt: new Date().toISOString(),
      account: serverExport?.ok
        ? serverExport.data?.account
        : {
            id: active.id,
            name: active.name,
            email: active.email,
            mobile: active.mobile || "",
            role: active.role || "member",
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

  const verifyResetEmail = useCallback((email) => requestSupabaseResetEmail(email), []);

  const resetPassword = useCallback(
    async (payload) => {
      const res = await resetPasswordWithSupabase(payload);
      if (res.success) {
        syncFromStorage();
      }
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
      dataStoreReady,
      users,
      session,
      currentUser,
      isAuthenticated: Boolean(currentUser && serverAuthenticated),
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
      dataStoreReady,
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
