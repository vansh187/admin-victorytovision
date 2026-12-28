import { ApiError } from '@/api/errors';
import { keepPreviousData, useQuery, type QueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { dashboardService } from '@/services/dashboard.service';
import type { DashboardFilters, DateRangeKey } from '@/types/dashboard';

export const DATE_RANGES: { key: DateRangeKey; label: string }[] = [
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '90d', label: 'Last 90 Days' },
  { key: '12m', label: 'Last 12 Months' },
];

const DEFAULT_FILTERS: DashboardFilters = { range: '30d', branchId: 'all' };

export const dashboardKeys = {
  all: ['dashboard'] as const,
  branches: () => ['branches'] as const,
  summary: (f: DashboardFilters) => [...dashboardKeys.all, 'summary', f] as const,
  loanApplications: (f: DashboardFilters) => [...dashboardKeys.all, 'loan-applications', f] as const,
  disbursements: (f: DashboardFilters) => [...dashboardKeys.all, 'disbursements', f] as const,
  kycQueue: () => [...dashboardKeys.all, 'kyc-queue'] as const,
};

/** Filters live in the URL (?range=30d&branch=br-del) so views can be shared and survive refresh. */
export function useDashboardFilters() {
  const [params, setParams] = useSearchParams();
  const rangeParam = params.get('range') as DateRangeKey | null;
  const filters = useMemo<DashboardFilters>(
    () => ({
      range: DATE_RANGES.some((r) => r.key === rangeParam) ? rangeParam! : DEFAULT_FILTERS.range,
      branchId: params.get('branch') || DEFAULT_FILTERS.branchId,
    }),
    [rangeParam, params],
  );

  const setFilters = useCallback(
    (next: Partial<DashboardFilters>) => {
      // Read the live URL rather than the router's `prev`, which can be stale when
      // two filters change in quick succession (the second would overwrite the first).
      const p = new URLSearchParams(window.location.search);
      if (next.range) next.range === DEFAULT_FILTERS.range ? p.delete('range') : p.set('range', next.range);
      if (next.branchId) next.branchId === 'all' ? p.delete('branch') : p.set('branch', next.branchId);
      setParams(p, { replace: true });
    },
    [setParams],
  );

  return [filters, setFilters] as const;
}

// keepPreviousData: when filters change, the old numbers stay on screen until the new
// ones arrive, so widgets never flash back to skeletons.

export const useBranches = () =>
  useQuery({ queryKey: dashboardKeys.branches(), queryFn: ({ signal }) => dashboardService.branches(signal), staleTime: 30 * 60_000 });

export const useDashboardSummary = (f: DashboardFilters) =>
  useQuery({ queryKey: dashboardKeys.summary(f), queryFn: ({ signal }) => dashboardService.summary(f, signal), placeholderData: keepPreviousData });

export const useLoanApplications = (f: DashboardFilters) =>
  useQuery({
    queryKey: dashboardKeys.loanApplications(f),
    queryFn: ({ signal }) => dashboardService.loanApplications(f, signal),
    placeholderData: keepPreviousData,
  });

export const useDisbursements = (f: DashboardFilters) =>
  useQuery({
    queryKey: dashboardKeys.disbursements(f),
    queryFn: ({ signal }) => dashboardService.disbursements(f, signal),
    placeholderData: keepPreviousData,
  });

export const useKycQueue = () =>
  useQuery({
    queryKey: dashboardKeys.kycQueue(),
    queryFn: ({ signal }) => dashboardService.kycQueue(signal),
    // 403 KYC_ROLE_REQUIRED is an answer, not a failure: never retry it.
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2 && (!(e instanceof ApiError) || e.isRetryable),
  });

/** Warm the cache right after login so the dashboard renders with data on first paint. */
export function prefetchDashboard(client: QueryClient, f: DashboardFilters = DEFAULT_FILTERS) {
  void client.prefetchQuery({ queryKey: dashboardKeys.branches(), queryFn: () => dashboardService.branches() });
  void client.prefetchQuery({ queryKey: dashboardKeys.summary(f), queryFn: () => dashboardService.summary(f) });
  void client.prefetchQuery({ queryKey: dashboardKeys.loanApplications(f), queryFn: () => dashboardService.loanApplications(f) });
  void client.prefetchQuery({ queryKey: dashboardKeys.disbursements(f), queryFn: () => dashboardService.disbursements(f) });
  void client.prefetchQuery({ queryKey: dashboardKeys.kycQueue(), queryFn: () => dashboardService.kycQueue() });
}
