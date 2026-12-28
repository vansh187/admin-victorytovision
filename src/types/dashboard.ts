export type DateRangeKey = '7d' | '30d' | '90d' | '12m';

export interface DashboardFilters {
  range: DateRangeKey;
  /** 'all' or a branch id */
  branchId: string;
}

export interface Branch {
  id: string;
  name: string;
}

export type KpiKey =
  | 'totalCustomers'
  | 'pendingKyc'
  | 'approvedLoans'
  | 'disbursedPrincipal'
  | 'outstandingBalance'
  | 'collections'
  | 'actualRevenue'
  | 'reportFees';

export interface KpiMetric {
  key: KpiKey;
  label: string;
  value: number;
  format: 'number' | 'currency';
  /** Percent change vs previous period, e.g. 6.8 or -12.4. Left out when the source has no comparison. */
  changePct?: number;
  /** Optional sub-text such as "vs. prev period" */
  caption?: string;
}

export interface DashboardSummary {
  period: { from: string; to: string };
  kpis: KpiMetric[];
}

export interface LoanStagePoint {
  date: string; // ISO date
  submitted: number;
  inReview: number;
  approved: number;
  rejected: number;
}

export interface LoanApplicationsSeries {
  volume: LoanStagePoint[];
  /** Same stages, amounts in rupees */
  value: LoanStagePoint[];
}

export interface DisbursementPoint {
  date: string;
  amount: number; // rupees
}

export interface DisbursementsSeries {
  total: number;
  changePct: number;
  points: DisbursementPoint[];
}

export type { KycQueue, KycQueueDto, KycQueueItem, KycQueueStatus } from './kyc';
