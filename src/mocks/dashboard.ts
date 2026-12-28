import type {
  Branch,
  DashboardFilters,
  DashboardSummary,
  DateRangeKey,
  DisbursementsSeries,
  KycQueue,
  LoanApplicationsSeries,
} from '@/types/dashboard';

export const mockBranches: Branch[] = [
  { id: 'all', name: 'All Branches' },
  { id: 'br-del', name: 'Delhi - Connaught Place' },
  { id: 'br-mum', name: 'Mumbai - Andheri' },
  { id: 'br-blr', name: 'Bengaluru - Koramangala' },
  { id: 'br-hyd', name: 'Hyderabad - Madhapur' },
  { id: 'br-pun', name: 'Pune - Baner' },
];

const RANGE_DAYS: Record<DateRangeKey, number> = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 };
const RANGE_SCALE: Record<DateRangeKey, number> = { '7d': 0.24, '30d': 1, '90d': 2.9, '12m': 11.4 };

function branchScale(branchId: string) {
  if (branchId === 'all') return 1;
  const idx = mockBranches.findIndex((b) => b.id === branchId);
  return [1, 0.28, 0.24, 0.2, 0.16, 0.12][idx] ?? 0.2;
}

/** Deterministic pseudo-random so charts look stable between renders. */
function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function hashStr(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h) + 1;
}

function dayList(range: DateRangeKey): Date[] {
  const days = RANGE_DAYS[range];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Long ranges are bucketed so charts stay readable (weekly for 90d, monthly for 12m).
  const step = range === '90d' ? 7 : range === '12m' ? 30 : 1;
  const out: Date[] = [];
  for (let i = days - 1; i >= 0; i -= step) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push(d);
  }
  return out;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function mockSummary({ range, branchId }: DashboardFilters): DashboardSummary {
  const k = RANGE_SCALE[range] * branchScale(branchId);
  const days = dayList(range);
  const flow = (v: number) => Math.round(v * k);
  const stock = (v: number) => Math.round(v * branchScale(branchId));
  return {
    period: { from: iso(days[0]), to: iso(days[days.length - 1]) },
    kpis: [
      { key: 'totalCustomers', label: 'Total Customers', value: stock(42318), format: 'number', changePct: 6.8, caption: 'vs. prev. period' },
      { key: 'pendingKyc', label: 'Pending KYC', value: stock(1284), format: 'number', changePct: -12.4 },
      { key: 'approvedLoans', label: 'Approved Loans', value: flow(3762), format: 'number', changePct: 8.5 },
      { key: 'disbursedPrincipal', label: 'Disbursed Principal', value: flow(145_600_000), format: 'currency', changePct: 11.2 },
      { key: 'outstandingBalance', label: 'Outstanding Balance', value: stock(123_100_000), format: 'currency', changePct: 5.6 },
      { key: 'collections', label: 'Collections', value: flow(39_800_000), format: 'currency', changePct: 14.7 },
      { key: 'actualRevenue', label: 'Actual Revenue', value: flow(7_846_000), format: 'currency', changePct: 9.4, caption: 'Fees, interest, service income' },
      { key: 'reportFees', label: 'Report Fees', value: flow(1_234_000), format: 'currency', changePct: 9.8 },
    ],
  };
}

export function mockLoanApplications({ range, branchId }: DashboardFilters): LoanApplicationsSeries {
  const rand = seeded(hashStr(`la-${range}-${branchId}`));
  const bucket = range === '90d' ? 7 : range === '12m' ? 30 : 1;
  const k = branchScale(branchId) * bucket;
  const volume = dayList(range).map((d, i) => {
    const trend = 0.75 + (i / 30) * 0.35;
    const base = (900 + rand() * 500) * trend * k;
    return {
      date: iso(d),
      submitted: Math.round(base * 0.42),
      inReview: Math.round(base * (0.26 + rand() * 0.06)),
      approved: Math.round(base * (0.2 + rand() * 0.06)),
      rejected: Math.round(base * (0.04 + rand() * 0.03)),
    };
  });
  const avgTicket = 185_000;
  const value = volume.map((p) => ({
    date: p.date,
    submitted: p.submitted * avgTicket,
    inReview: p.inReview * avgTicket,
    approved: p.approved * avgTicket * 1.05,
    rejected: p.rejected * avgTicket * 0.8,
  }));
  return { volume, value };
}

export function mockDisbursements({ range, branchId }: DashboardFilters): DisbursementsSeries {
  const rand = seeded(hashStr(`db-${range}-${branchId}`));
  const days = dayList(range);
  const total = Math.round(145_600_000 * RANGE_SCALE[range] * branchScale(branchId));
  // Cumulative curve that ends at `total`.
  const raw = days.map((_, i) => 0.6 + i * 0.03 + rand() * 0.5);
  const sum = raw.reduce((a, b) => a + b, 0);
  let acc = 0;
  const points = days.map((d, i) => {
    acc += (raw[i] / sum) * total;
    return { date: iso(d), amount: Math.round(acc) };
  });
  return { total, changePct: 11.2, points };
}

const STATUSES = ['IN_REVIEW', 'ASSIGNED', 'CORRECTION_REQUIRED', 'SUBMITTED'] as const;
const ACTIVITIES = [
  'Documents verified',
  'Assigned to reviewer',
  'PAN name mismatch',
  'KYC documents uploaded',
  'Aadhaar verification in progress',
  'Bank statement requested',
  'Video KYC scheduled',
];

export function mockKycQueue({ branchId }: Pick<DashboardFilters, 'branchId'>, limit = 5): KycQueue {
  const rand = seeded(hashStr(`kyc-${branchId}`));
  const total = Math.round(1284 * branchScale(branchId));
  const now = Date.now();
  const items = Array.from({ length: Math.min(limit, total) }, (_, i) => {
    const status = STATUSES[i % STATUSES.length];
    return {
      applicationId: `APP-250328-${String(1021 + i * 6).padStart(4, '0')}`,
      customerMasked: `+91 ${90 + Math.floor(rand() * 9)}******${String(Math.floor(rand() * 90) + 10)}`,
      requestedLimit: Math.round((50 + rand() * 450) * 1000),
      cibilScore: Math.round(650 + rand() * 150),
      status,
      assignedReviewer: status === 'SUBMITTED' ? null : `EMP-0${String(12 + Math.floor(rand() * 12)).padStart(2, '0')}`,
      recentActivity: { at: new Date(now - (i * 47 + 12) * 60_000).toISOString(), message: ACTIVITIES[i % ACTIVITIES.length] },
    };
  });
  return { total, items };
}
