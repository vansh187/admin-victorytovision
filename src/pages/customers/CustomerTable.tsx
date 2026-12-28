import type { UseQueryResult } from '@tanstack/react-query';
import { Info, RefreshCw, SearchX, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useEffect, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Pagination } from '@/components/ui/Pagination';
import { maxPage, PAGE_SIZES } from '@/hooks/useCustomers';
import { cn } from '@/lib/cn';
import { formatDate, formatINRCompact, formatNumber, initials } from '@/lib/format';
import type { Customer, CustomerListParams, CustomerPage } from '@/types/customer';
import styles from './Customers.module.css';
import { accountLabel, applicationLabel, kycLabel, displayMobile } from './labels';

/** Account status dot colour, from the shared label tone. */
const ACCOUNT_CLASS: Record<string, string> = {
  green: styles.accActive!,
  amber: styles.accPending!,
  red: styles.accBlocked!,
  gray: styles.accInactive!,
};

/**
 * Six columns with fixed widths (table-layout: fixed) so the table always fits the screen:
 * long values truncate with an ellipsis instead of widening the table. Below 900px each row
 * becomes a card (see Customers.module.css).
 */
const COLUMNS: Array<{ label: string; width: string; align?: 'right' }> = [
  { label: 'Customer', width: '30%' },
  { label: 'Branch', width: '18%' },
  { label: 'Status', width: '17%' },
  { label: 'CIBIL', width: '10%' },
  { label: 'Loans', width: '13%', align: 'right' },
  { label: 'Joined', width: '12%' },
];
const AVATAR_COLORS = ['#1d4ed8', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#0369a1', '#4d7c0f', '#c2410c'];

/** The profile's back link returns to this exact filtered list. */
const listState = () => ({ listSearch: window.location.search });

function avatarColor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className={styles.mark}>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function Cibil({ score }: { score: number | null }) {
  if (score === null) return <span className={styles.muted} title="Credit report not pulled yet">Not pulled</span>;
  if (score < 0) return <span className={styles.muted} title="The bureau has no credit history for this customer">No history</span>;
  const band = score >= 750 ? styles.good : score >= 650 ? styles.fair : styles.poor;
  const label = score >= 750 ? 'Good' : score >= 650 ? 'Fair' : 'Poor';
  return (
    <span className={cn(styles.cibil, band)} title={`${label} credit score`}>
      <span className={styles.cibilDot} aria-hidden="true" />
      <span className="tabular">{score}</span>
    </span>
  );
}

function Loans({ c }: { c: Customer }) {
  if (c.activeLoans > 0) {
    return (
      <div className={styles.stack}>
        <strong className="tabular">{formatINRCompact(c.outstanding)}</strong>
        <span className={styles.sub}>
          {c.activeLoans} active loan{c.activeLoans > 1 ? 's' : ''}
        </span>
      </div>
    );
  }
  const app = c.latestApplication;
  if (app) {
    return (
      <div className={styles.stack} title={`${app.applicationNumber}${app.purpose ? ` · ${app.purpose}` : ''}`}>
        <span className="tabular">{formatINRCompact(app.requestedAmount)} applied</span>
        <span className={cn(styles.sub, styles.ellipsis)}>{applicationLabel(app.status).label}</span>
      </div>
    );
  }
  return <span className={styles.muted}>No loans</span>;
}

function Row({ c, query }: { c: Customer; query: string }) {
  const navigate = useNavigate();
  const kyc = kycLabel(String(c.kycStatus));
  const acc = accountLabel(String(c.accountStatus));
  // Profiles open by `id` (UUID), not the human-readable customer ID.
  const href = `/customers/${encodeURIComponent(c.id)}`;

  // Whole row is clickable; the name stays a real link for keyboard and screen-reader users.
  const onRowClick = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    if (window.getSelection()?.toString()) return; // user is selecting text, not navigating
    navigate(href, { state: listState() });
  };

  return (
    <tr className={styles.clickRow} onClick={onRowClick}>
      <td data-label="Customer" className={styles.customerCell}>
        <div className={styles.person}>
          <span className={styles.avatar} style={{ background: avatarColor(c.id) }} aria-hidden="true">
            {initials(c.name)}
          </span>
          <div className={styles.personText}>
            <span className={styles.nameRow}>
              <Link to={href} state={listState()} className={cn(styles.name, styles.ellipsis)} title={c.name}>
                <Highlight text={c.name} query={query} />
              </Link>
              {c.aadhaarVerified && (
                <span className={styles.verified} title="Aadhaar verified">
                  <ShieldCheck size={14} aria-label="Aadhaar verified" />
                </span>
              )}
            </span>
            <span className={cn(styles.sub, styles.ellipsis, 'tabular')} title={c.email ?? undefined}>
              {c.customerId} · {displayMobile(c.mobile)}
            </span>
          </div>
        </div>
      </td>
      <td data-label="Branch">
        {c.branch ? (
          <span className={cn(styles.ellipsis, styles.block)} title={`${c.branch.name} (${c.branch.code})`}>
            {c.branch.name}
          </span>
        ) : (
          <span className={styles.muted}>No branch</span>
        )}
      </td>
      <td data-label="Status">
        <div className={styles.stack}>
          <Badge tone={kyc.tone}>{kyc.label}</Badge>
          <span className={cn(styles.account, ACCOUNT_CLASS[acc.tone])}>{acc.label}</span>
        </div>
      </td>
      <td data-label="CIBIL">
        <Cibil score={c.cibilScore} />
      </td>
      <td data-label="Loans" className={styles.num}>
        <Loans c={c} />
      </td>
      <td data-label="Joined" className="tabular">
        {formatDate(c.registeredAt)}
      </td>
    </tr>
  );
}

interface Props {
  filters: CustomerListParams;
  onChange: (next: Partial<CustomerListParams>) => void;
  onReset: () => void;
  isFiltered: boolean;
  list: UseQueryResult<CustomerPage, unknown>;
}

export function CustomerTable({ filters, onChange, onReset, isFiltered, list }: Props) {
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData, fetchStatus } = list;
  // INVALID_SEARCH is explained under the search box, so the table shows no error of its own.
  const invalidSearch = error instanceof ApiError && error.code === 'INVALID_SEARCH';
  const lastPage = maxPage(filters.pageSize);

  // A page past the end (e.g. a stale shared link) comes back empty with the real total: jump to the last page.
  const jumpTo =
    data && data.total > 0 && data.items.length === 0 && filters.page > 1 && !isPlaceholderData
      ? Math.min(Math.ceil(data.total / filters.pageSize), lastPage)
      : null;
  useEffect(() => {
    if (jumpTo && jumpTo !== filters.page) onChange({ page: jumpTo });
  }, [jumpTo, filters.page, onChange]);

  if (isError && !data && !invalidSearch) {
    return <ErrorState title="Couldn't load customers" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />;
  }

  // The API pages up to offset 10,000; past that the user has to narrow the search.
  const capped = data ? data.total > lastPage * filters.pageSize : false;
  // A one-character search is never sent (the query is disabled), so don't show a skeleton forever.
  const showSkeleton = isPending && !invalidSearch && fetchStatus !== 'idle';

  return (
    <>
      {isError && data && !invalidSearch && (
        <div className={styles.staleBanner} role="alert">
          <TriangleAlert size={16} />
          <span>Couldn't refresh the list ({getErrorMessage(error)}). Showing the last loaded results.</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? 'spin' : undefined} /> Retry
          </button>
        </div>
      )}

      <div className={cn(styles.tableWrap, (isPlaceholderData || (invalidSearch && data)) && styles.stale)} aria-busy={isFetching}>
        <table className={styles.table}>
          <colgroup>
            {COLUMNS.map((c) => (
              <col key={c.label} style={{ width: c.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.label} scope="col" className={c.align === 'right' ? styles.num : undefined}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {showSkeleton ? (
              Array.from({ length: Math.min(filters.pageSize, 10) }, (_, i) => (
                <tr key={i} aria-hidden="true">
                  <td data-label="Customer" className={styles.customerCell}>
                    <div className={styles.person}>
                      <span className="skeleton" style={{ width: 36, height: 36, borderRadius: '50%' }} />
                      <div style={{ display: 'grid', gap: 6 }}>
                        <span className="skeleton" style={{ height: 13, width: 130, maxWidth: '100%' }} />
                        <span className="skeleton" style={{ height: 11, width: 80 }} />
                      </div>
                    </div>
                  </td>
                  {COLUMNS.slice(1).map((col) => (
                    <td key={col.label} data-label={col.label}>
                      <span className="skeleton" style={{ height: 13, width: '70%', maxWidth: 110 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : !data || data.items.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className={styles.emptyCell}>
                  <div className={styles.empty}>
                    <span className={styles.emptyIcon}>
                      <SearchX size={24} />
                    </span>
                    {invalidSearch ? (
                      <>
                        <strong>Check your search</strong>
                        <span>Fix the search above to see customers.</span>
                      </>
                    ) : !data ? (
                      <>
                        <strong>Keep typing</strong>
                        <span>Search needs at least 2 characters.</span>
                      </>
                    ) : (
                      <>
                        <strong>{isFiltered ? 'No customers match your filters' : 'No customers yet'}</strong>
                        <span>{isFiltered ? 'Try a different search term or remove some filters.' : 'Customers appear here once they register in the app.'}</span>
                      </>
                    )}
                    {isFiltered && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={onReset}>
                        Clear filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              data.items.map((c) => <Row key={c.id} c={c} query={filters.q} />)
            )}
          </tbody>
        </table>
      </div>

      {data && data.total > 0 && (
        <div className={styles.pagination}>
          {capped && (
            <p className={styles.capNote}>
              <Info size={14} aria-hidden="true" />
              Showing the first {formatNumber(lastPage * filters.pageSize)} of {formatNumber(data.total)}. Narrow the search or filters to see the rest.
            </p>
          )}
          <Pagination
            page={filters.page}
            pageSize={filters.pageSize}
            total={data.total}
            maxPage={lastPage}
            pageSizes={PAGE_SIZES}
            onPageChange={(page) => {
              onChange({ page });
              document.getElementById('main')?.scrollIntoView({ block: 'start' });
            }}
            onPageSizeChange={(pageSize) => onChange({ pageSize })}
          />
        </div>
      )}
    </>
  );
}
