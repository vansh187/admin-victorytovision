import { ApiError } from '@/api/errors';
import type {
  CustomerAddressDto,
  CustomerDetailDto,
  CustomerDocumentDto,
  CustomerDocumentListDto,
  CustomerDto,
  CustomerKycDto,
  CustomerLoanAccountDto,
  LatestApplicationDto,
} from '@/types/customer';
import { findMockCustomer } from './customers';

/**
 * Sample customer profiles and documents in the exact shape of the documented API
 * (GET /admin/customers/{id} and /documents), derived from the same rows as the list, so a
 * profile always agrees with its row. Used while VITE_MOCK_CUSTOMERS=true.
 */

const notFound = () =>
  new ApiError('No customer found with this ID.', { kind: 'http', status: 404, code: 'CUSTOMER_NOT_FOUND', fromServer: true });

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const pick = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
const daysAfter = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString();
const seq = (c: CustomerDto) => Number(c.customer_id.slice(3)) - 1_000_000;

const CITY: Record<string, { city: string; district: string; state: string; pin: string }> = {
  BLR001: { city: 'Bengaluru', district: 'Bengaluru Urban', state: 'Karnataka', pin: '5600' },
  DEL001: { city: 'New Delhi', district: 'South Delhi', state: 'Delhi', pin: '1100' },
  HYD001: { city: 'Hyderabad', district: 'Rangareddy', state: 'Telangana', pin: '5000' },
  MUM001: { city: 'Mumbai', district: 'Mumbai Suburban', state: 'Maharashtra', pin: '4000' },
  PUN001: { city: 'Pune', district: 'Pune', state: 'Maharashtra', pin: '4110' },
};
const STREETS = ['MG Road', 'Station Road', 'Nehru Nagar', 'Gandhi Chowk', 'Lake View Colony', 'Sector 4', 'Shivaji Nagar', 'Park Street'];
const OCCUPATIONS = [
  { occupation: 'Software engineer', type: 'SALARIED', employer: 'Infosys Ltd' },
  { occupation: 'Teacher', type: 'SALARIED', employer: 'Delhi Public School' },
  { occupation: 'Shop owner', type: 'SELF_EMPLOYED', employer: null },
  { occupation: 'Accountant', type: 'SALARIED', employer: 'Tata Consultancy Services' },
  { occupation: 'Nurse', type: 'SALARIED', employer: 'Apollo Hospitals' },
  { occupation: 'Consultant', type: 'SELF_EMPLOYED', employer: null },
  { occupation: 'Sales executive', type: 'SALARIED', employer: 'HDFC Life' },
] as const;
const FATHER = ['Ramesh', 'Suresh', 'Mahesh', 'Rajendra', 'Mohan', 'Prakash', 'Ashok', 'Vijay'];
const REJECT_REASONS = ['The photo is blurred. Please upload a clearer image.', 'The document is cut off at the edges.', 'Name does not match the Aadhaar record.'];

function kycFor(c: CustomerDto, r: () => number): CustomerKycDto {
  const s = c.kyc_status;
  const started = s !== 'NOT_STARTED';
  const panDone = s === 'PENDING_REVIEW' || s === 'APPROVED' || s === 'REWORK_REQUIRED' || s === 'REJECTED';
  const job = pick(r, OCCUPATIONS);
  const dob = new Date(Date.UTC(1965 + Math.floor(r() * 38), Math.floor(r() * 12), 1 + Math.floor(r() * 28)));
  const last = c.full_name.split(' ').at(-1) ?? '';
  const verified = (d: number) => daysAfter(c.registered_at, d);
  return {
    kyc_status: s,
    aadhaar_masked: started ? `XXXX XXXX ${String(1000 + Math.floor(r() * 9000))}` : null,
    aadhaar_verified_at: c.aadhaar_verified ? verified(1 + r() * 3) : null,
    aadhaar_review_open: s === 'PENDING_REVIEW' && !c.aadhaar_verified ? true : s === 'PENDING_REVIEW' && r() < 0.3,
    pan_masked: panDone ? `${String.fromCharCode(65 + Math.floor(r() * 26))}XXXX${String(1000 + Math.floor(r() * 9000))}X` : null,
    pan_verified_at: s === 'APPROVED' ? verified(2 + r() * 4) : null,
    date_of_birth: started ? dob.toISOString().slice(0, 10) : null,
    gender: started ? (r() < 0.55 ? 'MALE' : 'FEMALE') : null,
    father_or_spouse_name: panDone ? `${pick(r, FATHER)} ${last}` : null,
    occupation: panDone ? job.occupation : null,
    employment_type: panDone ? job.type : null,
    employer_name: panDone ? job.employer : null,
    monthly_income: panDone ? Math.round((25 + r() * 175) * 1000) : null,
  };
}

function addressesFor(c: CustomerDto, r: () => number): CustomerAddressDto[] {
  if (c.kyc_status === 'NOT_STARTED') return [];
  const place = CITY[c.branch?.code ?? ''] ?? pick(r, Object.values(CITY));
  const make = (type: string, verified: boolean): CustomerAddressDto => ({
    type,
    line1: `${1 + Math.floor(r() * 220)}, ${pick(r, STREETS)}`,
    line2: r() < 0.6 ? `Flat ${100 + Math.floor(r() * 800)}` : null,
    landmark: r() < 0.5 ? `Near ${pick(r, ['City Hospital', 'Metro Station', 'Post Office', 'Hanuman Temple'])}` : null,
    city: place.city,
    district: place.district,
    state: place.state,
    pincode: `${place.pin}${String(10 + Math.floor(r() * 89))}`,
    verification_status: verified ? 'VERIFIED' : 'PENDING',
    verification_source: verified ? (type === 'PERMANENT' ? 'AADHAAR' : 'FIELD_VISIT') : null,
  });
  const ok = c.kyc_status === 'APPROVED';
  return r() < 0.4 ? [make('CURRENT', ok)] : [make('CURRENT', ok && r() < 0.8), make('PERMANENT', ok)];
}

function applicationsFor(c: CustomerDto, r: () => number): LatestApplicationDto[] {
  const out: LatestApplicationDto[] = [];
  if (c.latest_application) out.push(c.latest_application);
  const older = c.kyc_status === 'APPROVED' ? Math.floor(r() * 3) : 0;
  for (let i = 0; i < older; i++) {
    const n = seq(c);
    out.push({
      application_id: `9a1e0000-0000-4000-8${i + 1}00-${String(n).padStart(12, '0')}`,
      application_number: `VTVLA${String(20_000_000 + n * 3 + i).slice(0, 8)}`,
      status: pick(r, ['CLOSED', 'WITHDRAWN', 'EXPIRED', 'REJECTED']),
      requested_amount: Math.round((20 + r() * 300) * 1000),
      tenure_months: pick(r, [6, 12, 18, 24]),
      purpose: pick(r, ['Medical', 'Travel', 'Personal', 'Education']),
      submitted_at: daysAfter(c.registered_at, 2 + i * 40 + r() * 20),
    });
  }
  return out.sort((a, b) => Date.parse(b.submitted_at ?? '') - Date.parse(a.submitted_at ?? ''));
}

function loanAccountsFor(c: CustomerDto, r: () => number): CustomerLoanAccountDto[] {
  const out: CustomerLoanAccountDto[] = [];
  const n = seq(c);
  let left = c.outstanding;
  for (let i = 0; i < c.active_loans; i++) {
    const owed = i === c.active_loans - 1 ? left : Math.round(left / (c.active_loans - i));
    left -= owed;
    const limit = Math.ceil((owed * (1.1 + r() * 0.8)) / 5000) * 5000;
    out.push({
      loan_account_number: `VTVLN${String(30_000_000 + n * 4 + i).slice(0, 8)}`,
      status: 'ACTIVE',
      sanctioned_limit: limit,
      outstanding: owed,
      available_limit: limit - owed,
      interest_rate_percent: Math.round((13 + r() * 9) * 100) / 100,
      opened_at: daysAfter(c.registered_at, 10 + i * 60 + r() * 30),
      closed_at: null,
    });
  }
  if (c.kyc_status === 'APPROVED' && r() < 0.25) {
    const limit = Math.round((50 + r() * 150) * 1000);
    out.push({
      loan_account_number: `VTVLN${String(30_000_000 + n * 4 + 3).slice(0, 8)}`,
      status: 'CLOSED',
      sanctioned_limit: limit,
      outstanding: 0,
      available_limit: 0,
      interest_rate_percent: Math.round((14 + r() * 8) * 100) / 100,
      opened_at: daysAfter(c.registered_at, 5),
      closed_at: daysAfter(c.registered_at, 200 + r() * 200),
    });
  }
  return out.sort((a, b) => Date.parse(b.opened_at) - Date.parse(a.opened_at));
}

const CATEGORIES = ['AADHAAR_FRONT', 'AADHAAR_BACK', 'PAN_CARD', 'INCOME_PROOF'] as const;

function documentsFor(c: CustomerDto, r: () => number): { documents: CustomerDocumentDto[]; missing: string[] } {
  const s = c.kyc_status;
  const uploaded: string[] =
    s === 'NOT_STARTED' ? [] : s === 'IN_PROGRESS' ? CATEGORIES.slice(0, 1 + Math.floor(r() * 2)) : r() < 0.25 ? CATEGORIES.slice(0, 3) : [...CATEGORIES];
  const reworkOn = s === 'REWORK_REQUIRED' ? pick(r, uploaded.length ? uploaded : ['AADHAAR_FRONT']) : null;
  const n = seq(c);
  const documents = uploaded.map((category, i): CustomerDocumentDto => {
    const status = s === 'APPROVED' ? 'ACCEPTED' : s === 'REJECTED' ? 'REJECTED' : category === reworkOn ? 'REJECTED' : 'PENDING';
    const pdf = category === 'INCOME_PROOF';
    return {
      document_id: `d0c00000-0000-4000-8${i}00-${String(n).padStart(12, '0')}`,
      category,
      file_type: pdf ? 'application/pdf' : 'image/png',
      size_bytes: pdf ? 48_000 + Math.floor(r() * 400_000) : 120_000 + Math.floor(r() * 900_000),
      version: category === reworkOn ? 1 : r() < 0.15 ? 2 : 1,
      review_status: status,
      rejection_reason: status === 'REJECTED' ? pick(r, REJECT_REASONS) : null,
      uploaded_at: daysAfter(c.registered_at, 1 + i * 0.1 + r()),
      file_url: `/admin/customers/${c.customer_id}/documents/d0c00000-0000-4000-8${i}00-${String(n).padStart(12, '0')}`,
    };
  });
  return { documents, missing: CATEGORIES.filter((cat) => !uploaded.includes(cat)) };
}

/** Documents use their own seed so the profile and the documents list always agree. */
const docsOf = (c: CustomerDto) => documentsFor(c, rng(seq(c) * 104_729 + 3));

export function mockCustomerDetail(id: string): CustomerDetailDto {
  const c = findMockCustomer(id);
  if (!c || !/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const n = seq(c);
  const r = rng(n * 7919 + 17);
  const blocked = c.status === 'SUSPENDED' || c.status === 'BLOCKED' || c.status === 'CLOSED';
  return {
    id: c.id,
    customer_id: c.customer_id,
    full_name: c.full_name,
    email: c.email,
    mobile: c.mobile,
    status: c.status,
    status_reason: blocked
      ? c.status === 'CLOSED'
        ? 'Closed at the customer’s request.'
        : c.status === 'SUSPENDED'
          ? 'Repeated failed eNACH mandates. Under review by collections.'
          : 'KYC rejected: document mismatch.'
      : null,
    signup_channel: pick(r, ['ANDROID_APP', 'ANDROID_APP', 'IOS_APP', 'WEB', 'BRANCH']),
    email_verified_at: c.email && r() < 0.8 ? daysAfter(c.registered_at, 0.02) : null,
    mobile_verified_at: c.status === 'PENDING_VERIFICATION' && r() < 0.3 ? null : daysAfter(c.registered_at, 0.001),
    registered_at: c.registered_at,
    branch: c.branch,
    cibil_score: c.cibil_score,
    cibil_report_date: c.cibil_score === null ? null : daysAfter(c.registered_at, 2 + r() * 5).slice(0, 10),
    kyc: kycFor(c, r),
    addresses: addressesFor(c, r),
    applications: applicationsFor(c, r),
    loan_accounts: loanAccountsFor(c, r),
    documents: docsOf(c).documents,
  };
}

export function mockDocumentList(customer: string): CustomerDocumentListDto {
  const c = findMockCustomer(customer);
  if (!c) throw notFound();
  const { documents, missing } = docsOf(c);
  return {
    customer: { id: c.id, customer_id: c.customer_id, full_name: c.full_name },
    documents,
    missing_documents: missing,
  };
}

const LABEL: Record<string, string> = {
  AADHAAR_FRONT: 'AADHAAR · FRONT',
  AADHAAR_BACK: 'AADHAAR · BACK',
  PAN_CARD: 'INCOME TAX DEPARTMENT · PAN',
  INCOME_PROOF: 'INCOME PROOF',
};

/** A sample card image drawn on a canvas (clearly marked as sample data). */
function sampleImage(title: string, name: string, line: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 856;
  canvas.height = 540;
  const g = canvas.getContext('2d');
  if (!g) return Promise.resolve(new Blob([], { type: 'image/png' }));
  const grad = g.createLinearGradient(0, 0, 856, 540);
  grad.addColorStop(0, '#eef4ff');
  grad.addColorStop(1, '#fdf6e9');
  g.fillStyle = grad;
  g.fillRect(0, 0, 856, 540);
  g.fillStyle = '#16367f';
  g.fillRect(0, 0, 856, 84);
  g.fillStyle = '#fff';
  g.font = '600 30px system-ui, sans-serif';
  g.fillText(title, 32, 54);
  g.fillStyle = '#cfd6e4';
  g.fillRect(40, 130, 190, 230);
  g.fillStyle = '#94a3b8';
  g.beginPath();
  g.arc(135, 215, 52, 0, Math.PI * 2);
  g.fill();
  g.fillRect(70, 285, 130, 75);
  g.fillStyle = '#0f172a';
  g.font = '600 34px system-ui, sans-serif';
  g.fillText(name, 270, 175);
  g.font = '26px system-ui, sans-serif';
  g.fillStyle = '#334155';
  g.fillText(line, 270, 225);
  g.fillText('Sample document for testing', 270, 270);
  g.save();
  g.translate(428, 420);
  g.rotate(-0.12);
  g.font = '800 72px system-ui, sans-serif';
  g.fillStyle = 'rgba(220, 38, 38, 0.18)';
  g.textAlign = 'center';
  g.fillText('SAMPLE', 0, 0);
  g.restore();
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? new Blob([], { type: 'image/png' })), 'image/png'));
}

/** A one-page PDF with a line of text, built by hand (no library needed). */
function samplePdf(name: string, customerId: string): Blob {
  const esc = (s: string) => s.replace(/[\\()]/g, (ch) => `\\${ch}`).replace(/[^\x20-\x7e]/g, '');
  const text = `BT /F1 22 Tf 60 760 Td (Salary slip - SAMPLE) Tj 0 -40 Td /F1 14 Tf (${esc(name)} - ${esc(customerId)}) Tj 0 -24 Td (Sample document for testing. Not a real record.) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export async function mockDocumentFile(customer: string, documentId: string): Promise<Blob> {
  const c = findMockCustomer(customer);
  if (!c) throw notFound();
  const doc = docsOf(c).documents.find((d) => d.document_id === documentId);
  if (!doc) throw new ApiError('This document does not belong to this customer.', { kind: 'http', status: 404, code: 'DOCUMENT_NOT_FOUND', fromServer: true });
  if (doc.category === 'INCOME_PROOF') return samplePdf(c.full_name, c.customer_id);
  const kyc = mockCustomerDetail(c.id).kyc;
  const line = doc.category === 'PAN_CARD' ? (kyc.pan_masked ?? 'XXXXX0000X') : (kyc.aadhaar_masked ?? 'XXXX XXXX 0000');
  return sampleImage(LABEL[doc.category] ?? doc.category, c.full_name, line);
}
