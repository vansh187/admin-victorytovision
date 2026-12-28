import { ClipboardCheck, Lock, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useEffect, type KeyboardEvent, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionBoundary } from '@/components/feedback/SectionBoundary';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { KYC_PAGE_SIZES, KYC_TABS, kycMaxPage, useKycQueue, useKycQueueFilters } from '@/hooks/useKyc';
import { useTopbarTitle } from '@/layouts/TopbarTitleContext';
import { cn } from '@/lib/cn';
import { formatDate, formatINR, formatNumber } from '@/lib/format';
import cs from '@/pages/customers/Customers.module.css';
import { displayMobile, pretty } from '@/pages/customers/labels';
import { preloadRoute } from '@/routes/pages';
import type { KycQueueItem } from '@/types/kyc';
import styles from './Kyc.module.css';
import { timeAgo } from './kycLabels';

const COLUMNS: Array<{ label: string; width: string; align?: 'right' }> = [
  { label: 'Application', width: '17%' },
  { label: 'Applicant', width: '24%' },
  { label: 'Amount', width: '13%', align: 'right' },
  { label: 'Documents', width: '11%' },
  { label: 'Status', width: '12%' },
  { label: 'Reviewer', width: '11%' },
  { label: 'Waiting', width: '12%' },
];

function Row({ a }: { a: KycQueueItem }) {
  const navigate = useNavigate();
  const href = `/kyc/${encodeURIComponent(a.applicationId)}`;
  const state = { queueSearch: window.location.search };
  const onClick = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    navigate(href, { state });
  };
  const docs = Math.min(a.documentsUploaded, 4);
  return (
    <tr className={cs.clickRow} onClick={onClick}>
      <td data-label="Application" className={cs.customerCell}>
        <div className={cs.stack}>
          <Link to={href} state={state} className={cn(cs.name, cs.ellipsis, 'tabular')} title={a.applicationNumber}>
            {a.applicationNumber}
          </Link>
          <span className={cn(cs.sub, cs.ellipsis)}>
            {[a.purpose && pretty(a.purpose), a.tenureMonths && `${a.tenureMonths} months`].filter(Boolean).join(' · ') || 'No purpose given'}
          </span>
        </div>
      </td>
      <td data-label="Applicant">
        <div className={cs.stack}>
          <span className={cs.nameRow}>
            <span className={cn(cs.ellipsis, cs.name)} title={a.applicant.name}>
              {a.applicant.name}
            </span>
            {a.applicant.aadhaarVerified && (
              <span className={cs.verified} title="Aadhaar verified">
                <ShieldCheck size={14} aria-label="Aadhaar verified" />
              </span>
            )}
          </span>
          <span className={cn(cs.sub, cs.ellipsis, 'tabular')}>
            {a.applicant.customerId} · {displayMobile(a.applicant.mobile)}
          </span>
        </div>
      </td>
      <td data-label="Amount" className={cn(cs.num, 'tabular')}>
        <strong>{formatINR(a.requestedAmount)}</strong>
      </td>
      <td data-label="Documents">
        <div className={styles.docs} title={`${docs} of 4 required documents uploaded`}>
          <span className={cn('tabular', docs < 4 && cs.muted)}>{docs} of 4</span>
          <span className={styles.docBar} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < docs ? styles.on : undefined} />
            ))}
          </span>
        </div>
      </td>
      <td data-label="Status">
        <StatusBadge status={a.status} />
      </td>
      <td data-label="Reviewer">
        <span className={cn(cs.ellipsis, cs.block)} title={a.reviewerName ?? undefined}>
          {a.reviewerName ?? <span className={cs.muted}>Unassigned</span>}
        </span>
      </td>
      <td data-label="Waiting">
        <div className={styles.waiting} title={a.submittedAt ? `Submitted ${formatDate(a.submittedAt)}` : undefined}>
          <span>{a.submittedAt ? timeAgo(a.submittedAt) : <span className={cs.muted}>Not submitted</span>}</span>
          <span className={cs.sub}>Updated {timeAgo(a.statusChangedAt)}{timeAgo(a.statusChangedAt) === 'just now' ? '' : ' ago'}</span>
        </div>
      </td>
    </tr>
  );
}

function QueueTable() {
  const { filters, setFilters } = useKycQueueFilters();
  const q = useKycQueue(filters);
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData, dataUpdatedAt } = q;
  const noAccess = error instanceof ApiError && error.status === 403 && !error.isAccountBlocked;
  const lastPage = kycMaxPage(filters.pageSize);

  // A page past the end (the queue shrank, or a stale link): go to the last page.
  const jumpTo =
    data && data.total > 0 && data.items.length === 0 && filters.page > 1 && !isPlaceholderData
      ? Math.min(Math.ceil(data.total / filters.pageSize), lastPage)
      : null;
  useEffect(() => {
    if (jumpTo && jumpTo !== filters.page) setFilters({ page: jumpTo });
  }, [jumpTo, filters.page, setFilters]);

  if (noAccess) {
    return (
      <Card>
        <div className={styles.noAccess} role="alert">
          <span className={cs.emptyIcon}>
            <Lock size={22} />
          </span>
          <strong>No access to the KYC queue</strong>
          <span>{error instanceof ApiError && error.fromServer ? error.message : 'The KYC queue is available to KYC reviewers, team leaders and admins.'}</span>
        </div>
      </Card>
    );
  }

  const counts = data?.counts ?? {};
  const all = Object.values(counts).reduce<number>((s, n) => s + (n ?? 0), 0);
  const countFor = (v: string) => (v === 'all' ? all : (counts as Record<string, number>)[v]);

  const onTabKey = (e: KeyboardEvent) => {
    const i = KYC_TABS.findIndex((t) => t.value === filters.status);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = KYC_TABS[(i + step + KYC_TABS.length) % KYC_TABS.length]!;
    setFilters({ status: next.value });
    document.getElementById(`kyc-tab-${next.value}`)?.focus();
  };

  return (
    <Card bodyClassName={cs.listBody}>
      <div className={styles.queueHead}>
        <div className={styles.tabs} role="tablist" aria-label="Queue status" onKeyDown={onTabKey}>
          {KYC_TABS.map((t) => (
            <button
              key={t.value}
              id={`kyc-tab-${t.value}`}
              type="button"
              role="tab"
              aria-selected={filters.status === t.value}
              tabIndex={filters.status === t.value ? 0 : -1}
              className={styles.tab}
              onClick={() => setFilters({ status: t.value })}
            >
              {t.label}
              {data && countFor(t.value) !== undefined && <span className={cn(styles.count, 'tabular')}>{formatNumber(countFor(t.value) ?? 0)}</span>}
            </button>
          ))}
        </div>
        <div className={styles.refresh}>
          {dataUpdatedAt > 0 && <span>Updated {new Date(dataUpdatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => refetch()} disabled={isFetching} aria-label="Refresh the queue">
            <RefreshCw size={14} className={isFetching ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      {isError && !data ? (
        <ErrorState title="Couldn't load the KYC queue" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      ) : (
        <>
          {isError && data && (
            <div className={cs.staleBanner} role="alert">
              <TriangleAlert size={16} />
              <span>Couldn't refresh the queue ({getErrorMessage(error)}). Showing the last loaded list.</span>
            </div>
          )}
          <div className={cn(cs.tableWrap, isPlaceholderData && cs.stale)} aria-busy={isFetching}>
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
                {isPending ? (
                  Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      {COLUMNS.map((c, j) => (
                        <td key={c.label} data-label={c.label} className={j === 0 ? cs.customerCell : undefined}>
                          <span className="skeleton" style={{ height: 13, width: '70%', maxWidth: 140 }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : !data || data.items.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNS.length} className={cs.emptyCell}>
                      <div className={cs.empty}>
                        <span className={cs.emptyIcon}>
                          <ClipboardCheck size={24} />
                        </span>
                        <strong>{filters.status === 'all' ? 'The KYC queue is empty' : `No applications in “${KYC_TABS.find((t) => t.value === filters.status)?.label}”`}</strong>
                        <span>Applications appear here when customers submit them for KYC.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  data.items.map((a) => <Row key={a.applicationId} a={a} />)
                )}
              </tbody>
            </table>
          </div>
          {data && data.total > 0 && (
            <div className={cs.pagination}>
              <Pagination
                page={filters.page}
                pageSize={filters.pageSize}
                total={data.total}
                maxPage={lastPage}
                pageSizes={KYC_PAGE_SIZES}
                onPageChange={(page) => {
                  setFilters({ page });
                  document.getElementById('main')?.scrollIntoView({ block: 'start' });
                }}
                onPageSizeChange={(pageSize) => setFilters({ pageSize })}
              />
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export default function KycQueuePage() {
  useTopbarTitle('KYC Work Queue');
  // Load the review screen's code ahead of time so opening an application is instant.
  useEffect(() => preloadRoute('/kyc/:id'), []);
  return (
    <div className={styles.page}>
      <SectionBoundary title="KYC queue">
        <QueueTable />
      </SectionBoundary>
    </div>
  );
}
