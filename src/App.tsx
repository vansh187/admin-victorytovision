import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { AuthProvider } from '@/context/AuthContext';
import { queryClient } from '@/lib/queryClient';
import { router } from '@/routes/router';

export function App() {
  return (
    // Last line of defence: anything that escapes the router still gets a recovery screen.
    <ErrorBoundary name="root" fallback={() => <FatalError />}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

function FatalError() {
  // Plain markup with no router context needed.
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <div>
        <h1 style={{ fontSize: 20, marginBottom: 8 }}>Something went wrong</h1>
        <p style={{ color: '#64748b', marginBottom: 16 }}>Please reload the page. If this keeps happening, contact support.</p>
        <button className="btn btn-primary" onClick={() => window.location.assign('/')}>
          Reload
        </button>
      </div>
    </div>
  );
}

