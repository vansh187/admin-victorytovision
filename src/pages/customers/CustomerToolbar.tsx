import { RotateCcw, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Select } from '@/components/ui/Select';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { ACCOUNT_OPTIONS, cleanSearch, KYC_OPTIONS, SEARCH_MAX, SEARCH_MIN, SORT_OPTIONS, useCustomerBranches } from '@/hooks/useCustomers';
import { cn } from '@/lib/cn';
import type { CustomerListParams, CustomerSearchType } from '@/types/customer';
import styles from './Customers.module.css';

const SEARCH_TYPE_LABEL: Partial<Record<CustomerSearchType, string>> = {
  CUSTOMER_ID: 'customer ID',
  APPLICATION_NUMBER: 'loan application number',
  MOBILE: 'mobile number',
  EMAIL: 'email address',
  TEXT: 'name, email, mobile, customer ID or loan account number',
};

interface Props {
  filters: CustomerListParams;
  onChange: (next: Partial<CustomerListParams>) => void;
  onReset: () => void;
  isFiltered: boolean;
  /** 422 INVALID_SEARCH message from the API, shown under the search box. */
  searchError?: string | null;
  /** How the API read the current search (search_type). */
  searchType?: string;
  /** Loan Applications reuses this toolbar: search, branch and sort only. */
  variant?: 'customers' | 'loans';
}

export function CustomerToolbar({ filters, onChange, onReset, isFiltered, searchError, searchType, variant = 'customers' }: Props) {
  const loans = variant === 'loans';
  const branches = useCustomerBranches();
  const [text, setText] = useState(filters.q);
  // Every search is recorded in the access log, so wait for a real pause in typing.
  const debounced = useDebouncedValue(text, 400);
  const pushed = useRef(filters.q);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const tooShort = text.trim().length > 0 && text.trim().length < SEARCH_MIN;

  // Typing → URL (debounced). Runs only when the debounced text changes: re-running whenever
  // `onChange` changed identity re-applied searches the user had just cleared.
  // A 1-character search is never sent: the API rejects it, so we keep the current results and show a hint.
  useEffect(() => {
    const q = debounced.trim();
    if (q === pushed.current || (q.length > 0 && q.length < SEARCH_MIN)) return;
    pushed.current = q;
    onChangeRef.current({ q });
  }, [debounced]);

  // URL → input, only when the change came from elsewhere (back button, reset, a shared link).
  useEffect(() => {
    if (filters.q !== pushed.current) {
      pushed.current = filters.q;
      setText(filters.q);
    }
  }, [filters.q]);

  const applyNow = () => {
    const q = text.trim();
    if (q.length > 0 && q.length < SEARCH_MIN) return;
    pushed.current = q;
    onChange({ q });
  };

  const branchOptions = [
    { value: 'all', label: 'All branches' },
    ...(branches.data ?? []).map((b) => ({ value: b.id, label: b.name })),
  ];
  // Keep a branch from a shared link selectable even before the list loads.
  if (filters.branchId !== 'all' && !branchOptions.some((o) => o.value === filters.branchId)) {
    branchOptions.push({ value: filters.branchId, label: branches.isPending ? 'Loading branch…' : 'Unknown branch' });
  }

  const typeLabel = filters.q && searchType ? SEARCH_TYPE_LABEL[searchType as CustomerSearchType] : undefined;
  const message = searchError
    ? { text: searchError, error: true }
    : tooShort
      ? { text: `Type at least ${SEARCH_MIN} characters to search.`, error: false }
      : typeLabel
        ? { text: `Searching by ${typeLabel}.`, error: false }
        : null;

  return (
    <div className={styles.toolbar}>
      <div>
        <form
          className={cn(styles.search, searchError && styles.searchInvalid)}
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            applyNow();
          }}
        >
          <Search size={17} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(cleanSearch(e.target.value))}
            placeholder={
              loans
                ? 'Search by application number, customer ID, mobile, name or email'
                : 'Search by name, customer ID, mobile, email or application number'
            }
            aria-label={loans ? 'Search loan applications' : 'Search customers'}
            aria-invalid={searchError ? true : undefined}
            aria-describedby={message ? 'customer-search-msg' : undefined}
            maxLength={SEARCH_MAX}
          />
          {text && (
            <button
              type="button"
              className={styles.clear}
              aria-label="Clear search"
              onClick={() => {
                setText('');
                pushed.current = '';
                onChange({ q: '' });
              }}
            >
              <X size={15} />
            </button>
          )}
        </form>
        {message && (
          <p id="customer-search-msg" className={cn(styles.searchMsg, message.error && styles.searchMsgError)} role={message.error ? 'alert' : undefined}>
            {message.text}
          </p>
        )}
      </div>

      <div className={styles.filterRow}>
        {!loans && (
          <>
            <Select label="KYC status" value={filters.kycStatus} onChange={(e) => onChange({ kycStatus: e.target.value as CustomerListParams['kycStatus'] })} options={KYC_OPTIONS} />
            <Select
              label="Account status"
              value={filters.accountStatus}
              onChange={(e) => onChange({ accountStatus: e.target.value as CustomerListParams['accountStatus'] })}
              options={ACCOUNT_OPTIONS}
            />
          </>
        )}
        <Select
          label="Branch"
          value={filters.branchId}
          onChange={(e) => onChange({ branchId: e.target.value })}
          options={branchOptions}
          disabled={branches.isError && !branches.data}
          title={branches.isError ? "Couldn't load branches" : undefined}
        />
        <Select label="Sort by" value={filters.sort} onChange={(e) => onChange({ sort: e.target.value as CustomerListParams['sort'] })} options={SORT_OPTIONS} />
        {isFiltered && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </div>
    </div>
  );
}
