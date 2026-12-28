import { createBrowserRouter } from 'react-router';
import { NotFoundView, RouteErrorPage } from '@/components/feedback/RouteErrorPage';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { NAV_ITEMS } from './nav';
import { PublicOnly, RequireAuth } from './guards';
import { ComingSoonPage, DashboardPage, LoginPage, SignupPage } from './pages';

const placeholderRoutes = NAV_ITEMS.filter((n) => n.path !== '/').flatMap((n) => [
  { path: n.path.slice(1), element: <ComingSoonPage /> },
  { path: `${n.path.slice(1)}/*`, element: <ComingSoonPage /> },
]);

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
            children: [{ index: true, element: <DashboardPage /> }, ...placeholderRoutes, { path: '*', element: <NotFoundView /> }],
          },
        ],
      },
    ],
  },
]);
