import { useMemo, useState } from 'react';
import { getErrorMessage } from '@/api/errors';
import { StackedBarChart, type BarSeries } from '@/components/charts/StackedBarChart';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Card } from '@/components/ui/Card';
import { useLoanApplications } from '@/hooks/useDashboard';
import { cn } from '@/lib/cn';
import { formatAxisCompact, formatDate, formatDayMonth, formatINRCompact, formatMonthYear, formatNumber } from '@/lib/format';
import type { DashboardFilters } from '@/types/dashboard';
import { ChartSkeleton } from './ChartSkeleton';
import styles from '../Dashboard.module.css';

type Stage = 'submitted' | 'inReview' | 'approved' | 'rejected';
type Mode = 'volume' | 'value';

const SERIES: BarSeries<Stage>[] = [
  { key: 'submitted', label: 'Submitted', color: '#60b4f0' },
  { key: 'inReview', label: 'In Review', color: '#1e3a8a' },
  { key: 'approved', label: 'Approved', color: '#2563eb' },
  { key: 'rejected', label: 'Rejected', color: '#ef4444' },
];

export function LoanApplicationsCard({ filters }: { filters: DashboardFilters }) {
  const [mode, setMode] = useState<Mode>('volume');
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } = useLoanApplications(filters);

  const chartData = useMemo(() => {
    const points = data?.[mode] ?? [];
    const monthly = filters.range === '12m';
    return points.map((p) => ({
      ...p,
      label: monthly ? formatMonthYear(p.date) : formatDayMonth(p.date),
      tooltipLabel: monthly ? formatMonthYear(p.date) : formatDate(p.date),
    }));
  }, [data, mode, filters.range]);

  return (
    <Card
      title="Loan Applications"
      subtitle="Applications by stage"
      actions={
        <div className={styles.segmented} role="group" aria-label="Chart metric">
          {(['volume', 'value'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} className={cn(mode === m && styles.segActive)} onClick={() => setMode(m)}>
              {m === 'volume' ? 'Volume' : 'Value'}
            </button>
          ))}
        </div>
      }
    >
      {isPending ? (
        <ChartSkeleton legend />
      ) : isError && !data ? (
        <ErrorState title="Couldn't load applications" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      ) : chartData.length === 0 ? (
        <p className={styles.empty}>No applications in this period.</p>
      ) : (
        <div className={cn(isPlaceholderData && styles.stale)}>
          <StackedBarChart
            data={chartData}
            series={SERIES}
            ariaLabel={`Loan applications by stage, ${mode}`}
            formatAxis={mode === 'volume' ? formatNumber : formatAxisCompact}
            formatValue={mode === 'volume' ? formatNumber : (v) => formatINRCompact(v)}
          />
        </div>
      )}
    </Card>
  );
}
