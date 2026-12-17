import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, apiFetch, getToken, logout, saveToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return null;
    }
    try {
      const data = await apiFetch('/users/profile');
      const profile = data?.user ?? data;
      setUser(profile);
      return profile;
    } catch (err) {
      // Keep the token on network/offline errors; apiFetch already cleared it on 401.
      if (err instanceof ApiError && err.status === 401) setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [refreshUser]);

  // saveToken/logout also fire the legacy window 'login'/'logout' events for not-yet-migrated listeners.
  const signIn = useCallback((token, nextUser) => {
    saveToken(token);
    setUser(nextUser);
  }, []);

  const signOut = useCallback(() => {
    logout();
    setUser(null);
  }, []);

  const value = useMemo(() => {
    const role = user?.role;
    return {
      user,
      setUser,
      loading,
      isAdmin: role === 'admin',
      isModerator: role === 'admin' || role === 'moderator',
      signIn,
      signOut,
      refreshUser,
    };
  }, [user, loading, signIn, signOut, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
