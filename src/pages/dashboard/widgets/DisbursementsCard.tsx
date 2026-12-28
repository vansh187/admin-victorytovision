import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useMemo } from 'react';
import { getErrorMessage } from '@/api/errors';
import { AreaChart } from '@/components/charts/AreaChart';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Card } from '@/components/ui/Card';
import { useDisbursements } from '@/hooks/useDashboard';
import { cn } from '@/lib/cn';
import { formatAxisCompact, formatDate, formatDayMonth, formatINRCompact, formatMonthYear, formatPct } from '@/lib/format';
import type { DashboardFilters } from '@/types/dashboard';
import { ChartSkeleton } from './ChartSkeleton';
import styles from '../Dashboard.module.css';

export function DisbursementsCard({ filters }: { filters: DashboardFilters }) {
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } = useDisbursements(filters);

  const chartData = useMemo(() => {
    const monthly = filters.range === '12m';
    return (data?.points ?? []).map((p) => ({
      value: p.amount,
      label: monthly ? formatMonthYear(p.date) : formatDayMonth(p.date),
      tooltipLabel: monthly ? formatMonthYear(p.date) : formatDate(p.date),
    }));
  }, [data, filters.range]);

  const up = (data?.changePct ?? 0) >= 0;

  return (
    <Card
      title="Disbursements"
      subtitle="Principal amount disbursed"
      actions={
        data && (
          <div className={styles.cardMetric}>
            <strong className="tabular">{formatINRCompact(data.total)}</strong>
            <span className={cn(styles.kpiChange, up ? styles.up : styles.down)}>
              {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              {formatPct(data.changePct)}
            </span>
          </div>
        )
      }
    >
      {isPending ? (
        <ChartSkeleton height={266} />
      ) : isError && !data ? (
        <ErrorState title="Couldn't load disbursements" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      ) : chartData.length === 0 ? (
        <p className={styles.empty}>No disbursements in this period.</p>
      ) : (
        <div className={cn(isPlaceholderData && styles.stale)}>
          <AreaChart
            data={chartData}
            height={266}
            ariaLabel="Cumulative principal disbursed"
            formatAxis={formatAxisCompact}
            formatValue={(v) => formatINRCompact(v)}
          />
        </div>
      )}
    </Card>
  );
}
