import type { CustomerAddress, CustomerAddressDto, CustomerDocument } from './customer';

/** Statuses an application can have while it is in the KYC queue (GET /admin/kyc/queue). */
export type KycQueueStatus = 'SUBMITTED' | 'KYC_IN_REVIEW' | 'KYC_REWORK';
/** What staff can move an application to (PATCH .../status); the API lists the allowed ones per application. */
export type KycTargetStatus = 'KYC_IN_REVIEW' | 'KYC_APPROVED' | 'KYC_REWORK' | 'REJECTED';

export interface KycQueueItem {
  /** UUID, for /admin/kyc/applications/{application_id} */
  applicationId: string;
  applicationNumber: string;
  status: KycQueueStatus | string;
  allowedStatuses: Array<KycTargetStatus | string>;
  requestedAmount: number; // whole rupees
  tenureMonths: number | null;
  purpose: string | null;
  submittedAt: string | null;
  statusChangedAt: string;
  reviewerName: string | null;
  /** How many of the 4 required documents are uploaded. */
  documentsUploaded: number;
  applicant: { userId: string; customerId: string; name: string; mobile: string | null; aadhaarVerified: boolean };
}

export interface KycQueue {
  total: number;
  items: KycQueueItem[];
  counts: Partial<Record<KycQueueStatus, number>>;
  limit: number;
  offset: number;
}

export interface KycQueueParams {
  status: KycQueueStatus | 'all';
  page: number;
  pageSize: number;
}

export interface KycHistoryEntry {
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  /** CUSTOMER, SYSTEM, or the staff member's name */
  changedBy: string;
  changedAt: string;
}

export interface KycApplication {
  applicationId: string;
  applicationNumber: string;
  status: string;
  allowedStatuses: Array<KycTargetStatus | string>;
  statusReason: string | null;
  requestedAmount: number;
  tenureMonths: number | null;
  purpose: string | null;
  submittedAt: string | null;
  applicant: {
    userId: string;
    customerId: string;
    name: string;
    email: string | null;
    mobile: string | null;
    accountStatus: string;
    registeredAt: string;
    kycStatus: string;
    dateOfBirth: string | null;
    gender: string | null;
    fatherOrSpouseName: string | null;
    aadhaarMasked: string | null;
    aadhaarVerifiedAt: string | null;
    aadhaarReviewOpen: boolean;
    panMasked: string | null;
    panVerifiedAt: string | null;
    occupation: string | null;
    employmentType: string | null;
    employerName: string | null;
    monthlyIncome: number | null;
    cibilScore: number | null;
  };
  aadhaarCheck: { status: string; aadhaarMasked: string | null; nameMatchScore: number | null; checkedAt: string; completedAt: string | null } | null;
  addresses: CustomerAddress[];
  documents: CustomerDocument[];
  missing: string[];
  history: KycHistoryEntry[];
}

export interface KycStatusChange {
  status: KycTargetStatus | string;
  reason?: string | null;
  /** KYC_APPROVED only, and required there: the current document_id of every required document the reviewer checked. */
  acceptedDocumentIds?: string[];
  /** KYC_REWORK only, optional: documents the customer must upload again (marked REJECTED with the reason). */
  rejectedDocumentIds?: string[];
}

// ---- Backend DTOs (snake_case, as in the deployed OpenAPI schema) ----

export interface KycQueueItemDto {
  application_id: string;
  application_number: string;
  status: string;
  allowed_statuses: string[];
  requested_amount: number;
  tenure_months: number | null;
  purpose: string | null;
  submitted_at: string | null;
  status_changed_at: string;
  reviewer_name: string | null;
  documents_uploaded: number;
  applicant: { user_id: string; customer_id: string; full_name: string; mobile: string | null; aadhaar_verified: boolean };
}

export interface KycQueueDto {
  applications: KycQueueItemDto[];
  total: number;
  counts: Record<string, number>;
  limit: number;
  offset: number;
}

export interface KycApplicationDto {
  application_id: string;
  application_number: string;
  status: string;
  allowed_statuses: string[];
  status_reason: string | null;
  requested_amount: number;
  tenure_months: number | null;
  purpose: string | null;
  submitted_at: string | null;
  applicant: {
    user_id: string;
    customer_id: string;
    full_name: string;
    email: string | null;
    mobile: string | null;
    account_status: string;
    registered_at: string;
    kyc_status: string;
    date_of_birth: string | null;
    gender: string | null;
    father_or_spouse_name: string | null;
    aadhaar_masked: string | null;
    aadhaar_verified_at: string | null;
    aadhaar_review_open: boolean;
    pan_masked: string | null;
    pan_verified_at: string | null;
    occupation: string | null;
    employment_type: string | null;
    employer_name: string | null;
    monthly_income: number | null;
    cibil_score: number | null;
  };
  aadhaar_check: { status: string; aadhaar_masked: string | null; name_match_score: number | null; checked_at: string; completed_at: string | null } | null;
  addresses: CustomerAddressDto[];
  documents: Array<{
    document_id: string;
    category: string;
    file_type: string;
    size_bytes: number;
    version: number;
    review_status: string;
    uploaded_at: string;
    file_url?: string | null;
  }>;
  missing_documents: string[];
  history: Array<{ from_status: string | null; to_status: string; reason: string | null; changed_by: string; changed_at: string }>;
}

export interface KycStatusChangeDto {
  application_id: string;
  application_number: string;
  from_status: string;
  status: string;
  allowed_statuses: string[];
  changed_at: string;
}
