import { BadgeCheck, Building2, CalendarDays, Check, Copy, Mail, Phone, ShieldCheck, Smartphone, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';
import { formatDate, initials } from '@/lib/format';
import type { Branch, Customer, CustomerDetail } from '@/types/customer';
import { accountLabel, cibilBand, formatMobile, kycLabel, pretty } from '../labels';
import styles from './Profile.module.css';

/** What the header needs. Built from the full profile, or from the list row while the profile loads. */
export interface HeaderData {
  customerId: string;
  name: string;
  mobile: string | null;
  email: string | null;
  accountStatus: string;
  kycStatus: string;
  aadhaarVerified: boolean;
  branch: Branch | null;
  cibilScore: number | null;
  registeredAt: string;
  /** Only in the full profile. */
  detail?: Pick<CustomerDetail, 'cibilReportDate' | 'signupChannel' | 'emailVerifiedAt' | 'mobileVerifiedAt'> & { aadhaarReviewOpen: boolean };
}

export const headerFromDetail = (d: CustomerDetail): HeaderData => ({
  customerId: d.customerId,
  name: d.name,
  mobile: d.mobile,
  email: d.email,
  accountStatus: String(d.accountStatus),
  kycStatus: String(d.kyc.kycStatus),
  aadhaarVerified: !!d.kyc.aadhaarVerifiedAt,
  branch: d.branch,
  cibilScore: d.cibilScore,
  registeredAt: d.registeredAt,
  detail: {
    cibilReportDate: d.cibilReportDate,
    signupChannel: d.signupChannel,
    emailVerifiedAt: d.emailVerifiedAt,
    mobileVerifiedAt: d.mobileVerifiedAt,
    aadhaarReviewOpen: d.kyc.aadhaarReviewOpen,
  },
});

export const headerFromListed = (c: Customer): HeaderData => ({
  customerId: c.customerId,
  name: c.name,
  mobile: c.mobile,
  email: c.email,
  accountStatus: String(c.accountStatus),
  kycStatus: String(c.kycStatus),
  aadhaarVerified: c.aadhaarVerified,
  branch: c.branch,
  cibilScore: c.cibilScore,
  registeredAt: c.registeredAt,
});

const AVATAR_COLORS = ['#1d4ed8', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#0369a1', '#4d7c0f', '#c2410c'];
function avatarColor(key: string) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function CopyId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      className={styles.copy}
      aria-label={copied ? 'Customer ID copied' : 'Copy customer ID'}
      title={copied ? 'Copied' : 'Copy customer ID'}
      onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true), () => undefined)}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

/** "Verified" tick, or "Not verified" once we know (full profile only). */
function Verified({ at, known }: { at: string | null | undefined; known: boolean }) {
  if (!known) return null;
  return at ? (
    <span title={`Verified ${formatDate(at)}`}>
      <BadgeCheck size={15} className={styles.ok} aria-label="Verified" />
    </span>
  ) : (
    <span className={styles.unverified}>Not verified</span>
  );
}

export function ProfileHeader({ data }: { data: HeaderData }) {
  const kyc = kycLabel(data.kycStatus);
  const acc = accountLabel(data.accountStatus);
  const band = cibilBand(data.cibilScore);
  const d = data.detail;

  return (
    <section className={styles.header} aria-label="Customer summary">
      <div className={styles.identity}>
        <span className={styles.avatar} style={{ background: avatarColor(data.customerId) }} aria-hidden="true">
          {initials(data.name)}
        </span>
        <div className={styles.identityText}>
          <div className={styles.nameLine}>
            <h1 className={styles.name}>{data.name}</h1>
            <Badge tone={kyc.tone}>{kyc.label}</Badge>
            <Badge tone={acc.tone}>{acc.label}</Badge>
            {data.aadhaarVerified && (
              <span className={styles.chip}>
                <ShieldCheck size={13} aria-hidden="true" /> Aadhaar verified
              </span>
            )}
            {d?.aadhaarReviewOpen && (
              <span className={cn(styles.chip, styles.chipWarn)}>
                <TriangleAlert size={13} aria-hidden="true" /> Aadhaar review waiting
              </span>
            )}
          </div>
          <div className={styles.meta}>
            <span>
              <strong className="tabular">{data.customerId}</strong>
              <CopyId value={data.customerId} />
            </span>
            <span>
              <Building2 size={14} aria-hidden="true" />
              {data.branch ? (
                <span title={data.branch.code}>
                  {data.branch.name} <span className={styles.dim}>({data.branch.code})</span>
                </span>
              ) : (
                'No branch assigned'
              )}
            </span>
            <span>
              <CalendarDays size={14} aria-hidden="true" /> Joined {formatDate(data.registeredAt)}
            </span>
            {d?.signupChannel && (
              <span>
                <Smartphone size={14} aria-hidden="true" /> {pretty(d.signupChannel)}
              </span>
            )}
          </div>
          <div className={styles.contact}>
            <span>
              <Phone size={14} className={styles.contactIcon} aria-hidden="true" />
              {data.mobile ? <span className="tabular">{formatMobile(data.mobile)}</span> : <span className={styles.dim}>No mobile</span>}
              {data.mobile && <Verified at={d?.mobileVerifiedAt} known={!!d} />}
            </span>
            <span>
              <Mail size={14} className={styles.contactIcon} aria-hidden="true" />
              {data.email ? <span>{data.email}</span> : <span className={styles.dim}>No email</span>}
              {data.email && <Verified at={d?.emailVerifiedAt} known={!!d} />}
            </span>
          </div>
        </div>
      </div>

      <div className={styles.score}>
        <span className={styles.scoreLabel}>CIBIL score</span>
        {band.tone === 'none' ? (
          <span className={styles.scoreNone}>{band.label}</span>
        ) : (
          <>
            <span className={cn(styles.scoreValue, styles[band.tone], 'tabular')}>{data.cibilScore}</span>
            <span className={cn(styles.scoreBand, styles[band.tone])}>{band.label}</span>
          </>
        )}
        {d?.cibilReportDate && <span className={styles.scoreDate}>Report {formatDate(d.cibilReportDate)}</span>}
      </div>
    </section>
  );
}

export function ProfileHeaderSkeleton() {
  return (
    <section className={styles.header} aria-hidden="true">
      <div className={styles.identity}>
        <span className="skeleton" style={{ width: 56, height: 56, borderRadius: '50%' }} />
        <div className={styles.identityText}>
          <span className="skeleton" style={{ width: 220, maxWidth: '100%', height: 22 }} />
          <span className="skeleton" style={{ width: 320, maxWidth: '100%', height: 14 }} />
          <span className="skeleton" style={{ width: 260, maxWidth: '100%', height: 14 }} />
        </div>
      </div>
      <div className={styles.score}>
        <span className="skeleton" style={{ width: 90, height: 12 }} />
        <span className="skeleton" style={{ width: 70, height: 32 }} />
      </div>
    </section>
  );
}
