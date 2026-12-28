import { FileText, Landmark } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { formatDate, formatINR } from '@/lib/format';
import type { CustomerLoanAccount, LatestApplication } from '@/types/customer';
import { applicationLabel, loanLabel, pretty } from '../labels';
import styles from './Profile.module.css';

interface Column {
  label: string;
  width: string;
  align?: 'right';
}

/** Fixed column widths: the table always fits the screen and turns into cards below 900px. */
function Table({ columns, children }: { columns: Column[]; children: ReactNode }) {
  return (
    <table className={styles.table}>
      <colgroup>
        {columns.map((c) => (
          <col key={c.label} style={{ width: c.width }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.label} scope="col" className={c.align === 'right' ? styles.num : undefined}>
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>{icon}</span>
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  );
}

const APP_COLUMNS: Column[] = [
  { label: 'Application', width: '24%' },
  { label: 'Purpose', width: '18%' },
  { label: 'Amount', width: '16%', align: 'right' },
  { label: 'Tenure', width: '11%' },
  { label: 'Status', width: '17%' },
  { label: 'Submitted', width: '14%' },
];

export function ApplicationsTab({ applications }: { applications: LatestApplication[] }) {
  return (
    <Card bodyClassName={styles.tableCard} title="Loan applications" subtitle={applications.length >= 50 ? 'Showing the 50 most recent' : undefined}>
      {applications.length ? (
        <Table columns={APP_COLUMNS}>
          {applications.map((a) => {
            const s = applicationLabel(a.status);
            return (
              <tr key={a.applicationId}>
                <td data-label="Application" className={styles.lead}>
                  <span className={cn(styles.ellipsis, styles.strong, 'tabular')} title={a.applicationNumber}>
                    {a.applicationNumber}
                  </span>
                </td>
                <td data-label="Purpose">
                  <span className={styles.ellipsis} title={a.purpose ?? undefined}>
                    {a.purpose ? pretty(a.purpose) : <span className={styles.dim}>Not given</span>}
                  </span>
                </td>
                <td data-label="Amount" className={cn(styles.num, 'tabular')}>
                  {formatINR(a.requestedAmount)}
                </td>
                <td data-label="Tenure">{a.tenureMonths ? `${a.tenureMonths} months` : <span className={styles.dim}>Not set</span>}</td>
                <td data-label="Status">
                  <Badge tone={s.tone}>{s.label}</Badge>
                </td>
                <td data-label="Submitted" className="tabular">
                  {a.submittedAt ? formatDate(a.submittedAt) : <span className={styles.dim}>Not submitted</span>}
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <Empty icon={<FileText size={22} />} title="No loan applications" text="Applications the customer starts in the app appear here." />
      )}
    </Card>
  );
}

const LOAN_COLUMNS: Column[] = [
  { label: 'Loan account', width: '21%' },
  { label: 'Status', width: '12%' },
  { label: 'Sanctioned', width: '15%', align: 'right' },
  { label: 'Outstanding', width: '19%', align: 'right' },
  { label: 'Available', width: '13%', align: 'right' },
  { label: 'Rate', width: '8%', align: 'right' },
  { label: 'Opened', width: '12%' },
];

function LoanRow({ l }: { l: CustomerLoanAccount }) {
  const s = loanLabel(l.status);
  const used = l.sanctionedLimit > 0 ? Math.min(100, Math.round((l.outstanding / l.sanctionedLimit) * 100)) : 0;
  return (
    <tr>
      <td data-label="Loan account" className={styles.lead}>
        <span className={cn(styles.ellipsis, styles.strong, 'tabular')} title={l.loanAccountNumber}>
          {l.loanAccountNumber}
        </span>
      </td>
      <td data-label="Status">
        <Badge tone={s.tone}>{s.label}</Badge>
      </td>
      <td data-label="Sanctioned" className={cn(styles.num, 'tabular')}>
        {formatINR(l.sanctionedLimit)}
      </td>
      <td data-label="Outstanding" className={cn(styles.num, 'tabular')}>
        <span className={styles.strong}>{formatINR(l.outstanding)}</span>
        {l.sanctionedLimit > 0 && (
          <div className={styles.bar} title={`${used}% of the limit used`} aria-hidden="true">
            <span style={{ width: `${used}%` }} />
          </div>
        )}
      </td>
      <td data-label="Available" className={cn(styles.num, 'tabular')}>
        {formatINR(l.availableLimit)}
      </td>
      <td data-label="Rate" className={cn(styles.num, 'tabular')}>
        {l.interestRatePercent.toFixed(2)}%
      </td>
      <td data-label="Opened" className="tabular">
        {formatDate(l.openedAt)}
        {l.closedAt && <span className={cn(styles.small, styles.ellipsis)}>Closed {formatDate(l.closedAt)}</span>}
      </td>
    </tr>
  );
}

export function LoansTab({ accounts }: { accounts: CustomerLoanAccount[] }) {
  return (
    <Card bodyClassName={styles.tableCard} title="Loan accounts" subtitle={accounts.length >= 50 ? 'Showing the 50 most recent' : undefined}>
      {accounts.length ? (
        <Table columns={LOAN_COLUMNS}>
          {accounts.map((l) => (
            <LoanRow key={l.loanAccountNumber} l={l} />
          ))}
        </Table>
      ) : (
        <Empty icon={<Landmark size={22} />} title="No loan accounts" text="A loan account opens when an approved application is accepted." />
      )}
    </Card>
  );
}
