import { env } from '@/config/env';
import { useDashboardFilters } from '@/hooks/useDashboard';
import { DashboardFilterBar } from './DashboardFilterBar';
import { SectionBoundary } from '@/components/feedback/SectionBoundary';
import { DisbursementsCard } from './widgets/DisbursementsCard';
import { KpiGrid } from './widgets/KpiGrid';
import { KycQueueCard } from './widgets/KycQueueCard';
import { LoanApplicationsCard } from './widgets/LoanApplicationsCard';
import styles from './Dashboard.module.css';

export default function DashboardPage() {
  const [filters, setFilters] = useDashboardFilters();
  // Boundaries reset automatically when filters change.
  const resetKeys = [filters.range, filters.branchId];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>
            Admin CRM Dashboard
            {env.mocks.dashboard && (
              <span className={styles.sampleBadge} title="Dashboard APIs are not live yet. Figures are sample data.">
                Sample data
              </span>
            )}
          </h1>
          <p>Overview of customers, applications, disbursements and revenue</p>
        </div>
        <DashboardFilterBar filters={filters} onChange={setFilters} />
      </header>

      <SectionBoundary title="Key metrics" resetKeys={resetKeys}>
        <KpiGrid filters={filters} />
      </SectionBoundary>

      <div className={styles.chartsRow}>
        <SectionBoundary title="Loan Applications" resetKeys={resetKeys}>
          <LoanApplicationsCard filters={filters} />
        </SectionBoundary>
        <SectionBoundary title="Disbursements" resetKeys={resetKeys}>
          <DisbursementsCard filters={filters} />
        </SectionBoundary>
      </div>

      <SectionBoundary title="KYC Work Queue" resetKeys={resetKeys}>
        <KycQueueCard branchFiltered={filters.branchId !== 'all'} />
      </SectionBoundary>
    </div>
  );
}
