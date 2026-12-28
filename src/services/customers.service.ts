import { api } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { env } from '@/config/env';
import { ApiError } from '@/api/errors';
import { mockCustomerDetail, mockDocumentFile, mockDocumentList } from '@/mocks/customerProfile';
import { MAX_OFFSET, mockBranchList, mockCustomerList, mockCustomerStats } from '@/mocks/customers';
import type {
  Branch,
  BranchListDto,
  Customer,
  CustomerDetail,
  CustomerDetailDto,
  CustomerDocument,
  CustomerDocumentDto,
  CustomerDocumentList,
  CustomerDocumentListDto,
  CustomerDto,
  CustomerListDto,
  CustomerListParams,
  CustomerPage,
  CustomerStats,
  CustomerStatsDto,
} from '@/types/customer';

export { MAX_OFFSET };

const toApplication = (a: NonNullable<CustomerDto['latest_application']>) => ({
  applicationId: a.application_id,
  applicationNumber: a.application_number,
  status: a.status,
  requestedAmount: a.requested_amount ?? 0,
  tenureMonths: a.tenure_months ?? null,
  purpose: a.purpose ?? null,
  submittedAt: a.submitted_at ?? null,
});

const toCustomer = (d: CustomerDto): Customer => ({
  id: d.id,
  customerId: d.customer_id,
  name: d.full_name?.trim() || d.customer_id,
  mobile: d.mobile ?? null,
  email: d.email ?? null,
  accountStatus: d.status,
  kycStatus: d.kyc_status,
  aadhaarVerified: !!d.aadhaar_verified,
  branch: d.branch ? { id: d.branch.id, code: d.branch.code, name: d.branch.name } : null,
  cibilScore: d.cibil_score ?? null,
  activeLoans: d.active_loans ?? 0,
  outstanding: d.outstanding ?? 0,
  latestApplication: d.latest_application ? toApplication(d.latest_application) : null,
  registeredAt: d.registered_at,
});

/**
 * Only call our own document endpoint with the bearer token: a file_url that is not a relative
 * /admin/customers/... path (or is missing, as in the deployed schema today) is rebuilt from the IDs.
 */
export function documentPath(d: { file_url?: string | null }, fallback: string): string {
  const base = env.apiBaseUrl.replace(/\/$/, '');
  let url = d.file_url ?? '';
  if (base && url.startsWith(base + '/')) url = url.slice(base.length);
  return /^\/admin\/(customers|kyc\/applications)\/[^/?#]+\/documents\/[^/?#]+$/.test(url) ? url : fallback;
}

export const toDocument = (customerKey: string, d: CustomerDocumentDto, fallbackPath?: string): CustomerDocument => ({
  documentId: d.document_id,
  category: d.category,
  fileType: d.file_type,
  sizeBytes: d.size_bytes ?? 0,
  version: d.version ?? 1,
  reviewStatus: d.review_status,
  rejectionReason: d.rejection_reason ?? null,
  uploadedAt: d.uploaded_at,
  fileUrl: documentPath(d, fallbackPath ?? endpoints.customers.document(customerKey, d.document_id)),
});

const toDetail = (d: CustomerDetailDto): CustomerDetail => ({
  id: d.id,
  customerId: d.customer_id,
  name: d.full_name?.trim() || d.customer_id,
  email: d.email || null,
  mobile: d.mobile || null,
  accountStatus: d.status,
  statusReason: d.status_reason ?? null,
  signupChannel: d.signup_channel ?? null,
  emailVerifiedAt: d.email_verified_at ?? null,
  mobileVerifiedAt: d.mobile_verified_at ?? null,
  registeredAt: d.registered_at,
  branch: d.branch ? { id: d.branch.id, code: d.branch.code, name: d.branch.name } : null,
  cibilScore: d.cibil_score ?? null,
  cibilReportDate: d.cibil_report_date ?? null,
  kyc: {
    kycStatus: d.kyc?.kyc_status ?? 'NOT_STARTED',
    aadhaarMasked: d.kyc?.aadhaar_masked ?? null,
    aadhaarVerifiedAt: d.kyc?.aadhaar_verified_at ?? null,
    aadhaarReviewOpen: !!d.kyc?.aadhaar_review_open,
    panMasked: d.kyc?.pan_masked ?? null,
    panVerifiedAt: d.kyc?.pan_verified_at ?? null,
    dateOfBirth: d.kyc?.date_of_birth ?? null,
    gender: d.kyc?.gender ?? null,
    fatherOrSpouseName: d.kyc?.father_or_spouse_name ?? null,
    occupation: d.kyc?.occupation ?? null,
    employmentType: d.kyc?.employment_type ?? null,
    employerName: d.kyc?.employer_name ?? null,
    monthlyIncome: d.kyc?.monthly_income ?? null,
  },
  addresses: (d.addresses ?? []).map((a) => ({
    type: a.type,
    line1: a.line1,
    line2: a.line2 ?? null,
    landmark: a.landmark ?? null,
    city: a.city,
    district: a.district ?? null,
    state: a.state,
    pincode: a.pincode,
    verificationStatus: a.verification_status,
    verificationSource: a.verification_source ?? null,
  })),
  applications: (d.applications ?? []).map(toApplication),
  loanAccounts: (d.loan_accounts ?? []).map((l) => ({
    loanAccountNumber: l.loan_account_number,
    status: l.status,
    sanctionedLimit: l.sanctioned_limit ?? 0,
    outstanding: l.outstanding ?? 0,
    availableLimit: l.available_limit ?? 0,
    interestRatePercent: l.interest_rate_percent ?? 0,
    openedAt: l.opened_at,
    closedAt: l.closed_at ?? null,
  })),
  documents: (d.documents ?? []).map((doc) => toDocument(d.customer_id || d.id, doc)),
});

/** The only file types the documents API serves. Anything else is never rendered (an HTML blob would run in our origin). */
export const VIEWABLE_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;

/** App params → documented query string. Unset filters are omitted (the API defaults to "every"). */
export function toListQuery(p: CustomerListParams) {
  return {
    search: p.q.trim() || undefined,
    status: p.accountStatus === 'all' ? undefined : p.accountStatus,
    kyc_status: p.kycStatus === 'all' ? undefined : p.kycStatus,
    branch_id: p.branchId === 'all' ? undefined : p.branchId,
    sort: p.sort,
    limit: p.pageSize,
    offset: Math.min((p.page - 1) * p.pageSize, MAX_OFFSET),
  };
}

export const customersService = {
  /** GET /admin/customers: one page of the table. Every call is recorded in the access log. */
  async list(params: CustomerListParams, signal?: AbortSignal): Promise<CustomerPage> {
    const dto = env.mocks.customers
      ? mockCustomerList(params)
      : await api.get<CustomerListDto>(endpoints.customers.list, { query: toListQuery(params), signal });
    return {
      items: (dto.customers ?? []).map(toCustomer),
      total: dto.total ?? 0,
      limit: dto.limit ?? params.pageSize,
      offset: dto.offset ?? 0,
      searchType: dto.search_type ?? 'ALL',
    };
  },

  /** GET /admin/customers/stats: counts only, not recorded in the access log. */
  async stats(branchId: string, signal?: AbortSignal): Promise<CustomerStats> {
    const d = env.mocks.customers
      ? mockCustomerStats(branchId)
      : await api.get<CustomerStatsDto>(endpoints.customers.stats, {
          query: { branch_id: branchId === 'all' ? undefined : branchId },
          signal,
        });
    return {
      totalCustomers: d.total_customers ?? 0,
      kycVerified: d.kyc_verified ?? 0,
      kycVerifiedPercent: d.kyc_verified_percent ?? 0,
      kycPending: d.kyc_pending ?? 0,
      newThisMonth: d.new_this_month ?? 0,
      withActiveLoans: d.with_active_loans ?? 0,
    };
  },

  /** GET /admin/customers/{id}: the full profile. `id` must be the UUID. Every view is recorded in the access log. */
  async detail(id: string, signal?: AbortSignal): Promise<CustomerDetail> {
    const d = env.mocks.customers ? mockCustomerDetail(id) : await api.get<CustomerDetailDto>(endpoints.customers.detail(id), { signal });
    return toDetail(d);
  },

  /** GET /admin/customers/{customer}/documents: details of the current version of each document (KYC roles only). */
  async documents(customer: string, signal?: AbortSignal): Promise<CustomerDocumentList> {
    const d = env.mocks.customers
      ? mockDocumentList(customer)
      : await api.get<CustomerDocumentListDto>(endpoints.customers.documents(customer), { signal });
    const key = d.customer?.customer_id || customer;
    return {
      customer: { id: d.customer?.id ?? customer, customerId: d.customer?.customer_id ?? customer, name: d.customer?.full_name ?? '' },
      documents: (d.documents ?? []).map((doc) => toDocument(key, doc)),
      missing: d.missing_documents ?? [],
    };
  },

  /** GET the file itself, decrypted on the server. Every file opened is recorded. Returned with a checked content type. */
  async documentFile(doc: CustomerDocument, signal?: AbortSignal): Promise<Blob> {
    const raw = env.mocks.customers
      ? await mockDocumentFile(doc.fileUrl.split('/')[3] ?? '', doc.documentId)
      : await api.blob(doc.fileUrl, { signal, timeoutMs: 60_000 });
    const served = raw.type.split(';')[0]!.trim().toLowerCase();
    const type = (VIEWABLE_TYPES as readonly string[]).includes(served)
      ? served
      : (!served || served === 'application/octet-stream') && (VIEWABLE_TYPES as readonly string[]).includes(doc.fileType)
        ? doc.fileType
        : null;
    if (!type) throw new ApiError('This file type cannot be shown here.', { kind: 'parse', code: 'UNSUPPORTED_FILE_TYPE', fromServer: true });
    return raw.type === type ? raw : new Blob([raw], { type });
  },

  /** GET /admin/branches: active branches by name, for the branch filter. */
  async branches(signal?: AbortSignal): Promise<Branch[]> {
    const d = env.mocks.customers ? mockBranchList() : await api.get<BranchListDto>(endpoints.branches, { signal });
    return (d.branches ?? []).map((b) => ({ id: b.id, code: b.code, name: b.name }));
  },
};
