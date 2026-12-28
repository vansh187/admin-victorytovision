/** Roles seeded on the backend (StaffRole enum). Unknown future roles are still accepted as strings. */
export type StaffRole = 'ADMIN' | 'APPROVER' | 'TEAM_LEADER' | 'KYC_REVIEWER' | 'FIELD_VERIFIER';

export type StaffStatus = 'INVITED' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'EXITED' | 'REJECTED';

/** App-side user model (camelCase), mapped from the backend's StaffProfileResponse. */
export interface User {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  mobile: string | null;
  status: StaffStatus | string;
  roles: Array<StaffRole | string>;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface LoginPayload {
  /** Work email or employee ID */
  identifier: string;
  password: string;
  remember: boolean;
}

export interface SignupPayload {
  fullName: string;
  email: string;
  mobile: string;
  employeeId: string;
  password: string;
}

export interface LoginResult {
  token: string;
  expiresAt: string;
  sessionId: string;
  user: User;
}

export interface SignupResult {
  user: User;
  /** e.g. "Your account is waiting for approval by an administrator..." */
  message: string;
}

// ---- Backend DTOs (snake_case, exactly as in /openapi.json) ----

export interface StaffProfileDto {
  id: string;
  employee_id: string;
  full_name: string;
  email: string;
  mobile: string | null;
  status: string;
  roles: string[];
  created_at: string;
  last_login_at: string | null;
}

export interface StaffLoginDto {
  token_type: 'Bearer';
  token: string;
  expires_at: string;
  session_id: string;
  user: StaffProfileDto;
}

export interface StaffSignupDto {
  user: StaffProfileDto;
  message?: string;
}
