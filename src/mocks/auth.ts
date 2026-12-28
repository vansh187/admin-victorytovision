import type { AuthResponse, LoginPayload, SignupPayload, User } from '@/types/auth';

export const mockUser: User = {
  id: 'usr_0001',
  name: 'Super Admin',
  email: 'admin@victorytovision.in',
  role: 'SUPER_ADMIN',
  employeeId: 'EMP-001',
};

export function mockLogin(payload: LoginPayload): AuthResponse {
  // Lets you exercise the error path in mock mode.
  if (payload.password === 'wrong') {
    throw Object.assign(new Error('Invalid credentials'), { status: 401 });
  }
  const isEmail = payload.identifier.includes('@');
  return {
    token: `mock.${btoa(payload.identifier)}.${Date.now()}`,
    user: { ...mockUser, email: isEmail ? payload.identifier : mockUser.email },
  };
}

export function mockSignup(payload: SignupPayload): AuthResponse {
  return {
    token: `mock.${btoa(payload.email)}.${Date.now()}`,
    user: {
      id: `usr_${Math.random().toString(36).slice(2, 8)}`,
      name: payload.fullName,
      email: payload.email,
      role: 'ADMIN',
      employeeId: payload.employeeId,
    },
  };
}
