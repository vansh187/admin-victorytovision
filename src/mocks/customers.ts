import type {
  BranchListDto,
  CustomerDto,
  CustomerListDto,
  CustomerListParams,
  CustomerSearchType,
  CustomerStatsDto,
} from '@/types/customer';

/**
 * Sample data in the exact shape of the documented Customers API, used while the endpoints
 * are not deployed (VITE_MOCK_CUSTOMERS=true). Search, filters, sort and limit/offset paging
 * follow the documented rules, so the UI behaves the same when the real API is switched on.
 */
const TOTAL = 42_318;
export const MAX_OFFSET = 10_000;

const BRANCHES = [
  { id: '7d2f6a10-0000-4000-8000-000000000001', code: 'BLR001', name: 'Bengaluru Koramangala' },
  { id: '7d2f6a10-0000-4000-8000-000000000002', code: 'DEL001', name: 'Delhi Main' },
  { id: '7d2f6a10-0000-4000-8000-000000000003', code: 'HYD001', name: 'Hyderabad Madhapur' },
  { id: '7d2f6a10-0000-4000-8000-000000000004', code: 'MUM001', name: 'Mumbai Andheri' },
  { id: '7d2f6a10-0000-4000-8000-000000000005', code: 'PUN001', name: 'Pune Baner' },
];
const BRANCH_WEIGHTS = [0.2, 0.28, 0.16, 0.24, 0.12];

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Krishna', 'Ishaan', 'Rohan', 'Ananya', 'Diya', 'Aadhya', 'Saanvi', 'Priya', 'Kavya', 'Isha', 'Meera', 'Neha', 'Pooja', 'Rahul', 'Amit', 'Suresh', 'Ramesh', 'Vikram', 'Sanjay', 'Deepak', 'Manish', 'Karthik', 'Rajesh', 'Sunita', 'Anjali', 'Lakshmi', 'Divya', 'Sneha', 'Swati', 'Nikhil', 'Harsh', 'Farhan', 'Imran', 'Ayesha', 'Zoya', 'Gurpreet', 'Simran', 'Joseph', 'Maria'];
const LAST = ['Sharma', 'Verma', 'Gupta', 'Singh', 'Kumar', 'Patel', 'Shah', 'Reddy', 'Rao', 'Nair', 'Iyer', 'Menon', 'Das', 'Banerjee', 'Chatterjee', 'Mukherjee', 'Joshi', 'Kulkarni', 'Deshpande', 'Patil', 'Mehta', 'Agarwal', 'Jain', 'Khan', 'Ahmed', 'Sheikh', 'Gill', 'Sandhu', 'Fernandes', 'Dsouza', 'Pillai', 'Bhat'];
const PURPOSES = ['Medical', 'Education', 'Home renovation', 'Business', 'Wedding', 'Travel', 'Debt consolidation'];

interface Row extends CustomerDto {
  _name: string; // lower-case name
  _digits: string; // mobile digits without +91
}

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

let rows: Row[] | null = null;

function dataset(): Row[] {
  if (rows) return rows;
  const r = rng(20250328);
  const now = Date.now();
  const span = 3 * 365 * 86_400_000;
  rows = new Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    const n = TOTAL - i; // newest first
    const first = FIRST[Math.floor(r() * FIRST.length)]!;
    const last = LAST[Math.floor(r() * LAST.length)]!;
    let pick = r();
    let branchIdx = BRANCHES.length - 1;
    for (let b = 0; b < BRANCH_WEIGHTS.length; b++) {
      if ((pick -= BRANCH_WEIGHTS[b]!) < 0) {
        branchIdx = b;
        break;
      }
    }
    const digits = `${6 + Math.floor(r() * 4)}${String(Math.floor(r() * 1e9)).padStart(9, '0')}`;
    const k = r();
    const kyc =
      i < 3000
        ? k < 0.15 ? 'NOT_STARTED' : k < 0.33 ? 'IN_PROGRESS' : k < 0.5 ? 'PENDING_REVIEW' : k < 0.56 ? 'REWORK_REQUIRED' : k < 0.59 ? 'REJECTED' : 'APPROVED'
        : k < 0.003 ? 'IN_PROGRESS' : k < 0.006 ? 'PENDING_REVIEW' : k < 0.008 ? 'REWORK_REQUIRED' : k < 0.028 ? 'REJECTED' : 'APPROVED';
    const a = r();
    const status =
      kyc === 'NOT_STARTED' || kyc === 'IN_PROGRESS' ? 'PENDING_VERIFICATION'
      : kyc === 'REJECTED' ? (a < 0.5 ? 'BLOCKED' : 'CLOSED')
      : a < 0.955 ? 'ACTIVE' : a < 0.975 ? 'SUSPENDED' : a < 0.985 ? 'BLOCKED' : 'CLOSED';
    const pulled = kyc !== 'NOT_STARTED' && kyc !== 'IN_PROGRESS' && r() > 0.05;
    const cibil = !pulled ? null : r() < 0.06 ? -1 : Math.round(560 + r() * 290);
    const loans = kyc === 'APPROVED' && status === 'ACTIVE' ? Math.floor(r() * r() * 4) : 0;
    const registered = now - Math.floor((i / TOTAL) * span + r() * 3_600_000 * 20);
    const hasApp = loans > 0 || r() < 0.45;
    const appStatus =
      loans > 0 ? 'ACCOUNT_CREATED'
      : kyc === 'NOT_STARTED' ? 'SUBMITTED'
      : kyc === 'IN_PROGRESS' ? 'KYC_PENDING'
      : kyc === 'PENDING_REVIEW' ? 'KYC_IN_REVIEW'
      : kyc === 'REWORK_REQUIRED' ? 'KYC_REWORK'
      : kyc === 'REJECTED' ? 'REJECTED'
      : (['LENDER_REVIEW', 'APPROVED', 'CLOSED', 'WITHDRAWN'] as const)[Math.floor(r() * 4)]!;
    const name = `${first} ${last}`;
    rows[i] = {
      id: `3f6c0000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      customer_id: `VTV${1_000_000 + n}`,
      full_name: name,
      mobile: `+91${digits}`,
      email: r() > 0.12 ? `${first}.${last}${n % 97}@example.com`.toLowerCase() : null,
      status,
      kyc_status: kyc,
      aadhaar_verified: kyc === 'APPROVED' || kyc === 'PENDING_REVIEW' || (kyc === 'REWORK_REQUIRED' && a < 0.5),
      branch: r() < 0.03 ? null : BRANCHES[branchIdx]!,
      cibil_score: cibil,
      active_loans: loans,
      outstanding: loans ? Math.round((25_000 + r() * 475_000) * loans) : 0,
      latest_application: hasApp
        ? {
            application_id: `9a1e0000-0000-4000-8000-${String(n).padStart(12, '0')}`,
            application_number: `VTVLA${10_000_000 + n}`,
            status: appStatus,
            requested_amount: Math.round((20 + r() * 480) * 1000),
            tenure_months: [6, 12, 18, 24, 36][Math.floor(r() * 5)]!,
            purpose: PURPOSES[Math.floor(r() * PURPOSES.length)]!,
            submitted_at: new Date(registered + 86_400_000 * (1 + r() * 20)).toISOString(),
          }
        : null,
      registered_at: new Date(registered).toISOString(),
      _name: name.toLowerCase(),
      _digits: digits,
    };
  }
  return rows;
}

const collator = new Intl.Collator('en', { sensitivity: 'base' });
let byName: Row[] | null = null;
let oldest: Row[] | null = null;

function sorted(sort: CustomerListParams['sort']): Row[] {
  const base = dataset();
  if (sort === 'NAME') return (byName ??= [...base].sort((x, y) => collator.compare(x.full_name, y.full_name)));
  if (sort === 'OLDEST') return (oldest ??= [...base].reverse());
  return base;
}

/** Mirrors the backend's documented reading of the search box. */
function readSearch(raw: string): { type: CustomerSearchType; test: (c: Row) => boolean } {
  const s = raw.trim();
  const compact = s.replace(/[\s-]/g, '').toUpperCase();
  if (!s) return { type: 'ALL', test: () => true };
  if (/^VTVLA\d{8}$/.test(compact)) return { type: 'APPLICATION_NUMBER', test: (c) => c.latest_application?.application_number === compact };
  if (/^VTV\d{7}$/.test(compact)) return { type: 'CUSTOMER_ID', test: (c) => c.customer_id === compact };
  const mobile = s.replace(/[\s-]/g, '').match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  if (mobile) return { type: 'MOBILE', test: (c) => c._digits === mobile[1] };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { type: 'EMAIL', test: (c) => c.email === s.toLowerCase() };
  const q = s.toLowerCase();
  return {
    type: 'TEXT',
    test: (c) => c._name.includes(q) || !!c.email?.includes(q) || c._digits.includes(q) || c.customer_id.toLowerCase().includes(q),
  };
}

const strip = ({ _name: _n, _digits: _d, ...dto }: Row): CustomerDto => dto;

export function mockCustomerList(p: CustomerListParams): CustomerListDto {
  const search = readSearch(p.q);
  const all = sorted(p.sort).filter(
    (c) =>
      (p.kycStatus === 'all' || c.kyc_status === p.kycStatus) &&
      (p.accountStatus === 'all' || c.status === p.accountStatus) &&
      (p.branchId === 'all' || c.branch?.id === p.branchId) &&
      search.test(c),
  );
  const limit = p.pageSize;
  const offset = Math.min((p.page - 1) * p.pageSize, MAX_OFFSET);
  return { customers: all.slice(offset, offset + limit).map(strip), total: all.length, limit, offset, search_type: search.type };
}

export function mockCustomerStats(branchId: string): CustomerStatsDto {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const since = monthStart.getTime();
  const out = { total_customers: 0, kyc_verified: 0, kyc_verified_percent: 0, kyc_pending: 0, new_this_month: 0, with_active_loans: 0 };
  for (const c of dataset()) {
    if (branchId !== 'all' && c.branch?.id !== branchId) continue;
    out.total_customers++;
    if (c.kyc_status === 'APPROVED') out.kyc_verified++;
    if (c.kyc_status === 'IN_PROGRESS' || c.kyc_status === 'PENDING_REVIEW' || c.kyc_status === 'REWORK_REQUIRED') out.kyc_pending++;
    if (Date.parse(c.registered_at) >= since) out.new_this_month++;
    if (c.active_loans > 0) out.with_active_loans++;
  }
  out.kyc_verified_percent = out.total_customers ? Math.round((out.kyc_verified / out.total_customers) * 1000) / 10 : 0;
  return out;
}

export function mockBranchList(): BranchListDto {
  return { branches: [...BRANCHES].sort((a, b) => a.name.localeCompare(b.name)) };
}

/** Sample row by UUID or customer ID (VTV1000003, any case, spaces or dashes), for the profile mocks. */
export function findMockCustomer(key: string): CustomerDto | null {
  const k = key.trim();
  let n: number | null = null;
  const uuid = k.toLowerCase().match(/^3f6c0000-0000-4000-8000-(\d{12})$/);
  if (uuid) n = Number(uuid[1]);
  const vtv = k.replace(/[\s-]/g, '').toUpperCase().match(/^VTV(\d{7})$/);
  if (vtv) n = Number(vtv[1]) - 1_000_000;
  if (n === null || n < 1 || n > TOTAL) return null;
  const row = dataset()[TOTAL - n];
  return row ? strip(row) : null;
}
