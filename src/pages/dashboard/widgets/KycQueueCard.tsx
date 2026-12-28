import { Clock3, Info, Lock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { env } from '@/config/env';
import { useKycQueue } from '@/hooks/useDashboard';
import { cn } from '@/lib/cn';
import { formatActivityTime, formatINR, formatNumber } from '@/lib/format';
import { displayMobile } from '@/pages/customers/labels';
import styles from '../Dashboard.module.css';

const COLUMNS = ['Application', 'Customer', 'Requested Amount', 'Documents', 'Status', 'Reviewer', 'Last Update'];

/** The whole KYC queue (the API has no branch or date filter). */
export function KycQueueCard({ branchFiltered = false }: { branchFiltered?: boolean }) {
  const { data, isPending, isError, error, refetch, isFetching } = useKycQueue();
  // Staff without a KYC role are refused the queue (403): say so instead of showing an error.
  const noAccess = error instanceof ApiError && error.status === 403 && !error.isAccountBlocked;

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
        env.mocks.kycQueue ? (
          <span className={styles.footNote}>
            <Info size={14} /> Sample data for presentation only
          </span>
        ) : branchFiltered ? (
          <span className={styles.footNote}>
            <Info size={14} /> The KYC queue covers all branches.
          </span>
        ) : undefined
      }
    >
      {noAccess ? (
        <p className={styles.emptyCell} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Lock size={15} aria-hidden="true" /> The KYC queue is available to KYC reviewers, team leaders and admins.
        </p>
      ) : isError && !data ? (
        <ErrorState title="Couldn't load the KYC queue" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
      ) : (
        <div className={cn(styles.tableScroll, isFetching && !isPending && styles.stale)}>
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
                        {row.applicationNumber}
                      </Link>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {row.applicant.name}
                        {row.applicant.aadhaarVerified && <ShieldCheck size={13} color="var(--green-600)" aria-label="Aadhaar verified" />}
                      </span>
                      <span className={cn(styles.muted, 'tabular')} style={{ display: 'block', fontSize: 12 }}>
                        {row.applicant.customerId} · {displayMobile(row.applicant.mobile)}
                      </span>
                    </td>
                    <td className="tabular">{formatINR(row.requestedAmount)}</td>
                    <td className="tabular">
                      <span className={row.documentsUploaded >= 4 ? undefined : styles.muted}>{Math.min(row.documentsUploaded, 4)} of 4</span>
                    </td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
                    <td>{row.reviewerName ?? <span className={styles.muted}>Unassigned</span>}</td>
                    <td>
                      <span className={styles.activity}>
                        <Clock3 size={14} aria-hidden="true" />
                        <span>{formatActivityTime(row.statusChangedAt)}</span>
                      </span>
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
