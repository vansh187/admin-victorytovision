import { api } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { env } from '@/config/env';
import { mockDisbursements, mockLoanApplications, mockSummary } from '@/mocks/dashboard';
import { customersService } from './customers.service';
import { kycService } from './kyc.service';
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
  /** GET /admin/branches (live), so the branch filter sends real branch ids to the live endpoints. */
  async branches(signal?: AbortSignal): Promise<Branch[]> {
    const list = await customersService.branches(signal);
    return [{ id: 'all', name: 'All Branches' }, ...list.map((b) => ({ id: b.id, name: b.name }))];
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

  /** GET /admin/kyc/queue (live). The queue has no branch or date filter, so it always shows the whole queue. */
  kycQueue(signal?: AbortSignal): Promise<KycQueue> {
    return kycService.queue({ status: 'all', page: 1, pageSize: 5 }, signal);
  },
};
