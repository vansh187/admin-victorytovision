import { ArrowRight, Info, RefreshCw, SearchX, ShieldCheck, TriangleAlert } from 'lucide-react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionBoundary } from '@/components/feedback/SectionBoundary';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { auditedRetry, customerKeys, filtersToReset, retryDelay, useCustomerFilters } from '@/hooks/useCustomers';
import { customersService, MAX_OFFSET } from '@/services/customers.service';
import { useTopbarTitle } from '@/layouts/TopbarTitleContext';
import { cn } from '@/lib/cn';
import { formatDate, formatINR, formatNumber } from '@/lib/format';
import { CustomerToolbar } from '@/pages/customers/CustomerToolbar';
import cs from '@/pages/customers/Customers.module.css';
import { applicationLabel, displayMobile, pretty } from '@/pages/customers/labels';
import { preloadRoute } from '@/routes/pages';
import type { Customer, CustomerListParams } from '@/types/customer';
import styles from './Loans.module.css';

/** Application statuses that are still in the KYC queue: those rows link to the KYC review. */
const IN_KYC = new Set(['SUBMITTED', 'KYC_PENDING', 'KYC_IN_REVIEW', 'KYC_REWORK']);

const COLUMNS: Array<{ label: string; width: string; align?: 'right' }> = [
  { label: 'Application', width: '19%' },
  { label: 'Customer', width: '24%' },
  { label: 'Amount', width: '13%', align: 'right' },
  { label: 'Tenure · Purpose', width: '15%' },
  { label: 'Status', width: '17%' },
  { label: 'Submitted', width: '12%' },
];

function Row({ c, searched }: { c: Customer; searched: string | null }) {
  const navigate = useNavigate();
  const app = c.latestApplication;
  const profile = `/customers/${encodeURIComponent(c.id)}?tab=applications`;
  const state = { backTo: `/loans${window.location.search}`, backLabel: 'Loan Applications' };
  const onClick = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    navigate(profile, { state });
  };
  // The search matched an application number that is not this customer's latest one.
  const older = searched && app && app.applicationNumber !== searched;
  const status = app ? applicationLabel(app.status) : null;

  return (
    <tr className={cs.clickRow} onClick={onClick}>
      <td data-label="Application" className={cs.customerCell}>
        {app ? (
          <div className={cs.stack}>
            <Link to={profile} state={state} className={cn(cs.name, cs.ellipsis, 'tabular')} title={app.applicationNumber}>
              {app.applicationNumber}
            </Link>
            <span className={cn(cs.sub, cs.ellipsis)}>{older ? `Latest application · ${searched} is older` : 'Latest application'}</span>
          </div>
        ) : (
          <span className={cs.muted}>No loan application</span>
        )}
      </td>
      <td data-label="Customer">
        <div className={cs.stack}>
          <span className={cs.nameRow}>
            <span className={cn(cs.ellipsis, cs.name)} title={c.name}>
              {c.name}
            </span>
            {c.aadhaarVerified && (
              <span className={cs.verified} title="Aadhaar verified">
                <ShieldCheck size={14} aria-label="Aadhaar verified" />
              </span>
            )}
          </span>
          <span className={cn(cs.sub, cs.ellipsis, 'tabular')}>
            {c.customerId} · {displayMobile(c.mobile)}
          </span>
        </div>
      </td>
      <td data-label="Amount" className={cn(cs.num, 'tabular')}>
        {app ? <strong>{formatINR(app.requestedAmount)}</strong> : <span className={cs.muted}>None</span>}
      </td>
      <td data-label="Tenure · Purpose">
        {app ? (
          <span className={cn(cs.ellipsis, cs.block)}>
            {[app.tenureMonths ? `${app.tenureMonths} months` : null, app.purpose ? pretty(app.purpose) : null].filter(Boolean).join(' · ') || <span className={cs.muted}>Not set</span>}
          </span>
        ) : (
          <span className={cs.muted}>None</span>
        )}
      </td>
      <td data-label="Status">
        {app && status ? (
          <div className={cs.stack}>
            <Badge tone={status.tone}>{status.label}</Badge>
            {IN_KYC.has(app.status) && (
              <Link to={`/kyc/${encodeURIComponent(app.applicationId)}`} className={styles.kycLink}>
                Open KYC review <ArrowRight size={12} />
              </Link>
            )}
          </div>
        ) : (
          <span className={cs.muted}>None</span>
        )}
      </td>
      <td data-label="Submitted" className="tabular">
        {app?.submittedAt ? formatDate(app.submittedAt) : <span className={cs.muted}>Not submitted</span>}
      </td>
    </tr>
  );
}

/** Customers are read 100 at a time (the API maximum); only those with a loan application are shown. */
const BATCH = 100;
/** Keep reading until the first screen has this many applications (or the customers run out). */
const FIRST_SCREEN = 20;
/** Never read more than this many batches on its own: each read is recorded in the access log. */
const AUTO_BATCHES = 5;

function useLoanApplications(filters: CustomerListParams) {
  const key = { q: filters.q.trim(), branchId: filters.branchId, sort: filters.sort };
  return useInfiniteQuery({
    queryKey: [...customerKeys.all, 'loan-applications', key] as const,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      customersService.list({ ...filters, q: key.q, kycStatus: 'all', accountStatus: 'all', pageSize: BATCH, page: pageParam / BATCH + 1 }, signal),
    getNextPageParam: (last) => {
      const next = last.offset + last.limit;
      return next < last.total && next <= MAX_OFFSET ? next : undefined;
    },
    // A 1-character search is rejected by the API: the toolbar shows a hint instead.
    enabled: key.q.length !== 1,
    placeholderData: keepPreviousData,
    retry: auditedRetry,
    retryDelay,
  });
}

function Results() {
  const { filters, setFilters, reset, isFiltered } = useCustomerFilters();
  const list = useLoanApplications(filters);
  const { data, isError, error, refetch, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, isPlaceholderData, fetchStatus } = list;
  const searchError = error instanceof ApiError && error.code === 'INVALID_SEARCH' ? error.message : undefined;

  useEffect(() => {
    const fix = filtersToReset(error);
    if (fix) setFilters(fix);
  }, [error, setFilters]);

  const pages = data?.pages ?? [];
  const rows = pages.flatMap((p) => p.items).filter((c) => c.latestApplication);
  const first = pages[0];
  const read = pages.reduce((n, p) => n + p.items.length, 0);

  // Fill the first screen: read further batches while too few customers in them have applications.
  useEffect(() => {
    if (!isPlaceholderData && !isFetching && !isError && hasNextPage && rows.length < FIRST_SCREEN && pages.length < AUTO_BATCHES) void fetchNextPage();
  }, [isPlaceholderData, isFetching, isError, hasNextPage, rows.length, pages.length, fetchNextPage]);

  const searchedNumber = first?.searchType === 'APPLICATION_NUMBER' ? filters.q.replace(/[\s-]/g, '').toUpperCase() : null;
  const loading = !data && fetchStatus === 'fetching';
  const autoFilling = isFetchingNextPage && rows.length < FIRST_SCREEN;

  return (
    <Card bodyClassName={cs.listBody}>
      <CustomerToolbar
        variant="loans"
        filters={filters}
        onChange={setFilters}
        onReset={reset}
        isFiltered={isFiltered}
        searchError={searchError}
        searchType={first?.searchType}
      />

      {isError && !data && !searchError ? (
        <ErrorState title="Couldn't load loan applications" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      ) : (
        <>
          {isError && data && !searchError && (
            <div className={cs.staleBanner} role="alert">
              <TriangleAlert size={16} />
              <span>Couldn't load more ({getErrorMessage(error)}). Showing what was loaded.</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => (hasNextPage ? fetchNextPage() : refetch())} disabled={isFetching}>
                <RefreshCw size={14} className={isFetching ? 'spin' : undefined} /> Retry
              </button>
            </div>
          )}
          <div className={cn(cs.tableWrap, (isPlaceholderData || (searchError && data)) && cs.stale)} aria-busy={isFetching}>
            <table className={cs.table}>
              <colgroup>
                {COLUMNS.map((c) => (
                  <col key={c.label} style={{ width: c.width }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  {COLUMNS.map((c) => (
                    <th key={c.label} scope="col" className={c.align === 'right' ? cs.num : undefined}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading || (rows.length === 0 && autoFilling) ? (
                  Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      {COLUMNS.map((c, j) => (
                        <td key={c.label} data-label={c.label} className={j === 0 ? cs.customerCell : undefined}>
                          <span className="skeleton" style={{ height: 13, width: '70%', maxWidth: 140 }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNS.length} className={cs.emptyCell}>
                      <div className={cs.empty}>
                        <span className={cs.emptyIcon}>
                          <SearchX size={24} />
                        </span>
                        <strong>{searchError ? 'Check your search' : filters.q ? 'No loan applications found' : 'No loan applications yet'}</strong>
                        <span>
                          {searchError
                            ? 'Fix the search above.'
                            : hasNextPage
                              ? 'None in the customers checked so far.'
                              : filters.q
                                ? 'Check the number or try the customer ID, mobile or name.'
                                : 'Applications appear here when customers apply in the app.'}
                        </span>
                        {hasNextPage && !searchError && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fetchNextPage()} disabled={isFetching}>
                            Keep looking
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  rows.map((c) => <Row key={c.id} c={c} searched={searchedNumber} />)
                )}
              </tbody>
            </table>
          </div>
          {rows.length > 0 && first && (
            <div className={cn(cs.pagination, styles.footer)}>
              <p className={cs.capNote}>
                <Info size={14} aria-hidden="true" />
                <span>
                  <strong className="tabular">{formatNumber(rows.length)}</strong> loan application{rows.length === 1 ? '' : 's'} (each customer's latest)
                  {hasNextPage ? `, from the first ${formatNumber(read)} of ${formatNumber(first.total)} customers` : ''}. Open a row to see all of a
                  customer's applications.
                </span>
              </p>
              {hasNextPage && (
                <button type="button" className="btn btn-secondary" onClick={() => fetchNextPage()} disabled={isFetching}>
                  {isFetchingNextPage ? <RefreshCw size={15} className="spin" /> : null}
                  {isFetchingNextPage ? 'Loading…' : 'Load more applications'}
                </button>
              )}
              {!hasNextPage && first.total > MAX_OFFSET + BATCH && (
                <p className={cs.capNote}>Only the first {formatNumber(MAX_OFFSET + BATCH)} customers can be browsed. Narrow the search to see the rest.</p>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export default function LoanApplicationsPage() {
  useTopbarTitle('Loan Applications');
  useEffect(() => {
    preloadRoute('/customers/:id');
    preloadRoute('/kyc/:id');
  }, []);
  return (
    <div className={styles.page}>
      <SectionBoundary title="Loan applications">
        <Results />
      </SectionBoundary>
    </div>
  );
}
