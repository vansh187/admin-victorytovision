import { Building2, Calendar, ChevronDown } from 'lucide-react';
import { DATE_RANGES, useBranches } from '@/hooks/useDashboard';
import { formatDate } from '@/lib/format';
import type { DashboardFilters, DateRangeKey } from '@/types/dashboard';
import styles from './Dashboard.module.css';

const DAYS: Record<DateRangeKey, number> = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 };

function rangeDates(range: DateRangeKey) {
  const to = new Date();
  const from = new Date(to);
  from.setDate(to.getDate() - (DAYS[range] - 1));
  return `${formatDate(from)} – ${formatDate(to)}`;
}

interface Props {
  filters: DashboardFilters;
  onChange: (next: Partial<DashboardFilters>) => void;
}

/** Styled shells over native <select>s: fully keyboard/screen-reader accessible, no dropdown library. */
export function DashboardFilterBar({ filters, onChange }: Props) {
  const branches = useBranches();
  const rangeLabel = DATE_RANGES.find((r) => r.key === filters.range)?.label;
  const branchOptions = branches.data ?? [{ id: 'all', name: 'All Branches' }];
  const branchLabel = branchOptions.find((b) => b.id === filters.branchId)?.name ?? 'All Branches';

  return (
    <div className={styles.filters}>
      <label className={styles.select}>
        <Calendar size={18} className={styles.selectIcon} aria-hidden="true" />
        <span className={styles.selectText}>
          <strong>{rangeLabel}</strong>
          <span>{rangeDates(filters.range)}</span>
        </span>
        <ChevronDown size={16} className={styles.chev} aria-hidden="true" />
        <select
          aria-label="Date range"
          value={filters.range}
          onChange={(e) => onChange({ range: e.target.value as DateRangeKey })}
        >
          {DATE_RANGES.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
        </select>
      </label>

      <label className={styles.select}>
        <Building2 size={18} className={styles.selectIcon} aria-hidden="true" />
        <span className={styles.selectText}>
          <strong>{branchLabel}</strong>
        </span>
        <ChevronDown size={16} className={styles.chev} aria-hidden="true" />
        <select
          aria-label="Branch"
          value={filters.branchId}
          onChange={(e) => onChange({ branchId: e.target.value })}
          disabled={branches.isError && !branches.data}
          title={branches.isError ? 'Could not load branches' : undefined}
        >
          {branchOptions.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
