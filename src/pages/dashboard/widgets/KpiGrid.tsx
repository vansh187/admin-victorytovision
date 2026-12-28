import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  FileClock,
  HandCoins,
  IndianRupee,
  Receipt,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useCustomerStats } from '@/hooks/useCustomers';
import { useDashboardSummary } from '@/hooks/useDashboard';
import { cn } from '@/lib/cn';
import { formatINRCompact, formatNumber, formatPct } from '@/lib/format';
import type { DashboardFilters, KpiKey, KpiMetric } from '@/types/dashboard';
import styles from '../Dashboard.module.css';

const KPI_STYLE: Record<KpiKey, { icon: LucideIcon; tone: string }> = {
  totalCustomers: { icon: Users, tone: 'blue' },
  pendingKyc: { icon: FileClock, tone: 'orange' },
  approvedLoans: { icon: BadgeCheck, tone: 'green' },
  disbursedPrincipal: { icon: Banknote, tone: 'green' },
  outstandingBalance: { icon: Wallet, tone: 'blue' },
  collections: { icon: HandCoins, tone: 'green' },
  actualRevenue: { icon: IndianRupee, tone: 'indigo' },
  reportFees: { icon: Receipt, tone: 'purple' },
};

type LiveState = { loading?: boolean; error?: boolean; onRetry?: () => void };

function KpiCard({ kpi, live }: { kpi: KpiMetric; live?: LiveState }) {
  const conf = KPI_STYLE[kpi.key] ?? { icon: IndianRupee, tone: 'blue' };
  const Icon = conf.icon;
  const hasChange = kpi.changePct !== undefined;
  const up = (kpi.changePct ?? 0) >= 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  const value = kpi.format === 'currency' ? formatINRCompact(kpi.value) : formatNumber(kpi.value);

  if (live?.loading || live?.error) {
    return (
      <article className={styles.kpi} aria-busy={live.loading}>
        <span className={cn(styles.kpiIcon, styles[`tone_${conf.tone}`])}>
          <Icon size={22} />
        </span>
        <div className={styles.kpiBody}>
          <h3 className={styles.kpiLabel}>{kpi.label}</h3>
          {live.loading ? (
            <span className="skeleton" style={{ display: 'block', height: 22, width: '55%', margin: '4px 0' }} aria-label="Loading" />
          ) : (
            <>
              <p className={cn(styles.kpiValue, 'tabular')}>—</p>
              <p className={styles.kpiFootnote}>
                Couldn't load.{' '}
                <button type="button" className={styles.kpiRetry} onClick={live.onRetry}>
                  Retry
                </button>
              </p>
            </>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className={styles.kpi}>
      <span className={cn(styles.kpiIcon, styles[`tone_${conf.tone}`])}>
        <Icon size={22} />
      </span>
      <div className={styles.kpiBody}>
        <h3 className={styles.kpiLabel}>{kpi.label}</h3>
        <p className={cn(styles.kpiValue, 'tabular')}>{value}</p>
        {hasChange && (
          <p className={cn(styles.kpiChange, up ? styles.up : styles.down)}>
            <Arrow size={14} aria-hidden="true" />
            <span className="tabular">{formatPct(kpi.changePct ?? 0)}</span>
          </p>
        )}
        {kpi.caption && <p className={styles.kpiFootnote}>{kpi.caption}</p>}
      </div>
    </article>
  );
}

function KpiSkeleton() {
  return (
    <div className={styles.kpi} aria-hidden="true">
      <span className="skeleton" style={{ width: 48, height: 48, borderRadius: 12 }} />
      <div className={styles.kpiBody} style={{ gap: 8, display: 'grid' }}>
        <span className="skeleton" style={{ height: 13, width: '70%' }} />
        <span className="skeleton" style={{ height: 22, width: '55%' }} />
        <span className="skeleton" style={{ height: 12, width: '40%' }} />
      </div>
    </div>
  );
}

export function KpiGrid({ filters }: { filters: DashboardFilters }) {
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } = useDashboardSummary(filters);
  // Customer counts are live (GET /admin/customers/stats); they are all-time totals, so the date range doesn't apply.
  const stats = useCustomerStats(filters.branchId);
  const s = stats.data;
  const statsLive: LiveState = { loading: stats.isPending, error: stats.isError && !s, onRetry: () => stats.refetch() };

  const withLive = (kpi: KpiMetric): KpiMetric => {
    if (!s) return kpi;
    if (kpi.key === 'totalCustomers')
      return { ...kpi, value: s.totalCustomers, changePct: undefined, caption: `${formatNumber(s.newThisMonth)} new this month` };
    if (kpi.key === 'pendingKyc')
      return { ...kpi, value: s.kycPending, changePct: undefined, caption: `${formatNumber(s.kycVerified)} verified (${Math.round(s.kycVerifiedPercent)}%)` };
    return kpi;
  };
  const isLive = (k: KpiKey) => k === 'totalCustomers' || k === 'pendingKyc';

  if (isPending) {
    return (
      <div className={styles.kpiGrid} aria-busy="true" aria-label="Loading metrics">
        {Array.from({ length: 8 }, (_, i) => (
          <KpiSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div className={styles.kpiError}>
        <ErrorState compact title="Couldn't load key metrics" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      </div>
    );
  }

  return (
    <div className={cn(styles.kpiGrid, isPlaceholderData && styles.stale)} aria-busy={isFetching}>
      {data.kpis.map((kpi) => (
        <KpiCard key={kpi.key} kpi={withLive(kpi)} live={isLive(kpi.key) ? statsLive : undefined} />
      ))}
    </div>
  );
}
