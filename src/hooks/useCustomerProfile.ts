import { useQueries, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError } from '@/api/errors';
import { customersService } from '@/services/customers.service';
import type { User } from '@/types/auth';
import type { Customer, CustomerDocument, CustomerPage } from '@/types/customer';
import { auditedRetry, customerKeys, retryDelay } from './useCustomers';

/** Profiles are opened by the UUID from the list; anything else is a bad link (the API would answer 422). */
export const isCustomerUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** Roles allowed to list and open customer documents (others get 403 KYC_ROLE_REQUIRED). */
const DOCUMENT_ROLES = ['KYC_REVIEWER', 'TEAM_LEADER', 'ADMIN'];
export const canViewDocuments = (user: User | null) => !!user?.roles.some((r) => DOCUMENT_ROLES.includes(String(r).toUpperCase()));

export const profileKeys = {
  detail: (id: string) => [...customerKeys.all, 'detail', id.toLowerCase()] as const,
  documents: (id: string) => [...customerKeys.all, 'documents', id.toLowerCase()] as const,
  file: (documentId: string, version: number) => [...customerKeys.all, 'file', documentId, version] as const,
};

/** GET /admin/customers/{id}. Each view is audit-logged, so it is never prefetched or refetched on its own. */
export function useCustomerDetail(id: string) {
  return useQuery({
    queryKey: profileKeys.detail(id),
    queryFn: ({ signal }) => customersService.detail(id, signal),
    enabled: isCustomerUuid(id),
    retry: auditedRetry,
    retryDelay,
  });
}

/**
 * The row the user just clicked, from the list already in memory: the header renders from it
 * instantly while the full profile loads (no extra request).
 */
export function findListedCustomer(client: QueryClient, id: string): Customer | undefined {
  for (const [, page] of client.getQueriesData<CustomerPage>({ queryKey: [...customerKeys.all, 'list'] })) {
    const hit = page?.items.find((c) => c.id.toLowerCase() === id.toLowerCase());
    if (hit) return hit;
  }
  return undefined;
}

export function useListedCustomer(id: string) {
  const client = useQueryClient();
  const [hit] = useState(() => findListedCustomer(client, id));
  return hit;
}

export function useCustomerDocuments(customer: string, enabled: boolean) {
  return useQuery({
    queryKey: profileKeys.documents(customer),
    queryFn: ({ signal }) => customersService.documents(customer, signal),
    enabled,
    retry: auditedRetry,
    retryDelay,
  });
}

/**
 * Every document of a customer, fetched in parallel (as the API doc asks). Files are kept in memory
 * only while the documents tab is open (gcTime 0) and never refetched on their own: each open is
 * recorded. 503 DOCUMENT_STORAGE_UNAVAILABLE is retried after Retry-After.
 */
export function useDocumentFiles(documents: CustomerDocument[]) {
  return useQueries({
    queries: documents.map((doc) => ({
      queryKey: profileKeys.file(doc.documentId, doc.version),
      queryFn: ({ signal }: { signal: AbortSignal }) => customersService.documentFile(doc, signal),
      staleTime: Infinity,
      gcTime: 0,
      retry: auditedRetry,
      retryDelay,
    })),
  });
}

/** A blob: URL for a file, revoked when the file changes or the component unmounts. */
export function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

export const isApiCode = (error: unknown, ...codes: string[]) => error instanceof ApiError && !!error.code && codes.includes(error.code);
