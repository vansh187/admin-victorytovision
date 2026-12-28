import type {
  Branch,
  DashboardFilters,
  DashboardSummary,
  DateRangeKey,
  DisbursementsSeries,
  KycQueueDto,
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
      // Total Customers and Pending KYC are replaced with live /admin/customers/stats in KpiGrid.
      { key: 'totalCustomers', label: 'Total Customers', value: stock(42318), format: 'number' },
      { key: 'pendingKyc', label: 'Pending KYC', value: stock(1284), format: 'number' },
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

/** Sample KYC queue in the shape of GET /admin/kyc/queue (used only when VITE_MOCK_KYC_QUEUE=true). */
export function mockKycQueue(limit = 5): KycQueueDto {
  const rand = seeded(hashStr('kyc-queue'));
  const statuses = ['SUBMITTED', 'KYC_IN_REVIEW', 'KYC_REWORK'] as const;
  const names = ['Ravi Kumar', 'Ananya Iyer', 'Farhan Sheikh', 'Pooja Patil', 'Gurpreet Gill'];
  const counts = { SUBMITTED: 412, KYC_IN_REVIEW: 186, KYC_REWORK: 57 };
  const now = Date.now();
  const applications = Array.from({ length: limit }, (_, i) => {
    const status = statuses[i % statuses.length]!;
    const n = 1021 + i * 6;
    return {
      application_id: `9a1e0000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      application_number: `VTVLA${10_000_000 + n}`,
      status,
      allowed_statuses: status === 'SUBMITTED' ? ['KYC_IN_REVIEW'] : ['KYC_APPROVED', 'KYC_REWORK', 'REJECTED'],
      requested_amount: Math.round((50 + rand() * 450) * 1000),
      tenure_months: 12,
      purpose: 'PERSONAL',
      submitted_at: new Date(now - (i + 1) * 86_400_000).toISOString(),
      status_changed_at: new Date(now - (i * 47 + 12) * 60_000).toISOString(),
      reviewer_name: status === 'SUBMITTED' ? null : 'Sample Reviewer',
      documents_uploaded: 2 + Math.floor(rand() * 3),
      applicant: {
        user_id: `3f6c0000-0000-4000-8000-${String(n).padStart(12, '0')}`,
        customer_id: `VTV${1_000_000 + n}`,
        full_name: names[i % names.length]!,
        mobile: `+91${90 + Math.floor(rand() * 9)}${String(Math.floor(rand() * 1e8)).padStart(8, '0')}`,
        aadhaar_verified: rand() > 0.4,
      },
    };
  });
  return { applications, total: counts.SUBMITTED + counts.KYC_IN_REVIEW + counts.KYC_REWORK, counts, limit, offset: 0 };
}
