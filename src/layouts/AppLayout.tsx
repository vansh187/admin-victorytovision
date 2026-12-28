import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageSkeleton } from '@/components/feedback/PageSkeleton';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { TopbarTitleProvider } from './TopbarTitleContext';
import styles from './AppLayout.module.css';

export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <TopbarTitleProvider>
    <div className={styles.shell}>
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className={styles.main}>
        <Topbar onMenu={() => setNavOpen(true)} />
        <main className={styles.content} id="main">
          {/* Page-level boundary: a crashing page keeps the sidebar/topbar usable, and resets on navigation. */}
          <ErrorBoundary
            name="page"
            resetKeys={[pathname]}
            fallback={({ reset }) => (
              <ErrorState
                title="This page failed to load"
                message="An unexpected error occurred. You can retry, or use the menu to go elsewhere."
                onRetry={reset}
              />
            )}
          >
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
    </TopbarTitleProvider>
  );
}
