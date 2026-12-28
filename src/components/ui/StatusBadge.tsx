import { Badge, type BadgeTone } from './Badge';

/** KYC queue statuses from GET /admin/kyc/queue. */
const MAP: Record<string, { label: string; tone: BadgeTone }> = {
  SUBMITTED: { label: 'Submitted', tone: 'purple' },
  KYC_IN_REVIEW: { label: 'In Review', tone: 'blue' },
  KYC_REWORK: { label: 'Rework', tone: 'red' },
  KYC_APPROVED: { label: 'Approved', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
};

export function StatusBadge({ status }: { status: string }) {
  // Unknown statuses from the API render neutrally instead of crashing.
  const conf = MAP[status] ?? { label: String(status).replace(/_/g, ' ').toLowerCase(), tone: 'gray' as const };
  return <Badge tone={conf.tone}>{conf.label}</Badge>;
}
