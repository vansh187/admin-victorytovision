// Shapes follow docs: "Admin portal: Customers page API" (GET /admin/customers, /stats, /branches).

export type CustomerAccountStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'BLOCKED' | 'CLOSED';
export type CustomerKycStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'PENDING_REVIEW' | 'REWORK_REQUIRED' | 'APPROVED' | 'REJECTED';
export type CustomerSort = 'NEWEST' | 'OLDEST' | 'NAME';
/** How the backend read the search box. */
export type CustomerSearchType = 'CUSTOMER_ID' | 'APPLICATION_NUMBER' | 'MOBILE' | 'EMAIL' | 'TEXT' | 'ALL';

export interface Branch {
  id: string;
  code: string;
  name: string;
}

export interface LatestApplication {
  applicationId: string;
  applicationNumber: string;
  status: string;
  requestedAmount: number; // whole rupees
  tenureMonths: number | null;
  purpose: string | null;
  submittedAt: string | null;
}

/** App-side model (camelCase). */
export interface Customer {
  /** UUID: use this (not customerId) to open the profile. */
  id: string;
  /** Human ID, e.g. VTV1000003 */
  customerId: string;
  name: string;
  mobile: string | null;
  email: string | null;
  accountStatus: CustomerAccountStatus | string;
  kycStatus: CustomerKycStatus | string;
  aadhaarVerified: boolean;
  branch: Branch | null;
  /** null = no report pulled yet; -1 = bureau found no credit history. */
  cibilScore: number | null;
  activeLoans: number;
  outstanding: number; // whole rupees
  latestApplication: LatestApplication | null;
  registeredAt: string;
}

export interface CustomerListParams {
  q: string;
  kycStatus: CustomerKycStatus | 'all';
  accountStatus: CustomerAccountStatus | 'all';
  branchId: string; // 'all' or a branch id
  sort: CustomerSort;
  page: number; // 1-based; converted to offset for the API
  pageSize: number; // sent as limit
}

export interface CustomerPage {
  items: Customer[];
  total: number;
  limit: number;
  offset: number;
  searchType: CustomerSearchType | string;
}

export interface CustomerStats {
  totalCustomers: number;
  kycVerified: number;
  kycVerifiedPercent: number;
  kycPending: number;
  newThisMonth: number;
  withActiveLoans: number;
}

// ---- Backend DTOs (snake_case, exactly as documented) ----

export interface BranchDto {
  id: string;
  code: string;
  name: string;
}

export interface LatestApplicationDto {
  application_id: string;
  application_number: string;
  status: string;
  requested_amount: number;
  tenure_months: number | null;
  purpose: string | null;
  submitted_at: string | null;
}

export interface CustomerDto {
  id: string;
  customer_id: string;
  full_name: string;
  mobile: string | null;
  email: string | null;
  status: string;
  kyc_status: string;
  aadhaar_verified: boolean;
  branch: BranchDto | null;
  cibil_score: number | null;
  active_loans: number;
  outstanding: number;
  latest_application: LatestApplicationDto | null;
  registered_at: string;
}

export interface CustomerListDto {
  customers: CustomerDto[];
  total: number;
  limit: number;
  offset: number;
  search_type: string;
}

export interface CustomerStatsDto {
  total_customers: number;
  kyc_verified: number;
  kyc_verified_percent: number;
  kyc_pending: number;
  new_this_month: number;
  with_active_loans: number;
}

export interface BranchListDto {
  branches: BranchDto[];
}

// ---- Customer profile: GET /admin/customers/{id} ----

export type DocumentCategory = 'AADHAAR_FRONT' | 'AADHAAR_BACK' | 'PAN_CARD' | 'INCOME_PROOF';

export interface CustomerKyc {
  kycStatus: CustomerKycStatus | string;
  aadhaarMasked: string | null;
  aadhaarVerifiedAt: string | null;
  /** A manual Aadhaar review is waiting for staff. */
  aadhaarReviewOpen: boolean;
  panMasked: string | null;
  panVerifiedAt: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  fatherOrSpouseName: string | null;
  occupation: string | null;
  employmentType: string | null;
  employerName: string | null;
  monthlyIncome: number | null; // whole rupees
}

export interface CustomerAddress {
  type: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  district: string | null;
  state: string;
  pincode: string;
  verificationStatus: string;
  verificationSource: string | null;
}

export interface CustomerLoanAccount {
  loanAccountNumber: string;
  status: string;
  sanctionedLimit: number;
  outstanding: number;
  availableLimit: number;
  interestRatePercent: number;
  openedAt: string;
  closedAt: string | null;
}

export interface CustomerDocument {
  documentId: string;
  category: DocumentCategory | string;
  fileType: string;
  sizeBytes: number;
  version: number;
  reviewStatus: string;
  rejectionReason: string | null;
  uploadedAt: string;
  /** Path relative to the API base URL. */
  fileUrl: string;
}

export interface CustomerDetail {
  id: string;
  customerId: string;
  name: string;
  email: string | null;
  mobile: string | null;
  accountStatus: CustomerAccountStatus | string;
  statusReason: string | null;
  signupChannel: string | null;
  emailVerifiedAt: string | null;
  mobileVerifiedAt: string | null;
  registeredAt: string;
  branch: Branch | null;
  cibilScore: number | null;
  cibilReportDate: string | null;
  kyc: CustomerKyc;
  addresses: CustomerAddress[];
  applications: LatestApplication[];
  loanAccounts: CustomerLoanAccount[];
  documents: CustomerDocument[];
}

export interface CustomerDocumentList {
  customer: { id: string; customerId: string; name: string };
  documents: CustomerDocument[];
  missing: Array<DocumentCategory | string>;
}

export interface CustomerKycDto {
  kyc_status: string;
  aadhaar_masked: string | null;
  aadhaar_verified_at: string | null;
  aadhaar_review_open: boolean;
  pan_masked: string | null;
  pan_verified_at: string | null;
  date_of_birth: string | null;
  gender: string | null;
  father_or_spouse_name: string | null;
  occupation: string | null;
  employment_type: string | null;
  employer_name: string | null;
  monthly_income: number | null;
}

export interface CustomerAddressDto {
  type: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  district: string | null;
  state: string;
  pincode: string;
  verification_status: string;
  verification_source: string | null;
}

export interface CustomerLoanAccountDto {
  loan_account_number: string;
  status: string;
  sanctioned_limit: number;
  outstanding: number;
  available_limit: number;
  interest_rate_percent: number;
  opened_at: string;
  closed_at: string | null;
}

export interface CustomerDocumentDto {
  document_id: string;
  category: string;
  file_type: string;
  size_bytes: number;
  version: number;
  review_status: string;
  rejection_reason: string | null;
  uploaded_at: string;
  /** In the doc; not yet in the deployed schema, so the path is rebuilt when it is missing. */
  file_url?: string | null;
}

export interface CustomerDetailDto {
  id: string;
  customer_id: string;
  full_name: string;
  email: string | null;
  mobile: string | null;
  status: string;
  status_reason: string | null;
  signup_channel: string | null;
  email_verified_at: string | null;
  mobile_verified_at: string | null;
  registered_at: string;
  branch: BranchDto | null;
  cibil_score: number | null;
  cibil_report_date: string | null;
  kyc: CustomerKycDto;
  addresses: CustomerAddressDto[];
  applications: LatestApplicationDto[];
  loan_accounts: CustomerLoanAccountDto[];
  documents: CustomerDocumentDto[];
}

export interface CustomerDocumentListDto {
  customer: { id: string; customer_id: string; full_name: string };
  documents: CustomerDocumentDto[];
  missing_documents: string[];
}
