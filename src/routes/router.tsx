import { createBrowserRouter } from 'react-router';
import type { ReactElement } from 'react';
import { NotFoundView, RouteErrorPage } from '@/components/feedback/RouteErrorPage';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { NAV_ITEMS } from './nav';
import { PublicOnly, RequireAuth } from './guards';
import {
  ComingSoonPage,
  CustomerProfilePage,
  CustomersPage,
  DashboardPage,
  KycApplicationPage,
  KycQueuePage,
  LoanApplicationsPage,
  LoginPage,
  SignupPage,
} from './pages';

/** Modules with a real screen. Everything else in the nav gets the 'in progress' placeholder. */
const BUILT: Record<string, ReactElement> = {
  '/customers': <CustomersPage />,
  '/kyc': <KycQueuePage />,
  '/loans': <LoanApplicationsPage />,
};

const moduleRoutes = NAV_ITEMS.filter((n) => n.path !== '/').flatMap((n) => [
  { path: n.path.slice(1), element: BUILT[n.path] ?? <ComingSoonPage /> },
  // Detail screens not built yet fall back to the placeholder.
  { path: `${n.path.slice(1)}/*`, element: <ComingSoonPage /> },
]);

/** Built detail screens. `:id` ranks above the `/*` placeholder routes. */
const detailRoutes = [
  { path: 'customers/:id', element: <CustomerProfilePage /> },
  { path: 'kyc/:id', element: <KycApplicationPage /> },
];

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <PublicOnly />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'signup', element: <SignupPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [{ index: true, element: <DashboardPage /> }, ...detailRoutes, ...moduleRoutes, { path: '*', element: <NotFoundView /> }],
          },
        ],
      },
    ],
  },
]);
