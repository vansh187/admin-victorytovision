import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ApiError } from '@/api/errors';
import { customersService, MAX_OFFSET } from '@/services/customers.service';
import type { CustomerAccountStatus, CustomerKycStatus, CustomerListParams, CustomerSort } from '@/types/customer';

export const KYC_OPTIONS: Array<{ value: CustomerKycStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All KYC statuses' },
  { value: 'NOT_STARTED', label: 'Not started' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'PENDING_REVIEW', label: 'Pending review' },
  { value: 'REWORK_REQUIRED', label: 'Rework required' },
  { value: 'APPROVED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
];

export const ACCOUNT_OPTIONS: Array<{ value: CustomerAccountStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All accounts' },
  { value: 'PENDING_VERIFICATION', label: 'Pending verification' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'BLOCKED', label: 'Blocked' },
  { value: 'CLOSED', label: 'Closed' },
];

export const SORT_OPTIONS: Array<{ value: CustomerSort; label: string }> = [
  { value: 'NEWEST', label: 'Newest first' },
  { value: 'OLDEST', label: 'Oldest first' },
  { value: 'NAME', label: 'Name (A–Z)' },
];

export const PAGE_SIZES = [10, 25, 50];
export const SEARCH_MAX = 100;
export const SEARCH_MIN = 2;
const DEFAULTS: CustomerListParams = { q: '', kycStatus: 'all', accountStatus: 'all', branchId: 'all', sort: 'NEWEST', page: 1, pageSize: 10 };

/** The API accepts offset ≤ 10,000, so only this many pages can be browsed. */
export const maxPage = (pageSize: number) => Math.floor(MAX_OFFSET / pageSize) + 1;

/** Control characters make the API reject the search (422 INVALID_SEARCH), so drop them up front. */
// eslint-disable-next-line no-control-regex
export const cleanSearch = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, SEARCH_MAX);

// URL param name for each filter (short, shareable links).
const PARAM: Record<keyof CustomerListParams, string> = {
  q: 'q', kycStatus: 'kyc', accountStatus: 'status', branchId: 'branch', sort: 'sort', page: 'page', pageSize: 'size',
};

/** Backend field name in VALIDATION_FAILED details[] → the filter to reset. */
const FIELD_TO_FILTER: Record<string, keyof CustomerListParams> = {
  search: 'q', status: 'accountStatus', kyc_status: 'kycStatus', branch_id: 'branchId', sort: 'sort', limit: 'pageSize', offset: 'page',
};

export function filtersToReset(error: unknown): Partial<CustomerListParams> | null {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_FAILED') return null;
  const reset: Partial<CustomerListParams> = {};
  for (const d of error.details) {
    const key = d.field ? FIELD_TO_FILTER[d.field] : undefined;
    if (key) Object.assign(reset, { [key]: DEFAULTS[key] });
  }
  return Object.keys(reset).length ? reset : null;
}

const oneOf = <T extends string>(v: string | null, opts: Array<{ value: T }>, fallback: T): T =>
  opts.some((o) => o.value === v) ? (v as T) : fallback;

/** Filters live in the URL so a filtered view survives refresh and can be shared. Invalid values fall back to defaults. */
export function useCustomerFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<CustomerListParams>(() => {
    const size = Number(params.get('size'));
    const pageSize = PAGE_SIZES.includes(size) ? size : DEFAULTS.pageSize;
    const page = Number(params.get('page'));
    return {
      q: cleanSearch(params.get('q') ?? ''),
      kycStatus: oneOf(params.get('kyc'), KYC_OPTIONS, 'all'),
      accountStatus: oneOf(params.get('status'), ACCOUNT_OPTIONS, 'all'),
      branchId: params.get('branch') || 'all',
      sort: oneOf(params.get('sort'), SORT_OPTIONS, 'NEWEST'),
      page: Number.isInteger(page) && page > 0 ? Math.min(page, maxPage(pageSize)) : 1,
      pageSize,
    };
  }, [params]);

  const setFilters = useCallback(
    (next: Partial<CustomerListParams>) => {
      // Read the live URL (router's `prev` can be stale between rapid updates).
      const p = new URLSearchParams(window.location.search);
      const merged = { ...next };
      if (!('page' in next)) merged.page = 1; // any filter change except paging goes back to page 1
      for (const [key, value] of Object.entries(merged) as Array<[keyof CustomerListParams, string | number]>) {
        const isDefault = value === DEFAULTS[key] || value === '';
        isDefault ? p.delete(PARAM[key]) : p.set(PARAM[key], String(value));
      }
      setParams(p, { replace: true });
    },
    [setParams],
  );

  const reset = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);
  const isFiltered = filters.q !== '' || filters.kycStatus !== 'all' || filters.accountStatus !== 'all' || filters.branchId !== 'all';

  return { filters, setFilters, reset, isFiltered };
}

export const customerKeys = {
  all: ['customers'] as const,
  list: (p: CustomerListParams) => [...customerKeys.all, 'list', p] as const,
  stats: (branchId: string) => [...customerKeys.all, 'stats', branchId] as const,
  branches: () => [...customerKeys.all, 'branches'] as const,
};

/**
 * Every customer search is written to the backend's access log, so we never re-run one the user
 * didn't ask for: no background prefetch of the next page, and automatic retries only for
 * 503 (after Retry-After) and dropped connections. 504/500 get a manual Retry button instead.
 */
export const auditedRetry = (failureCount: number, error: unknown) => {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 503) return failureCount < 2;
  if (error.kind === 'network') return failureCount < 1;
  return false;
};
export const retryDelay = (attempt: number, error: unknown) =>
  error instanceof ApiError && error.retryAfterMs !== undefined ? Math.min(error.retryAfterMs, 15_000) : 1500 * (attempt + 1);

export function useCustomerList(params: CustomerListParams) {
  // A 1-character search is rejected by the API; the toolbar shows a hint instead of sending it.
  const enabled = params.q.trim().length !== 1;
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => customersService.list(params, signal),
    placeholderData: keepPreviousData,
    enabled,
    retry: auditedRetry,
    retryDelay,
  });
}

export const useCustomerStats = (branchId: string) =>
  useQuery({
    queryKey: customerKeys.stats(branchId),
    queryFn: ({ signal }) => customersService.stats(branchId, signal),
    placeholderData: keepPreviousData,
    retry: auditedRetry,
    retryDelay,
  });

export const useCustomerBranches = () =>
  useQuery({
    queryKey: customerKeys.branches(),
    queryFn: ({ signal }) => customersService.branches(signal),
    staleTime: 30 * 60_000,
    retry: auditedRetry,
    retryDelay,
  });
