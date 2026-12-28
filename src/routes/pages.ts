import { lazyWithPreload } from '@/lib/lazyWithPreload';

/** Route-level code splitting. Each page is its own chunk, preloadable on hover/idle. */
export const LoginPage = lazyWithPreload(() => import('@/pages/auth/LoginPage'));
export const SignupPage = lazyWithPreload(() => import('@/pages/auth/SignupPage'));
export const DashboardPage = lazyWithPreload(() => import('@/pages/dashboard/DashboardPage'));
export const ComingSoonPage = lazyWithPreload(() => import('@/pages/common/ComingSoonPage'));

const byPath: Record<string, { preload: () => Promise<unknown> }> = {
  '/': DashboardPage,
  '/login': LoginPage,
  '/signup': SignupPage,
};

export function preloadRoute(path: string) {
  void (byPath[path] ?? ComingSoonPage).preload().catch(() => undefined);
}
