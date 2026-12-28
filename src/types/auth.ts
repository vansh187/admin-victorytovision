export type AdminRole = 'SUPER_ADMIN' | 'ADMIN' | 'BRANCH_MANAGER' | 'KYC_REVIEWER' | 'VIEWER';

export interface User {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  employeeId?: string;
  avatarUrl?: string | null;
}

export interface LoginPayload {
  /** Email or employee ID */
  identifier: string;
  password: string;
  remember: boolean;
}

export interface SignupPayload {
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}
