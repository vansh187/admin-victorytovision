import { Home, RefreshCw, SearchX, TriangleAlert } from 'lucide-react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { useEffect } from 'react';
import { reportError } from '@/lib/reportError';
import styles from './RouteErrorPage.module.css';

function isChunkLoadError(error: unknown) {
  const msg = error instanceof Error ? error.message : String(error);
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(msg);
}

/** Router-level error element: 404s, loader errors and anything a page boundary did not catch. */
export function RouteErrorPage() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;
  const chunkError = isChunkLoadError(error);

  useEffect(() => {
    if (!is404) reportError(error, { boundary: 'route' });
  }, [error, is404]);

  if (is404) return <NotFoundView />;

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <span className={styles.iconDanger}>
          <TriangleAlert size={26} />
        </span>
        <h1>{chunkError ? 'A new version is available' : 'Something went wrong'}</h1>
        <p>
          {chunkError
            ? 'The app was updated since this page was opened. Reload to get the latest version.'
            : 'An unexpected error occurred. Try reloading the page. If the problem continues, contact support.'}
        </p>
        {import.meta.env.DEV && !chunkError && (
          <pre className={styles.detail}>{error instanceof Error ? error.stack ?? error.message : JSON.stringify(error, null, 2)}</pre>
        )}
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            <RefreshCw size={16} /> Reload
          </button>
          <a className="btn btn-secondary" href="/">
            <Home size={16} /> Go to dashboard
          </a>
        </div>
      </div>
    </div>
  );
}

export function NotFoundView() {
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <span className={styles.icon}>
          <SearchX size={26} />
        </span>
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or has been moved.</p>
        <div className={styles.actions}>
          <Link className="btn btn-primary" to="/">
            <Home size={16} /> Go to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
