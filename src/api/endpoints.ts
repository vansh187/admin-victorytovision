/** Single place to update paths when the backend contract changes. */
export const endpoints = {
  auth: {
    login: '/auth/login',
    signup: '/auth/signup',
    me: '/auth/me',
    logout: '/auth/logout',
  },
  dashboard: {
    summary: '/dashboard/summary',
    loanApplications: '/dashboard/loan-applications',
    disbursements: '/dashboard/disbursements',
    kycQueue: '/kyc/queue',
  },
  branches: '/branches',
} as const;
