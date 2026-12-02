import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import authClient, {
  setAccessToken as setTokenInMemory,
  clearAccessToken,
  parseJwtPayload,
  onSessionExpired,
  canAttemptSilentRefresh,
  getCachedUserIdentity,
  cacheUserIdentity,
} from "../../services/authClient.js";
import customerService from "../../services/customerService.js";
import { setOnUnauthorized } from "../../services/apiClient.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessTokenState] = useState(null);
  const [loading, setLoading] = useState(true);

  const buildUserFromToken = useCallback((token, profile = null, overrides = {}) => {
    const payload = parseJwtPayload(token);
    if (!payload) return null;
    const userId = payload.sub || payload.userId || "";
    const cached = getCachedUserIdentity(userId);

    const fullName =
      profile?.fullName ||
      overrides.fullName ||
      cached.fullName ||
      payload.fullName ||
      payload.name ||
      "";
    const email =
      overrides.email ||
      cached.email ||
      payload.email ||
      "";
    const phone =
      profile?.phone ||
      overrides.phone ||
      cached.phone ||
      payload.phone ||
      "";
    const avatarUrl = profile?.avatarUrl || "";

    return {
      id: userId || "user",
      email,
      fullName,
      name: fullName,
      phone,
      avatarUrl,
      profile_picture: avatarUrl || undefined,
      role: payload.role || "customer",
      accountType: payload.account_type || payload.accountType || "CUSTOMER",
      sessionId: payload.session_id,
    };
  }, []);

  // Synchronize module variable with React state
  const updateSession = useCallback(
    (token, overrides = {}) => {
      if (token) {
        setTokenInMemory(token);
        setAccessTokenState(token);
        const built = buildUserFromToken(token, null, overrides);
        if (built) {
          setUser(built);
        }
      } else {
        clearAccessToken();
        setAccessTokenState(null);
        setUser(null);
      }
    },
    [buildUserFromToken]
  );

  // Hydrate fullName/email/phone/avatarUrl from Central Auth (/auth/me) and website backend (/me/profile)
  const hydrateProfile = useCallback(
    async (token, overrides = {}) => {
      if (!token) return;
      try {
        const [meResult, profileResult] = await Promise.allSettled([
          authClient.getMe(token),
          customerService.getProfile(),
        ]);

        const me = meResult.status === "fulfilled" ? meResult.value : null;
        const profile = profileResult.status === "fulfilled" ? profileResult.value : null;

        const mergedOverrides = {
          ...overrides,
          ...(me?.email ? { email: overrides.email || me.email } : {}),
          ...(me?.fullName ? { fullName: overrides.fullName || me.fullName } : {}),
          ...(me?.phone ? { phone: overrides.phone || me.phone } : {}),
        };

        const built = buildUserFromToken(token, profile, mergedOverrides);
        if (built) {
          if (built.id && (built.fullName || built.email || built.phone)) {
            cacheUserIdentity(built.id, {
              email: built.email || undefined,
              fullName: built.fullName || undefined,
              phone: built.phone || undefined,
            });
          }
          setUser(built);
        }
      } catch {
        // Non-fatal: keep token/cached identity if profile fetch fails
      }
    },
    [buildUserFromToken]
  );

  // Guard against double invocation in React StrictMode
  const silentRefreshTriggered = useRef(false);

  // Register unauthorized handlers to bring user to logged out state if token refresh fails
  useEffect(() => {
    setOnUnauthorized(() => {
      updateSession(null);
    });
    const unsubscribe = onSessionExpired(() => {
      updateSession(null);
    });
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [updateSession]);

  useEffect(() => {
    if (silentRefreshTriggered.current) return;
    silentRefreshTriggered.current = true;

    const restoreSession = async () => {
      if (!canAttemptSilentRefresh()) {
        updateSession(null);
        setLoading(false);
        return;
      }
      try {
        const refreshedToken = await authClient.refreshAccessToken();
        if (refreshedToken) {
          updateSession(refreshedToken);
          await hydrateProfile(refreshedToken);
        } else {
          updateSession(null);
        }
      } catch {
        updateSession(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, [updateSession, hydrateProfile]);

  /**
   * Log in using email & password
   */
  const login = useCallback(
    async ({ email, password }) => {
      const data = await authClient.login({ email, password });
      if (data?.accessToken) {
        updateSession(data.accessToken, { email: email.trim() });
        await hydrateProfile(data.accessToken, { email: email.trim() });
      }
      return data;
    },
    [updateSession, hydrateProfile]
  );

  /**
   * Register a new account
   */
  const register = useCallback(
    async ({ email, password, fullName, phone, accountType = "CUSTOMER" }) => {
      const data = await authClient.register({ email, password, fullName, phone, accountType });
      if (data?.accessToken) {
        updateSession(data.accessToken, {
          email: email.trim(),
          fullName: fullName.trim(),
          phone: phone ? phone.trim() : "",
        });
      }
      return data;
    },
    [updateSession]
  );

  /**
   * Log out and terminate session
   */
  const logout = useCallback(async () => {
    try {
      await authClient.logout();
    } catch (e) {
      console.warn("Central Auth logout error:", e.message || e);
    } finally {
      updateSession(null);
    }
  }, [updateSession]);

  /**
   * Manually trigger token refresh
   */
  const refreshSession = useCallback(async () => {
    const token = await authClient.refreshAccessToken();
    if (token) {
      updateSession(token);
      await hydrateProfile(token);
      return token;
    }
    updateSession(null);
    return null;
  }, [updateSession, hydrateProfile]);

  const value = {
    user,
    setUser,
    accessToken,
    isAuthenticated: Boolean(accessToken),
    loading,
    login,
    register,
    logout,
    refreshSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export default AuthContext;
