import { lazyWithPreload } from '@/lib/lazyWithPreload';

/** Route-level code splitting. Each page is its own chunk, preloadable on hover/idle. */
export const LoginPage = lazyWithPreload(() => import('@/pages/auth/LoginPage'));
export const SignupPage = lazyWithPreload(() => import('@/pages/auth/SignupPage'));
export const DashboardPage = lazyWithPreload(() => import('@/pages/dashboard/DashboardPage'));
export const CustomersPage = lazyWithPreload(() => import('@/pages/customers/CustomersPage'));
export const CustomerProfilePage = lazyWithPreload(() => import('@/pages/customers/profile/CustomerProfilePage'));
export const KycQueuePage = lazyWithPreload(() => import('@/pages/kyc/KycQueuePage'));
export const KycApplicationPage = lazyWithPreload(() => import('@/pages/kyc/KycApplicationPage'));
export const LoanApplicationsPage = lazyWithPreload(() => import('@/pages/loans/LoanApplicationsPage'));
export const ComingSoonPage = lazyWithPreload(() => import('@/pages/common/ComingSoonPage'));

const byPath: Record<string, { preload: () => Promise<unknown> }> = {
  '/': DashboardPage,
  '/login': LoginPage,
  '/signup': SignupPage,
  '/customers': CustomersPage,
  '/customers/:id': CustomerProfilePage,
  '/kyc': KycQueuePage,
  '/kyc/:id': KycApplicationPage,
  '/loans': LoanApplicationsPage,
};

export function preloadRoute(path: string) {
  const page =
    byPath[path] ??
    (/^\/customers\/[^/]+$/.test(path) ? CustomerProfilePage : /^\/kyc\/[^/]+$/.test(path) ? KycApplicationPage : ComingSoonPage);
  void page.preload().catch(() => undefined);
}
