import { api } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { env } from '@/config/env';
import { mockLogin, mockSignup, mockStaff } from '@/mocks/auth';
import type {
  LoginPayload,
  LoginResult,
  SignupPayload,
  SignupResult,
  StaffLoginDto,
  StaffProfileDto,
  StaffSignupDto,
  User,
} from '@/types/auth';
import { toLoginResult, toSignupResult, toUser } from './auth.mapper';

/** Runs a mock but behaves like the network: async, and thrown errors become rejections. */
const fromMock = <T>(fn: () => T): Promise<T> => new Promise((resolve) => resolve(fn()));

export const authService = {
  /** POST /admin/auth/login: work email or employee ID + password. */
  async login({ identifier, password }: LoginPayload): Promise<LoginResult> {
    const dto = env.mocks.auth
      ? await fromMock(() => mockLogin({ identifier, password, remember: false }))
      : await api.post<StaffLoginDto>(endpoints.adminAuth.login, { identifier, password }, { auth: false });
    return toLoginResult(dto);
  },

  /** POST /admin/auth/signup: creates a PENDING_APPROVAL account. Returns no token. */
  async signup(p: SignupPayload): Promise<SignupResult> {
    const dto = env.mocks.auth
      ? await fromMock(() => mockSignup(p))
      : await api.post<StaffSignupDto>(
          endpoints.adminAuth.signup,
          { full_name: p.fullName, email: p.email, mobile: p.mobile, employee_id: p.employeeId, password: p.password },
          { auth: false },
        );
    return toSignupResult(dto);
  },

  /** GET /admin/auth/me: the logged-in staff member, with roles. */
  async me(signal?: AbortSignal): Promise<User> {
    const dto = env.mocks.auth ? mockStaff : await api.get<StaffProfileDto>(endpoints.adminAuth.me, { signal });
    return toUser(dto);
  },

  /** POST /admin/auth/logout: ends this session server-side. Best effort; the local session is cleared regardless. */
  async logout(): Promise<void> {
    if (env.mocks.auth) return;
    await api.post(endpoints.adminAuth.logout, undefined, { timeoutMs: 8000 }).catch(() => undefined);
  },

  /** GET /health: fire-and-forget ping so a sleeping Render instance starts waking while the user types. */
  warmUp(): void {
    if (env.mocks.auth) return;
    void api.get(endpoints.health, { auth: false, timeoutMs: 90_000 }).catch(() => undefined);
  },
};
