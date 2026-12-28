import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setUnauthorizedHandler } from '@/api/client';
import { ApiError } from '@/api/errors';
import { session } from '@/api/session';
import { authService } from '@/services/auth.service';
import type { LoginPayload, SignupPayload, User } from '@/types/auth';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  signup: (payload: SignupPayload) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Restored synchronously from storage: no loading screen on refresh.
  const [user, setUser] = useState<User | null>(() => session.get()?.user ?? null);

  const clearLocal = useCallback(() => {
    session.clear();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  // Any 401 from the API ends the session.
  useEffect(() => {
    setUnauthorizedHandler(clearLocal);
    return () => setUnauthorizedHandler(null);
  }, [clearLocal]);

  // Revalidate the stored user in the background (never blocks rendering).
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
        if (err instanceof ApiError && err.isUnauthorized) clearLocal();
        // Network errors: keep the cached session; requests will retry.
      });
    return () => controller.abort();
  }, [clearLocal]);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authService.login(payload);
    session.set(res, payload.remember);
    setUser(res.user);
    return res.user;
  }, []);

  const signup = useCallback(async (payload: SignupPayload) => {
    const res = await authService.signup(payload);
    session.set(res, true);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    clearLocal();
  }, [clearLocal]);

  const value = useMemo(
    () => ({ user, isAuthenticated: user !== null, login, signup, logout }),
    [user, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
