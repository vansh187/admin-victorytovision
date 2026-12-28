import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ApiError } from '@/api/errors';
import { KYC_MAX_OFFSET, kycService } from '@/services/kyc.service';
import type { KycQueueParams, KycQueueStatus, KycStatusChange } from '@/types/kyc';
import { customerKeys } from './useCustomers';
import { dashboardKeys } from './useDashboard';

export const KYC_TABS: Array<{ value: KycQueueStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'KYC_IN_REVIEW', label: 'In review' },
  { value: 'KYC_REWORK', label: 'Rework' },
];
export const KYC_PAGE_SIZES = [10, 25, 50];
export const kycMaxPage = (pageSize: number) => Math.floor(KYC_MAX_OFFSET / pageSize) + 1;

export const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** 403 (no KYC role) is an answer, not a failure: never retry it. Retry 503s and dropped connections. */
const kycRetry = (count: number, error: unknown) => {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 503) return count < 2;
  if (error.kind === 'network') return count < 1;
  return false;
};
const kycRetryDelay = (attempt: number, error: unknown) =>
  error instanceof ApiError && error.retryAfterMs !== undefined ? Math.min(error.retryAfterMs, 15_000) : 1500 * (attempt + 1);

export const kycKeys = {
  all: ['kyc'] as const,
  queue: (p: KycQueueParams) => [...kycKeys.all, 'queue', p] as const,
  application: (id: string) => [...kycKeys.all, 'application', id.toLowerCase()] as const,
};

/** Queue tab, page and page size live in the URL (shareable, survive refresh). */
export function useKycQueueFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo<KycQueueParams>(() => {
    const size = Number(params.get('size'));
    const pageSize = KYC_PAGE_SIZES.includes(size) ? size : 10;
    const page = Number(params.get('page'));
    const status = params.get('status');
    return {
      status: KYC_TABS.some((t) => t.value === status) ? (status as KycQueueParams['status']) : 'all',
      page: Number.isInteger(page) && page > 0 ? Math.min(page, kycMaxPage(pageSize)) : 1,
      pageSize,
    };
  }, [params]);

  const setFilters = useCallback(
    (next: Partial<KycQueueParams>) => {
      const p = new URLSearchParams(window.location.search);
      const merged: Partial<KycQueueParams> = { ...next };
      if (!('page' in next)) merged.page = 1;
      if (merged.status !== undefined) merged.status === 'all' ? p.delete('status') : p.set('status', merged.status);
      if (merged.page !== undefined) merged.page === 1 ? p.delete('page') : p.set('page', String(merged.page));
      if (merged.pageSize !== undefined) merged.pageSize === 10 ? p.delete('size') : p.set('size', String(merged.pageSize));
      setParams(p, { replace: true });
    },
    [setParams],
  );
  return { filters, setFilters };
}

export function useKycQueue(p: KycQueueParams) {
  return useQuery({
    queryKey: kycKeys.queue(p),
    queryFn: ({ signal }) => kycService.queue(p, signal),
    placeholderData: keepPreviousData,
    // The queue changes as reviewers work: refresh when the reviewer comes back to the tab.
    refetchOnWindowFocus: true,
    staleTime: 30_000,
    retry: kycRetry,
    retryDelay: kycRetryDelay,
  });
}

export function useKycApplication(id: string) {
  return useQuery({
    queryKey: kycKeys.application(id),
    queryFn: ({ signal }) => kycService.application(id, signal),
    enabled: isUuid(id),
    staleTime: 15_000,
    retry: kycRetry,
    retryDelay: kycRetryDelay,
  });
}

/** PATCH the KYC status. Never retried automatically; afterwards every view that shows this application reloads. */
export function useKycStatusChange(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: KycStatusChange) => kycService.changeStatus(id, change),
    onSettled: () => {
      // 409 (someone else changed it) also needs fresh data, so refresh on success and on error.
      void client.invalidateQueries({ queryKey: kycKeys.all });
      void client.invalidateQueries({ queryKey: dashboardKeys.kycQueue() });
      void client.invalidateQueries({ queryKey: customerKeys.all, refetchType: 'none' });
    },
  });
}
