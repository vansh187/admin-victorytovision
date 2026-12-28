import type { BadgeTone } from '@/components/ui/Badge';

/** Unknown enum values from the API render neutrally instead of crashing: "SOME_VALUE" → "Some value". */
export const pretty = (s: string | null | undefined) =>
  (s ?? '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, (ch) => ch.toUpperCase());

const KYC: Record<string, { label: string; tone: BadgeTone }> = {
  NOT_STARTED: { label: 'KYC Not started', tone: 'gray' },
  IN_PROGRESS: { label: 'KYC In progress', tone: 'blue' },
  PENDING_REVIEW: { label: 'KYC Pending review', tone: 'amber' },
  REWORK_REQUIRED: { label: 'KYC Rework', tone: 'purple' },
  APPROVED: { label: 'KYC Verified', tone: 'green' },
  REJECTED: { label: 'KYC Rejected', tone: 'red' },
};
export const kycLabel = (s: string) => KYC[s] ?? { label: `KYC ${pretty(s).toLowerCase()}`, tone: 'gray' as const };

const ACCOUNT: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING_VERIFICATION: { label: 'Pending verification', tone: 'amber' },
  ACTIVE: { label: 'Active account', tone: 'green' },
  SUSPENDED: { label: 'Suspended', tone: 'amber' },
  BLOCKED: { label: 'Blocked', tone: 'red' },
  CLOSED: { label: 'Closed', tone: 'gray' },
};
export const accountLabel = (s: string) => ACCOUNT[s] ?? { label: pretty(s), tone: 'gray' as const };

const APPLICATION: Record<string, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: 'Draft', tone: 'gray' },
  SUBMITTED: { label: 'Submitted', tone: 'blue' },
  KYC_PENDING: { label: 'KYC pending', tone: 'amber' },
  KYC_IN_REVIEW: { label: 'KYC in review', tone: 'amber' },
  KYC_REWORK: { label: 'KYC rework', tone: 'purple' },
  KYC_APPROVED: { label: 'KYC approved', tone: 'blue' },
  LENDER_REVIEW: { label: 'Lender review', tone: 'blue' },
  APPROVED: { label: 'Approved', tone: 'green' },
  OFFER_ACCEPTED: { label: 'Offer accepted', tone: 'green' },
  ACCOUNT_CREATED: { label: 'Loan created', tone: 'green' },
  CLOSED: { label: 'Closed', tone: 'gray' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'gray' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'gray' },
  EXPIRED: { label: 'Expired', tone: 'gray' },
};
export const applicationLabel = (s: string) => APPLICATION[s] ?? { label: pretty(s), tone: 'gray' as const };

const LOAN: Record<string, BadgeTone> = { ACTIVE: 'green', OVERDUE: 'red', DEFAULTED: 'red', CLOSED: 'gray', WRITTEN_OFF: 'red', FROZEN: 'amber' };
export const loanLabel = (s: string) => ({ label: pretty(s), tone: LOAN[s] ?? ('gray' as const) });

const REVIEW: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pending review', tone: 'amber' },
  ACCEPTED: { label: 'Accepted', tone: 'green' },
  APPROVED: { label: 'Approved', tone: 'green' },
  VERIFIED: { label: 'Verified', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  NOT_REQUIRED: { label: 'Not required', tone: 'gray' },
};
export const reviewLabel = (s: string) => REVIEW[s] ?? { label: pretty(s), tone: 'gray' as const };

const DOC: Record<string, string> = {
  AADHAAR_FRONT: 'Aadhaar (front)',
  AADHAAR_BACK: 'Aadhaar (back)',
  PAN_CARD: 'PAN card',
  INCOME_PROOF: 'Income proof',
};
export const DOCUMENT_ORDER = ['AADHAAR_FRONT', 'AADHAAR_BACK', 'PAN_CARD', 'INCOME_PROOF'];
export const documentLabel = (s: string) => DOC[s] ?? pretty(s);

/** "+919876543210" → "+91 98765 43210" */
export function formatMobile(m: string | null): string | null {
  if (!m) return null;
  const digits = m.replace(/\D/g, '').slice(-10);
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : m;
}

/** Full mobile number for tables (staff need the whole number to call the customer). */
export const displayMobile = (m: string | null) => formatMobile(m) ?? 'No mobile';

export function cibilBand(score: number | null): { label: string; tone: 'good' | 'fair' | 'poor' | 'none' } {
  if (score === null) return { label: 'Not pulled', tone: 'none' };
  if (score < 0) return { label: 'No credit history', tone: 'none' };
  if (score >= 750) return { label: 'Good', tone: 'good' };
  if (score >= 650) return { label: 'Fair', tone: 'fair' };
  return { label: 'Poor', tone: 'poor' };
}

export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}
