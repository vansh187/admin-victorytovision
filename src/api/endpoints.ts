/**
 * Paths relative to VITE_API_BASE_URL (/api/v1).
 * Source of truth: https://victorytovisionbackend.onrender.com/docs
 */
export const endpoints = {
  health: '/health',
  adminAuth: {
    signup: '/admin/auth/signup',
    login: '/admin/auth/login',
    me: '/admin/auth/me',
    logout: '/admin/auth/logout',
  },
  adminStaff: {
    list: '/admin/staff',
    approve: (staffId: string) => `/admin/staff/${encodeURIComponent(staffId)}/approve`,
    reject: (staffId: string) => `/admin/staff/${encodeURIComponent(staffId)}/reject`,
  },
  // NOT YET ON THE BACKEND: the dashboard runs on mocks (VITE_MOCK_DASHBOARD=true) until these exist.
  // Placeholder paths; align with the backend once they are built.
  dashboard: {
    summary: '/admin/dashboard/summary',
    loanApplications: '/admin/dashboard/loan-applications',
    disbursements: '/admin/dashboard/disbursements',
    kycQueue: '/admin/kyc/queue',
    branches: '/admin/branches',
  },
} as const;
