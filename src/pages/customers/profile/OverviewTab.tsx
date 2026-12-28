import { BadgeCheck, MapPin, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { formatDate, formatINR } from '@/lib/format';
import type { CustomerAddress, CustomerDetail } from '@/types/customer';
import { kycLabel, pretty, reviewLabel } from '../labels';
import styles from './Profile.module.css';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd>{children === null || children === undefined || children === false || children === '' ? <span className={styles.dim}>Not provided</span> : children}</dd>
    </div>
  );
}

function age(dob: string): number | null {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--;
  return a;
}

function VerifiedOn({ at }: { at: string | null }) {
  return at ? (
    <span className={styles.small}>
      <BadgeCheck size={13} className={styles.ok} aria-hidden="true" /> Verified {formatDate(at)}
    </span>
  ) : (
    <span className={styles.unverified}>Not verified</span>
  );
}

function Address({ a }: { a: CustomerAddress }) {
  const review = reviewLabel(a.verificationStatus);
  const lines = [a.line1, a.line2, a.landmark].filter(Boolean).join(', ');
  const place = [a.city, a.district && a.district !== a.city ? a.district : null, a.state].filter(Boolean).join(', ');
  return (
    <div className={styles.address}>
      <div className={styles.addressHead}>
        <strong>{pretty(a.type)} address</strong>
        <Badge tone={review.tone}>
          {review.label}
          {a.verificationSource ? ` · ${pretty(a.verificationSource)}` : ''}
        </Badge>
      </div>
      <p>
        {lines}
        <br />
        {place} <span className="tabular">{a.pincode}</span>
      </p>
    </div>
  );
}

export function OverviewTab({ customer }: { customer: CustomerDetail }) {
  const k = customer.kyc;
  const status = kycLabel(String(k.kycStatus));
  const years = k.dateOfBirth ? age(k.dateOfBirth) : null;

  return (
    <div className={styles.grid2}>
      <Card title="KYC details" actions={<Badge tone={status.tone}>{status.label}</Badge>}>
        <dl className={styles.facts}>
          <Fact label="Aadhaar">
            {k.aadhaarMasked && (
              <>
                <span className="tabular">{k.aadhaarMasked}</span>
                <VerifiedOn at={k.aadhaarVerifiedAt} />
              </>
            )}
          </Fact>
          <Fact label="PAN">
            {k.panMasked && (
              <>
                <span className="tabular">{k.panMasked}</span>
                <VerifiedOn at={k.panVerifiedAt} />
              </>
            )}
          </Fact>
          <Fact label="Date of birth">
            {k.dateOfBirth && (
              <>
                {formatDate(k.dateOfBirth)}
                {years !== null && <span className={styles.small}>({years} yrs)</span>}
              </>
            )}
          </Fact>
          <Fact label="Gender">{k.gender && pretty(k.gender)}</Fact>
          <Fact label="Father / spouse name">{k.fatherOrSpouseName}</Fact>
          <Fact label="Occupation">{k.occupation}</Fact>
          <Fact label="Employment type">{k.employmentType && pretty(k.employmentType)}</Fact>
          <Fact label="Employer">{k.employerName}</Fact>
          <Fact label="Monthly income">{k.monthlyIncome !== null && <span className="tabular">{formatINR(k.monthlyIncome)}</span>}</Fact>
        </dl>
        {k.aadhaarReviewOpen && (
          <p className={styles.inlineNote} role="note">
            <TriangleAlert size={15} aria-hidden="true" />A manual Aadhaar review is waiting for staff.
          </p>
        )}
      </Card>

      <Card title="Addresses">
        {customer.addresses.length ? (
          <div className={styles.addresses}>
            {customer.addresses.map((a, i) => (
              <Address key={`${a.type}-${i}`} a={a} />
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>
              <MapPin size={22} />
            </span>
            <strong>No address yet</strong>
            <span>The customer adds an address during KYC.</span>
          </div>
        )}
      </Card>
    </div>
  );
}
