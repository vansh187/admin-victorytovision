import { api } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { env } from '@/config/env';
import { mockKycQueue } from '@/mocks/dashboard';
import type {
  KycApplication,
  KycApplicationDto,
  KycQueue,
  KycQueueDto,
  KycQueueItemDto,
  KycQueueParams,
  KycStatusChange,
  KycStatusChangeDto,
} from '@/types/kyc';
import { toDocument } from './customers.service';

/** The API pages up to offset 10,000. */
export const KYC_MAX_OFFSET = 10_000;

const toItem = (a: KycQueueItemDto) => ({
  applicationId: a.application_id,
  applicationNumber: a.application_number,
  status: a.status,
  allowedStatuses: a.allowed_statuses ?? [],
  requestedAmount: a.requested_amount ?? 0,
  tenureMonths: a.tenure_months ?? null,
  purpose: a.purpose ?? null,
  submittedAt: a.submitted_at ?? null,
  statusChangedAt: a.status_changed_at,
  reviewerName: a.reviewer_name ?? null,
  documentsUploaded: a.documents_uploaded ?? 0,
  applicant: {
    userId: a.applicant?.user_id ?? '',
    customerId: a.applicant?.customer_id ?? '',
    name: a.applicant?.full_name?.trim() || a.applicant?.customer_id || 'Unknown applicant',
    mobile: a.applicant?.mobile ?? null,
    aadhaarVerified: !!a.applicant?.aadhaar_verified,
  },
});

const toApplication = (d: KycApplicationDto): KycApplication => {
  const p = d.applicant;
  return {
    applicationId: d.application_id,
    applicationNumber: d.application_number,
    status: d.status,
    allowedStatuses: d.allowed_statuses ?? [],
    statusReason: d.status_reason ?? null,
    requestedAmount: d.requested_amount ?? 0,
    tenureMonths: d.tenure_months ?? null,
    purpose: d.purpose ?? null,
    submittedAt: d.submitted_at ?? null,
    applicant: {
      userId: p?.user_id ?? '',
      customerId: p?.customer_id ?? '',
      name: p?.full_name?.trim() || p?.customer_id || 'Unknown applicant',
      email: p?.email || null,
      mobile: p?.mobile || null,
      accountStatus: p?.account_status ?? '',
      registeredAt: p?.registered_at ?? '',
      kycStatus: p?.kyc_status ?? '',
      dateOfBirth: p?.date_of_birth ?? null,
      gender: p?.gender ?? null,
      fatherOrSpouseName: p?.father_or_spouse_name ?? null,
      aadhaarMasked: p?.aadhaar_masked ?? null,
      aadhaarVerifiedAt: p?.aadhaar_verified_at ?? null,
      aadhaarReviewOpen: !!p?.aadhaar_review_open,
      panMasked: p?.pan_masked ?? null,
      panVerifiedAt: p?.pan_verified_at ?? null,
      occupation: p?.occupation ?? null,
      employmentType: p?.employment_type ?? null,
      employerName: p?.employer_name ?? null,
      monthlyIncome: p?.monthly_income ?? null,
      cibilScore: p?.cibil_score ?? null,
    },
    aadhaarCheck: d.aadhaar_check
      ? {
          status: d.aadhaar_check.status,
          aadhaarMasked: d.aadhaar_check.aadhaar_masked ?? null,
          nameMatchScore: d.aadhaar_check.name_match_score ?? null,
          checkedAt: d.aadhaar_check.checked_at,
          completedAt: d.aadhaar_check.completed_at ?? null,
        }
      : null,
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
    documents: (d.documents ?? []).map((doc) =>
      toDocument(
        p?.customer_id ?? '',
        { ...doc, rejection_reason: null },
        endpoints.kyc.document(d.application_id, doc.document_id),
      ),
    ),
    missing: d.missing_documents ?? [],
    history: (d.history ?? []).map((h) => ({
      fromStatus: h.from_status ?? null,
      toStatus: h.to_status,
      reason: h.reason ?? null,
      changedBy: h.changed_by,
      changedAt: h.changed_at,
    })),
  };
};

export const kycService = {
  /** GET /admin/kyc/queue: applications waiting for a KYC check, oldest first, with counts per status. */
  async queue(p: KycQueueParams, signal?: AbortSignal): Promise<KycQueue> {
    const d: KycQueueDto = env.mocks.kycQueue
      ? mockKycQueue(p.pageSize)
      : await api.get<KycQueueDto>(endpoints.kyc.queue, {
          query: {
            status: p.status === 'all' ? undefined : [p.status],
            limit: p.pageSize,
            offset: Math.min((p.page - 1) * p.pageSize, KYC_MAX_OFFSET),
          },
          signal,
        });
    return {
      total: d.total ?? 0,
      counts: d.counts ?? {},
      items: (d.applications ?? []).map(toItem),
      limit: d.limit ?? p.pageSize,
      offset: d.offset ?? 0,
    };
  },

  /** GET /admin/kyc/applications/{id}: everything needed to verify one application's KYC. */
  async application(id: string, signal?: AbortSignal): Promise<KycApplication> {
    return toApplication(await api.get<KycApplicationDto>(endpoints.kyc.application(id), { signal }));
  },

  /** PATCH /admin/kyc/applications/{id}/status. A reason is required for KYC_REWORK and REJECTED. */
  async changeStatus(id: string, change: KycStatusChange): Promise<KycStatusChangeDto> {
    const reason = change.reason?.trim();
    // The API rejects unknown fields and document ids sent with the wrong status, so only send what applies.
    const body: Record<string, unknown> = { status: change.status, reason: reason ? reason : null };
    if (change.status === 'KYC_APPROVED') body.accepted_document_ids = change.acceptedDocumentIds ?? [];
    if (change.status === 'KYC_REWORK' && change.rejectedDocumentIds?.length) body.rejected_document_ids = change.rejectedDocumentIds;
    return api.patch<KycStatusChangeDto>(endpoints.kyc.status(id), body);
  },
};
