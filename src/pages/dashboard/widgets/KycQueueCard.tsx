import { Clock3, Info } from 'lucide-react';
import { Link } from 'react-router';
import { getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { env } from '@/config/env';
import { useKycQueue } from '@/hooks/useDashboard';
import { cn } from '@/lib/cn';
import { formatActivityTime, formatINR, formatNumber } from '@/lib/format';
import type { DashboardFilters } from '@/types/dashboard';
import styles from '../Dashboard.module.css';

const COLUMNS = ['Application ID', 'Customer (Masked)', 'Requested Limit', 'CIBIL Score', 'Status', 'Assigned Reviewer', 'Recent Activity'];

export function KycQueueCard({ filters }: { filters: DashboardFilters }) {
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } = useKycQueue(filters);

  return (
    <Card
      title={`KYC Work Queue${data ? ` (${formatNumber(data.total)})` : ''}`}
      actions={
        <Link to="/kyc" className={styles.viewAll}>
          View All
        </Link>
      }
      bodyClassName={styles.tableBody}
      footer={
        env.mocks.dashboard ? (
          <span className={styles.footNote}>
            <Info size={14} /> Sample data for presentation only
          </span>
        ) : undefined
      }
    >
      {isError && !data ? (
        <ErrorState title="Couldn't load the KYC queue" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      ) : (
        <div className={cn(styles.tableScroll, isPlaceholderData && styles.stale)}>
          <table className={styles.table}>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isPending ? (
                Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} aria-hidden="true">
                    {COLUMNS.map((c) => (
                      <td key={c}>
                        <span className="skeleton" style={{ height: 14, width: c === 'Recent Activity' ? 180 : 80 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length} className={styles.emptyCell}>
                    The KYC queue is empty. Nothing awaiting review.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.applicationId}>
                    <td>
                      <Link to={`/kyc/${encodeURIComponent(row.applicationId)}`} className={styles.appId}>
                        {row.applicationId}
                      </Link>
                    </td>
                    <td className="tabular">{row.customerMasked}</td>
                    <td className="tabular">{formatINR(row.requestedLimit)}</td>
                    <td className="tabular">{row.cibilScore ?? '—'}</td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
                    <td>{row.assignedReviewer ?? <span className={styles.muted}>Unassigned</span>}</td>
                    <td>
                      {row.recentActivity ? (
                        <span className={styles.activity}>
                          <Clock3 size={14} aria-hidden="true" />
                          <span>
                            {formatActivityTime(row.recentActivity.at)} – {row.recentActivity.message}
                          </span>
                        </span>
                      ) : (
                        <span className={styles.muted}>—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
