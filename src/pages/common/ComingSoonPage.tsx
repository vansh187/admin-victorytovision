import { Construction } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { NAV_ITEMS } from '@/routes/nav';
import styles from './ComingSoon.module.css';

/** Placeholder for modules whose screens are not built yet, so the navigation works end to end. */
export default function ComingSoonPage() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const item = NAV_ITEMS.filter((n) => n.path !== '/').find((n) => pathname.startsWith(n.path));
  const query = params.get('q');

  return (
    <div className={styles.page}>
      <header>
        <h1>{item?.label ?? 'Coming soon'}</h1>
        {item && <p>{item.description}</p>}
      </header>
      <div className={styles.card}>
        <span className={styles.icon}>
          <Construction size={26} />
        </span>
        <h2>This screen is in progress</h2>
        <p>
          {query ? (
            <>
              Search for “<strong>{query}</strong>” will show results here once the search API is connected.
            </>
          ) : (
            'This module will be available once its API is integrated.'
          )}
        </p>
        <Link to="/" className="btn btn-secondary">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
