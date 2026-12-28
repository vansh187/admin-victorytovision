import { api } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { env } from '@/config/env';
import { mockLogin, mockSignup, mockUser } from '@/mocks/auth';
import type { AuthResponse, LoginPayload, SignupPayload, User } from '@/types/auth';

/** Runs a mock synchronously but surfaces thrown errors as ApiError, like the real client. */
function fromMock<T>(fn: () => T): Promise<T> {
  try {
    return Promise.resolve(fn());
  } catch (err) {
    const status = (err as { status?: number }).status ?? 400;
    return Promise.reject(new ApiError((err as Error).message, { kind: 'http', status }));
  }
}

export const authService = {
  login(payload: LoginPayload): Promise<AuthResponse> {
    if (env.useMocks) return fromMock(() => mockLogin(payload));
    return api.post<AuthResponse>(
      endpoints.auth.login,
      { identifier: payload.identifier, password: payload.password },
      { auth: false },
    );
  },

  signup(payload: SignupPayload): Promise<AuthResponse> {
    if (env.useMocks) return fromMock(() => mockSignup(payload));
    return api.post<AuthResponse>(endpoints.auth.signup, payload, { auth: false });
  },

  me(signal?: AbortSignal): Promise<User> {
    if (env.useMocks) return Promise.resolve(mockUser);
    return api.get<User>(endpoints.auth.me, { signal });
  },

  async logout(): Promise<void> {
    if (env.useMocks) return;
    // Best effort: the local session is cleared regardless of the server response.
    await api.post(endpoints.auth.logout).catch(() => undefined);
  },
};
