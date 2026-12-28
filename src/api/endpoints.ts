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
  // "Admin portal: Customers page API": all live on the backend (Dec 2026).
  customers: {
    list: '/admin/customers',
    stats: '/admin/customers/stats',
    detail: (id: string) => `/admin/customers/${encodeURIComponent(id)}`,
    /** {customer} is the customer ID (VTV1000003) or the UUID. Needs KYC_REVIEWER, TEAM_LEADER or ADMIN. */
    documents: (customer: string) => `/admin/customers/${encodeURIComponent(customer)}/documents`,
    document: (customer: string, documentId: string) =>
      `/admin/customers/${encodeURIComponent(customer)}/documents/${encodeURIComponent(documentId)}`,
  },
  branches: '/admin/branches',
  kyc: {
    /** Needs a KYC role. `status` may repeat: SUBMITTED, KYC_IN_REVIEW, KYC_REWORK. */
    queue: '/admin/kyc/queue',
    application: (id: string) => `/admin/kyc/applications/${encodeURIComponent(id)}`,
    status: (id: string) => `/admin/kyc/applications/${encodeURIComponent(id)}/status`,
    document: (id: string, documentId: string) => `/admin/kyc/applications/${encodeURIComponent(id)}/documents/${encodeURIComponent(documentId)}`,
  },
  // NOT YET ON THE BACKEND: the dashboard runs on mocks (VITE_MOCK_DASHBOARD=true) until these exist.
  // Placeholder paths; align with the backend once they are built.
  dashboard: {
    summary: '/admin/dashboard/summary',
    loanApplications: '/admin/dashboard/loan-applications',
    disbursements: '/admin/dashboard/disbursements',
    branches: '/admin/branches',
  },
} as const;
