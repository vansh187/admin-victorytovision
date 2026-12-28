import { CheckCircle2 } from 'lucide-react';
import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { Logo } from '@/components/ui/Logo';
import styles from './AuthLayout.module.css';

const HIGHLIGHTS = [
  'Real-time view of customers, KYC and loan pipeline',
  'Disbursements, repayments and eNACH in one place',
  'Role-based access with a full audit trail',
];

export function AuthLayout() {
  return (
    <div className={styles.page}>
      <aside className={styles.brandPanel}>
        <Logo />
        <div className={styles.pitch}>
          <h1>Lending operations, under one roof.</h1>
          <p>Sign in to manage customers, applications, disbursements and collections across every branch.</p>
          <ul>
            {HIGHLIGHTS.map((h) => (
              <li key={h}>
                <CheckCircle2 size={18} aria-hidden="true" />
                {h}
              </li>
            ))}
          </ul>
        </div>
        <p className={styles.credit}>© {new Date().getFullYear()} Victory to Vision · Prepared by Webnest Studio</p>
        <svg className={styles.wave} viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 120 C 150 60, 300 180, 600 90 L600 200 L0 200 Z" fill="rgba(59,130,246,0.14)" />
          <path d="M0 160 C 200 110, 380 200, 600 140 L600 200 L0 200 Z" fill="rgba(59,130,246,0.2)" />
        </svg>
      </aside>

      <main className={styles.formPanel}>
        <div className={styles.mobileLogo}>
          <Logo variant="dark" />
        </div>
        <div className={styles.formWrap}>
          <ErrorBoundary name="auth">
            <Suspense fallback={<FormSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div style={{ display: 'grid', gap: 14 }} aria-busy="true">
      <span className="skeleton" style={{ height: 30, width: '60%' }} />
      <span className="skeleton" style={{ height: 16, width: '85%' }} />
      <span className="skeleton" style={{ height: 44, marginTop: 14 }} />
      <span className="skeleton" style={{ height: 44 }} />
      <span className="skeleton" style={{ height: 46, marginTop: 8 }} />
    </div>
  );
}
