import type { BadgeTone } from '@/components/ui/Badge';
import { pretty } from '@/pages/customers/labels';

/** Wording for each KYC status the reviewer can choose (PATCH .../status). */
const TARGET: Record<string, { label: string; help: string; tone: BadgeTone; needsReason: boolean; confirm: boolean }> = {
  KYC_IN_REVIEW: { label: 'Start review', help: 'Mark that you are checking this application.', tone: 'blue', needsReason: false, confirm: false },
  KYC_APPROVED: { label: 'Approve KYC', help: 'Documents and details are verified.', tone: 'green', needsReason: false, confirm: true },
  KYC_REWORK: { label: 'Send back for rework', help: 'The customer must fix or re-upload something.', tone: 'purple', needsReason: true, confirm: false },
  REJECTED: { label: 'Reject application', help: 'Ends this application. The customer is told why.', tone: 'red', needsReason: true, confirm: true },
};
export const targetLabel = (s: string) =>
  TARGET[s] ?? { label: pretty(s), help: '', tone: 'gray' as const, needsReason: false, confirm: true };

/** "5 min", "3 h", "2 days" */
export function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const min = Math.max(0, Math.round(ms / 60_000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return `${d} day${d > 1 ? 's' : ''}`;
}
