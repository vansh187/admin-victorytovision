import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setUnauthorizedHandler } from '@/api/client';
import { ApiError } from '@/api/errors';
import { session } from '@/api/session';
import { authService } from '@/services/auth.service';
import type { LoginPayload, SignupPayload, SignupResult, User } from '@/types/auth';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  /** Why the user was signed out without asking (expired token, suspended account…), shown on the login screen. */
  signOutReason: string | null;
  clearSignOutReason: () => void;
  login: (payload: LoginPayload) => Promise<User>;
  /** Creates an account that must be approved by an ADMIN. Does NOT sign the user in. */
  signup: (payload: SignupPayload) => Promise<SignupResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const EXPIRED_MSG = 'Your session has expired. Please sign in again.';
// setTimeout overflows above ~24.8 days.
const MAX_TIMEOUT = 2_147_483_647;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Restored synchronously from storage (expired sessions are dropped): no loading screen on refresh.
  const [user, setUser] = useState<User | null>(() => session.get()?.user ?? null);
  const [signOutReason, setSignOutReason] = useState<string | null>(null);

  const endSession = useCallback(
    (reason: string | null) => {
      session.clear();
      queryClient.clear();
      setUser(null);
      setSignOutReason(reason);
    },
    [queryClient],
  );

  // A 401 from any authenticated call ends the session; so does 403 ACCOUNT_SUSPENDED/CLOSED (with the server's message).
  useEffect(() => {
    setUnauthorizedHandler((error) => endSession(error.isAccountBlocked && error.fromServer ? error.message : EXPIRED_MSG));
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  // Sign out exactly when the token expires, even if the user is idle on a page.
  useEffect(() => {
    if (!user) return;
    const ms = session.msUntilExpiry();
    if (ms === null) return;
    const t = setTimeout(() => endSession(EXPIRED_MSG), Math.min(Math.max(ms, 0), MAX_TIMEOUT));
    return () => clearTimeout(t);
  }, [user, endSession]);

  // Revalidate the stored profile in the background (never blocks rendering): picks up role changes,
  // and signs out suspended/closed accounts.
  useEffect(() => {
    if (!session.getToken()) return;
    const controller = new AbortController();
    authService
      .me(controller.signal)
      .then((fresh) => {
        session.updateUser(fresh);
        setUser(fresh);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) endSession(err.fromServer ? err.message : 'Your account is no longer active.');
        // 401 is already handled by the unauthorized handler. Network errors: keep the cached session.
      });
    return () => controller.abort();
  }, [endSession]);

  const login = useCallback(
    async ({ remember, ...creds }: LoginPayload) => {
      const res = await authService.login({ ...creds, remember });
      session.set({ token: res.token, expiresAt: res.expiresAt, sessionId: res.sessionId, user: res.user }, remember);
      queryClient.clear(); // never show a previous user's cached data
      setSignOutReason(null);
      setUser(res.user);
      return res.user;
    },
    [queryClient],
  );

  const signup = useCallback((payload: SignupPayload) => authService.signup(payload), []);

  const logout = useCallback(async () => {
    await authService.logout();
    endSession(null);
  }, [endSession]);

  const clearSignOutReason = useCallback(() => setSignOutReason(null), []);

  const value = useMemo(
    () => ({ user, isAuthenticated: user !== null, signOutReason, clearSignOutReason, login, signup, logout }),
    [user, signOutReason, clearSignOutReason, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
