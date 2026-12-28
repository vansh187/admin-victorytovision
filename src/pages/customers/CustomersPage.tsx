import { Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { preloadRoute } from '@/routes/pages';
import { ApiError } from '@/api/errors';
import { SectionBoundary } from '@/components/feedback/SectionBoundary';
import { Card } from '@/components/ui/Card';
import { env } from '@/config/env';
import { useTopbarTitle } from '@/layouts/TopbarTitleContext';
import { filtersToReset, useCustomerFilters, useCustomerList } from '@/hooks/useCustomers';
import { CustomerStats } from './CustomerStats';
import { CustomerTable } from './CustomerTable';
import { CustomerToolbar } from './CustomerToolbar';
import styles from './Customers.module.css';

export default function CustomersPage() {
  const { filters, setFilters, reset, isFiltered } = useCustomerFilters();
  const list = useCustomerList(filters);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  useTopbarTitle('Customers', env.mocks.customers ? 'Sample data' : undefined);
  // Load the profile screen's code ahead of time so opening a customer is instant (code only, no data request).
  useEffect(() => preloadRoute('/customers/:id'), []);

  const { error } = list;
  const searchError = error instanceof ApiError && error.code === 'INVALID_SEARCH' ? error.message : undefined;

  // 422 VALIDATION_FAILED names the bad filter(s) in details[].field: put just those back to their defaults.
  useEffect(() => {
    const fix = filtersToReset(error);
    if (!fix) return;
    setResetNotice('Some filters were not valid and have been reset.');
    setFilters(fix);
  }, [error, setFilters]);

  // Sections reset their error boundaries whenever the filters change.
  const resetKeys = [filters.q, filters.kycStatus, filters.accountStatus, filters.branchId, filters.sort, filters.page, filters.pageSize];

  return (
    <div className={styles.page}>
      <SectionBoundary title="Customer stats" resetKeys={[filters.branchId]}>
        <CustomerStats branchId={filters.branchId} />
      </SectionBoundary>

      <SectionBoundary title="Customer list" resetKeys={resetKeys}>
        <Card bodyClassName={styles.listBody}>
          <CustomerToolbar
            filters={filters}
            onChange={(next) => {
              setResetNotice(null);
              setFilters(next);
            }}
            onReset={() => {
              setResetNotice(null);
              reset();
            }}
            isFiltered={isFiltered}
            searchError={searchError}
            searchType={list.data?.searchType}
          />
          {resetNotice && (
            <p className={styles.notice} role="status">
              <Info size={14} aria-hidden="true" /> {resetNotice}
            </p>
          )}
          <CustomerTable filters={filters} onChange={setFilters} onReset={reset} isFiltered={isFiltered} list={list} />
        </Card>
      </SectionBoundary>
    </div>
  );
}
