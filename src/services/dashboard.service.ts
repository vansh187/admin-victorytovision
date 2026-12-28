import { api } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { env } from '@/config/env';
import { mockBranches, mockDisbursements, mockKycQueue, mockLoanApplications, mockSummary } from '@/mocks/dashboard';
import type {
  Branch,
  DashboardFilters,
  DashboardSummary,
  DisbursementsSeries,
  KycQueue,
  LoanApplicationsSeries,
} from '@/types/dashboard';

const toQuery = (f: DashboardFilters) => ({ range: f.range, branchId: f.branchId === 'all' ? undefined : f.branchId });

/**
 * Each method maps to one backend endpoint. While VITE_MOCK_DASHBOARD=true they resolve
 * instantly from local mock data. The backend has no dashboard endpoints yet (Dec 2026).
 */
export const dashboardService = {
  branches(signal?: AbortSignal): Promise<Branch[]> {
    if (env.mocks.dashboard) return Promise.resolve(mockBranches);
    return api.get<Branch[]>(endpoints.dashboard.branches, { signal });
  },

  summary(filters: DashboardFilters, signal?: AbortSignal): Promise<DashboardSummary> {
    if (env.mocks.dashboard) return Promise.resolve(mockSummary(filters));
    return api.get<DashboardSummary>(endpoints.dashboard.summary, { query: toQuery(filters), signal });
  },

  loanApplications(filters: DashboardFilters, signal?: AbortSignal): Promise<LoanApplicationsSeries> {
    if (env.mocks.dashboard) return Promise.resolve(mockLoanApplications(filters));
    return api.get<LoanApplicationsSeries>(endpoints.dashboard.loanApplications, { query: toQuery(filters), signal });
  },

  disbursements(filters: DashboardFilters, signal?: AbortSignal): Promise<DisbursementsSeries> {
    if (env.mocks.dashboard) return Promise.resolve(mockDisbursements(filters));
    return api.get<DisbursementsSeries>(endpoints.dashboard.disbursements, { query: toQuery(filters), signal });
  },

  kycQueue(filters: DashboardFilters, signal?: AbortSignal): Promise<KycQueue> {
    if (env.mocks.dashboard) return Promise.resolve(mockKycQueue(filters));
    return api.get<KycQueue>(endpoints.dashboard.kycQueue, {
      query: { ...toQuery(filters), limit: 5, sort: 'recent' },
      signal,
    });
  },
};
