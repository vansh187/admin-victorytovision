import type { LoginResult, SignupResult, StaffLoginDto, StaffProfileDto, StaffSignupDto, User } from '@/types/auth';

/** Backend field name → form field name, used to place server validation errors under the right input. */
export const AUTH_FIELD_MAP: Record<string, string> = {
  full_name: 'fullName',
  employee_id: 'employeeId',
  email: 'email',
  mobile: 'mobile',
  password: 'password',
  identifier: 'identifier',
};

export function toUser(dto: StaffProfileDto): User {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    name: dto.full_name?.trim() || dto.email,
    email: dto.email,
    mobile: dto.mobile ?? null,
    status: dto.status,
    roles: Array.isArray(dto.roles) ? dto.roles : [],
    createdAt: dto.created_at,
    lastLoginAt: dto.last_login_at ?? null,
  };
}

export function toLoginResult(dto: StaffLoginDto): LoginResult {
  if (!dto?.token || !dto.user) throw new Error('Login response is missing the token or user');
  return {
    token: dto.token,
    // If the backend ever omits expiry, fall back to 12h so the session still ends eventually.
    expiresAt: dto.expires_at ?? new Date(Date.now() + 12 * 3600_000).toISOString(),
    sessionId: dto.session_id,
    user: toUser(dto.user),
  };
}

export function toSignupResult(dto: StaffSignupDto): SignupResult {
  return {
    user: toUser(dto.user),
    message: dto.message || 'Your account is waiting for approval by an administrator. You can log in once it is approved.',
  };
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  APPROVER: 'Approver',
  TEAM_LEADER: 'Team Leader',
  KYC_REVIEWER: 'KYC Reviewer',
  FIELD_VERIFIER: 'Field Verifier',
};

export const roleLabel = (role: string) =>
  ROLE_LABELS[role] ?? role.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** "Admin", "Approver + 1", or "Staff" when no roles are assigned yet. */
export function primaryRoleLabel(roles: string[]): string {
  if (!roles.length) return 'Staff';
  const first = roles.includes('ADMIN') ? 'ADMIN' : roles[0]!;
  return roles.length > 1 ? `${roleLabel(first)} +${roles.length - 1}` : roleLabel(first);
}
