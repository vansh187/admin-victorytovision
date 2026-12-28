import type { KycStatus } from '@/types/dashboard';
import styles from './StatusBadge.module.css';

const MAP: Record<KycStatus, { label: string; tone: keyof typeof styles }> = {
  IN_REVIEW: { label: 'In Review', tone: 'blue' },
  ASSIGNED: { label: 'Assigned', tone: 'amber' },
  CORRECTION_REQUIRED: { label: 'Correction Req.', tone: 'red' },
  SUBMITTED: { label: 'Submitted', tone: 'purple' },
  APPROVED: { label: 'Approved', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
};

export function StatusBadge({ status }: { status: KycStatus }) {
  // Unknown statuses from the API render neutrally instead of crashing.
  const conf = MAP[status] ?? { label: String(status).replace(/_/g, ' ').toLowerCase(), tone: 'gray' };
  return <span className={`${styles.badge} ${styles[conf.tone]}`}>{conf.label}</span>;
}
