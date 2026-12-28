import { BadgeCheck, FileClock, UserPlus, Users, type LucideIcon } from 'lucide-react';
import { getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useCustomerStats } from '@/hooks/useCustomers';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import styles from './Customers.module.css';

interface Stat {
  label: string;
  value: number;
  caption: string;
  icon: LucideIcon;
  tone: 'blue' | 'green' | 'orange' | 'purple';
}

export function CustomerStats({ branchId }: { branchId: string }) {
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } = useCustomerStats(branchId);

  if (isPending) {
    return (
      <div className={styles.stats} aria-busy="true" aria-label="Loading customer stats">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={styles.stat}>
            <span className="skeleton" style={{ width: 44, height: 44, borderRadius: 12 }} />
            <div style={{ display: 'grid', gap: 8, flex: 1 }}>
              <span className="skeleton" style={{ height: 12, width: '60%' }} />
              <span className="skeleton" style={{ height: 20, width: '45%' }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div className={styles.statsError}>
        <ErrorState compact title="Couldn't load customer stats" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      </div>
    );
  }

  const stats: Stat[] = [
    { label: 'Total Customers', value: data.totalCustomers, caption: branchId === 'all' ? 'Across all branches' : 'In this branch', icon: Users, tone: 'blue' },
    { label: 'KYC Verified', value: data.kycVerified, caption: `${data.kycVerifiedPercent.toFixed(1)}% of customers`, icon: BadgeCheck, tone: 'green' },
    { label: 'KYC Pending', value: data.kycPending, caption: 'In progress, in review or rework', icon: FileClock, tone: 'orange' },
    { label: 'New This Month', value: data.newThisMonth, caption: `${formatNumber(data.withActiveLoans)} with active loans`, icon: UserPlus, tone: 'purple' },
  ];

  return (
    <div className={cn(styles.stats, isPlaceholderData && styles.stale)}>
      {stats.map(({ label, value, caption, icon: Icon, tone }) => (
        <article key={label} className={styles.stat}>
          <span className={cn(styles.statIcon, styles[`tone_${tone}`])}>
            <Icon size={20} />
          </span>
          <div className={styles.statBody}>
            <h3>{label}</h3>
            <p className={cn(styles.statValue, 'tabular')}>{formatNumber(value)}</p>
            <p className={styles.statCaption}>{caption}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
