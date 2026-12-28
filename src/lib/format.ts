const numberFmt = new Intl.NumberFormat('en-IN');
const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const formatNumber = (n: number) => numberFmt.format(n);

/** ₹ 2,00,000 */
export const formatINR = (n: number) => inrFmt.format(n).replace('₹', '₹ ');

/** ₹ 14.56 Cr / ₹ 78.46 L / ₹ 12.5K: the Indian compact notation used on the dashboard. */
export function formatINRCompact(n: number, digits = 2): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹ ${(abs / 1e7).toFixed(digits)} Cr`;
  if (abs >= 1e5) return `${sign}₹ ${(abs / 1e5).toFixed(digits)} L`;
  if (abs >= 1e3) return `${sign}₹ ${(abs / 1e3).toFixed(1)}K`;
  return `${sign}₹ ${abs.toFixed(0)}`;
}

/** Axis labels: 2.0 Cr, 50 L, 1,500 */
export function formatAxisCompact(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(1)} Cr`;
  if (n >= 1e5) return `${Math.round(n / 1e5)} L`;
  return numberFmt.format(Math.round(n));
}

export const formatPct = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit' });
const time = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

const toDate = (d: string | Date) => (typeof d === 'string' ? new Date(d) : d);

/** Missing or malformed dates from the API render as an empty string instead of throwing (Intl throws on Invalid Date). */
const safe = (fmt: Intl.DateTimeFormat) => (d: string | Date | null | undefined) => {
  if (d === null || d === undefined || d === '') return '';
  const date = toDate(d);
  return Number.isNaN(date.getTime()) ? '' : fmt.format(date);
};

export const formatDayMonth = safe(dayMonth);
export const formatDate = safe(dayMonthYear);
export const formatMonthYear = safe(monthYear);

/** "Today, 10:45 am" / "Yesterday, 4:20 pm" / "26 Mar, 9:10 am" */
export function formatActivityTime(d: string | Date | null | undefined): string {
  if (d === null || d === undefined || d === '') return '';
  const date = toDate(d);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = time.format(date);
  if (date.getTime() >= startOfToday) return `Today, ${t}`;
  if (date.getTime() >= startOfToday - 86_400_000) return `Yesterday, ${t}`;
  return `${dayMonth.format(date)}, ${t}`;
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?'
  );
}
