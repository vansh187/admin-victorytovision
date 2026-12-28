import { ArrowLeft, Ban, RefreshCw, TriangleAlert, UserX } from 'lucide-react';
import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionBoundary } from '@/components/feedback/SectionBoundary';
import { Card } from '@/components/ui/Card';
import { env } from '@/config/env';
import { useAuth } from '@/context/AuthContext';
import { canViewDocuments, isApiCode, isCustomerUuid, useCustomerDetail, useListedCustomer } from '@/hooks/useCustomerProfile';
import { useTopbarTitle } from '@/layouts/TopbarTitleContext';
import { cn } from '@/lib/cn';
import { formatINRCompact } from '@/lib/format';
import type { CustomerDetail } from '@/types/customer';
import { accountLabel } from '../labels';
import { DocumentsTab } from './DocumentsTab';
import { OverviewTab } from './OverviewTab';
import { headerFromDetail, headerFromListed, ProfileHeader, ProfileHeaderSkeleton } from './ProfileHeader';
import { ApplicationsTab, LoansTab } from './RecordsTabs';
import styles from './Profile.module.css';

type TabId = 'overview' | 'applications' | 'loans' | 'documents';

function NotFound({ backTo }: { backTo: string }) {
  return (
    <div className={styles.notFound} role="alert">
      <span className={styles.emptyIcon}>
        <UserX size={24} />
      </span>
      <h2>Customer not found</h2>
      <p>This customer does not exist, or the link is wrong.</p>
      <Link to={backTo} className="btn btn-secondary">
        <ArrowLeft size={16} /> Back to customers
      </Link>
    </div>
  );
}

function Summary({ c }: { c: CustomerDetail }) {
  const open = c.loanAccounts.filter((l) => !l.closedAt && l.status !== 'CLOSED');
  const outstanding = open.reduce((s, l) => s + l.outstanding, 0);
  const available = open.reduce((s, l) => s + l.availableLimit, 0);
  const inProgress = c.applications.filter((a) => !['CLOSED', 'REJECTED', 'CANCELLED', 'WITHDRAWN', 'EXPIRED', 'ACCOUNT_CREATED'].includes(a.status)).length;
  const items = [
    { label: 'Active loans', value: String(open.length) },
    { label: 'Outstanding', value: formatINRCompact(outstanding) },
    { label: 'Available limit', value: formatINRCompact(available) },
    { label: 'Applications in progress', value: String(inProgress) },
  ];
  return (
    <div className={styles.summary}>
      {items.map((i) => (
        <div key={i.label} className={styles.summaryItem}>
          <span>{i.label}</span>
          <strong className="tabular">{i.value}</strong>
        </div>
      ))}
    </div>
  );
}

function TabsSkeleton() {
  return (
    <Card aria-hidden="true">
      <div style={{ display: 'grid', gap: 12 }}>
        {[70, 90, 60, 80].map((w, i) => (
          <span key={i} className="skeleton" style={{ height: 14, width: `${w}%` }} />
        ))}
      </div>
    </Card>
  );
}

export default function CustomerProfilePage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const listed = useListedCustomer(id);
  const query = useCustomerDetail(id);
  const { data, error, isPending, isFetching, refetch } = query;
  const [docsForbidden, setDocsForbidden] = useState(false);
  useTopbarTitle('Customer profile', env.mocks.customers ? 'Sample data' : undefined);

  // Back to the exact list the user came from (filters, page), else the plain list.
  // Back to the exact list the user came from (Customers with its filters, or Loan Applications), else the plain list.
  const from = location.state as { listSearch?: string; backTo?: string; backLabel?: string } | null;
  const safeBack = from?.backTo && from.backTo.startsWith('/') && !from.backTo.startsWith('//') ? from.backTo : null;
  const backTo = safeBack ?? `/customers${from?.listSearch?.startsWith('?') ? from.listSearch : ''}`;
  const backLabel = safeBack ? (from?.backLabel ?? 'Back') : 'Customers';

  const showDocs = canViewDocuments(user) && !docsForbidden;
  const tabs = useMemo(
    () =>
      [
        { id: 'overview' as const, label: 'Overview' },
        { id: 'applications' as const, label: 'Applications', count: data?.applications.length },
        { id: 'loans' as const, label: 'Loan accounts', count: data?.loanAccounts.length },
        ...(showDocs ? [{ id: 'documents' as const, label: 'Documents', count: data?.documents.length }] : []),
      ] satisfies Array<{ id: TabId; label: string; count?: number }>,
    [data, showDocs],
  );
  const requested = params.get('tab') as TabId | null;
  const tab: TabId = tabs.some((t) => t.id === requested) ? requested! : 'overview';
  const setTab = useCallback(
    (next: TabId) => {
      const p = new URLSearchParams(window.location.search);
      if (next === 'overview') p.delete('tab');
      else p.set('tab', next);
      setParams(p, { replace: true, state: location.state });
    },
    [setParams, location.state],
  );
  const onForbidden = useCallback(() => setDocsForbidden(true), []);

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onTabKey = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === tab);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length]!;
    setTab(next.id);
    tabRefs.current[next.id]?.focus();
  };

  const back = (
    <Link to={backTo} className={styles.back}>
      <ArrowLeft size={15} /> {backLabel}
    </Link>
  );

  // Not a UUID (bad link: no request is sent), 404 CUSTOMER_NOT_FOUND, or 422 for the id.
  if (!isCustomerUuid(id) || isApiCode(error, 'CUSTOMER_NOT_FOUND', 'VALIDATION_FAILED') || (error instanceof ApiError && error.status === 404)) {
    return (
      <div className={styles.page}>
        {back}
        <NotFound backTo={backTo} />
      </div>
    );
  }

  const header = data ? headerFromDetail(data) : listed ? headerFromListed(listed) : null;
  const acc = data ? accountLabel(String(data.accountStatus)) : null;

  return (
    <div className={styles.page}>
      {back}
      {header ? <ProfileHeader data={header} /> : isPending ? <ProfileHeaderSkeleton /> : null}

      {data && data.statusReason && acc && acc.tone !== 'green' && (
        <div className={cn(styles.banner, acc.tone === 'red' && styles.bannerRed)} role="note">
          <Ban size={16} aria-hidden="true" />
          <span>
            <strong>{acc.label}.</strong> {data.statusReason}
          </span>
        </div>
      )}

      {!!error && data && (
        <div className={styles.banner} role="alert">
          <TriangleAlert size={16} aria-hidden="true" />
          <span style={{ flex: 1 }}>Couldn't refresh this profile ({getErrorMessage(error)}). Showing what was loaded before.</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? 'spin' : undefined} /> Retry
          </button>
        </div>
      )}

      {!!error && !data ? (
        <Card>
          <ErrorState title="Couldn't load this customer" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
        </Card>
      ) : !data ? (
        <TabsSkeleton />
      ) : (
        <>
          <Summary c={data} />
          <div className={styles.tabs} role="tablist" aria-label="Customer profile sections" onKeyDown={onTabKey}>
            {tabs.map((t) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[t.id] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className={styles.tab}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {t.count !== undefined && <span className={styles.count}>{t.count}</span>}
              </button>
            ))}
          </div>
          <div className={styles.panel} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0}>
            <SectionBoundary title={tabs.find((t) => t.id === tab)?.label ?? 'Section'} resetKeys={[tab, id]}>
              {tab === 'overview' && <OverviewTab customer={data} />}
              {tab === 'applications' && <ApplicationsTab applications={data.applications} />}
              {tab === 'loans' && <LoansTab accounts={data.loanAccounts} />}
              {tab === 'documents' && <DocumentsTab customer={data.customerId || data.id} onForbidden={onForbidden} />}
            </SectionBoundary>
          </div>
        </>
      )}
    </div>
  );
}
