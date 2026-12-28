import { ApiError } from '@/api/errors';
import type { LoginPayload, SignupPayload, StaffLoginDto, StaffProfileDto, StaffSignupDto } from '@/types/auth';

/** Mock data in the backend's own DTO shape, so the mapper is exercised in mock mode too. */
export const mockStaff: StaffProfileDto = {
  id: '00000000-0000-4000-8000-000000000001',
  employee_id: 'EMP-001',
  full_name: 'Super Admin',
  email: 'admin@victorytovision.in',
  mobile: '9876543210',
  status: 'ACTIVE',
  roles: ['ADMIN'],
  created_at: '2025-01-01T00:00:00Z',
  last_login_at: null,
};

export function mockLogin(payload: LoginPayload): StaffLoginDto {
  if (payload.password === 'wrong') {
    throw new ApiError('Incorrect email/employee ID or password.', { kind: 'http', status: 401, code: 'INVALID_CREDENTIALS', fromServer: true });
  }
  if (payload.password === 'pending') {
    throw new ApiError('Your account is waiting for approval by an administrator.', { kind: 'http', status: 403, code: 'ACCOUNT_PENDING_APPROVAL', fromServer: true });
  }
  return {
    token_type: 'Bearer',
    token: `mock.${Date.now()}`,
    expires_at: new Date(Date.now() + 8 * 3600_000).toISOString(),
    session_id: '00000000-0000-4000-8000-0000000000aa',
    user: payload.identifier.includes('@') ? { ...mockStaff, email: payload.identifier } : mockStaff,
  };
}

export function mockSignup(payload: SignupPayload): StaffSignupDto {
  return {
    user: {
      ...mockStaff,
      id: crypto.randomUUID?.() ?? mockStaff.id,
      full_name: payload.fullName,
      email: payload.email,
      employee_id: payload.employeeId,
      mobile: payload.mobile,
      status: 'PENDING_APPROVAL',
      roles: [],
    },
    message: 'Your account is waiting for approval by an administrator. You can log in once it is approved.',
  };
}
