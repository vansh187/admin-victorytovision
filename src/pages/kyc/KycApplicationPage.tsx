import { ArrowLeft, BadgeCheck, CheckCircle2, FileSearch, Lock, Mail, Phone, ShieldCheck, TriangleAlert, User } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Link, useLocation, useParams } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionBoundary } from '@/components/feedback/SectionBoundary';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { isUuid, useKycApplication, useKycStatusChange } from '@/hooks/useKyc';
import { useTopbarTitle } from '@/layouts/TopbarTitleContext';
import { cn } from '@/lib/cn';
import { formatActivityTime, formatDate, formatINR } from '@/lib/format';
import { accountLabel, applicationLabel, cibilBand, documentLabel, formatMobile, kycLabel, pretty, reviewLabel } from '@/pages/customers/labels';
import { DocumentGallery } from '@/pages/customers/profile/DocumentsTab';
import ps from '@/pages/customers/profile/Profile.module.css';
import type { KycApplication } from '@/types/kyc';
import styles from './Kyc.module.css';
import { targetLabel } from './kycLabels';

const REASON_MIN = 3;
const REASON_MAX = 500;
// eslint-disable-next-line no-control-regex
const cleanReason = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');

function Fact({ label, children }: { label: string; children: ReactNode }) {
  const empty = children === null || children === undefined || children === false || children === '';
  return (
    <div className={ps.fact}>
      <dt>{label}</dt>
      <dd>{empty ? <span className={ps.dim}>Not provided</span> : children}</dd>
    </div>
  );
}

function Verified({ at }: { at: string | null }) {
  return at ? (
    <span className={ps.small}>
      <BadgeCheck size={13} className={ps.ok} aria-hidden="true" /> Verified {formatDate(at)}
    </span>
  ) : (
    <span className={ps.unverified}>Not verified</span>
  );
}

/** The status dropdown of the API doc, as a list of choices: only the statuses the API allows for this application. */
type Notice = { ok: boolean; text: string };

const APPROVE_ROLES = ['APPROVER', 'TEAM_LEADER', 'ADMIN'];
/** Field errors from a 422 about the document lists (the field may come as "accepted_document_ids" or "body.accepted_document_ids.0"). */
const docFieldError = (err: unknown) =>
  err instanceof ApiError ? err.details.find((d) => d.field && /document_ids/.test(d.field))?.message : undefined;

/** Approve: tick every current document as checked (the API needs their ids). Rework: optionally pick documents to re-upload. */
function DocumentChecklist({
  app,
  mode,
  checked,
  onToggle,
  onAll,
  error,
}: {
  app: KycApplication;
  mode: 'approve' | 'rework';
  checked: Set<string>;
  onToggle: (id: string) => void;
  onAll: (on: boolean) => void;
  error?: string;
}) {
  const docs = app.documents;
  const allOn = docs.length > 0 && docs.every((d) => checked.has(d.documentId));
  return (
    <fieldset className={styles.checklist} aria-invalid={error ? true : undefined}>
      <legend>{mode === 'approve' ? 'Documents you checked' : 'Documents to upload again (optional)'}</legend>
      <p className={styles.checkHelp}>
        {mode === 'approve'
          ? 'Tick each document after checking it. Exactly these versions are accepted.'
          : 'Ticked documents are marked rejected with your reason, and the customer must upload a new file for each.'}
      </p>
      {docs.length === 0 ? (
        <p className={styles.checkHelp}>No documents uploaded.</p>
      ) : (
        <>
          {mode === 'approve' && docs.length > 1 && (
            <label className={cn(styles.checkRow, styles.checkAll)}>
              <input type="checkbox" checked={allOn} onChange={(e) => onAll(e.target.checked)} />
              <span>I have checked all {docs.length} documents</span>
            </label>
          )}
          {docs.map((d) => (
            <label key={d.documentId} className={styles.checkRow}>
              <input type="checkbox" checked={checked.has(d.documentId)} onChange={() => onToggle(d.documentId)} />
              <span>
                {documentLabel(String(d.category))}
                <small>
                  {d.version > 1 ? `Version ${d.version} · ` : ''}
                  {reviewLabel(d.reviewStatus).label}
                </small>
              </span>
            </label>
          ))}
        </>
      )}
      {error && (
        <span className={styles.fieldError} role="alert">
          {error}
        </span>
      )}
    </fieldset>
  );
}

function StatusAction({ app, onDone }: { app: KycApplication; onDone: (notice: Notice) => void }) {
  const mutation = useKycStatusChange(app.applicationId);
  const [choice, setChoice] = useState<string | null>(app.allowedStatuses.length === 1 ? app.allowedStatuses[0]! : null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [docError, setDocError] = useState<string | null>(null);
  const { user } = useAuth();
  const target = choice ? targetLabel(choice) : null;
  const approving = choice === 'KYC_APPROVED';
  const reworking = choice === 'KYC_REWORK';
  const canApprove = !!user?.roles.some((r) => APPROVE_ROLES.includes(String(r).toUpperCase()));
  // Only ids of the documents shown now count: after a reload a newer version has a new id and must be ticked again.
  const currentIds = app.documents.map((d) => d.documentId);
  const ticked = currentIds.filter((id) => checked.has(id));
  const approveBlocked = approving && (!canApprove || app.missing.length > 0 || app.documents.length === 0);

  if (app.allowedStatuses.length === 0) {
    return <p className={styles.readonly}>This application has left the KYC queue, so its KYC status can no longer be changed here.</p>;
  }

  const error = mutation.error;
  const apiReasonError = error instanceof ApiError ? error.fieldErrors.reason?.message : undefined;
  const apiDocError = docFieldError(error);
  // Other field messages from a 422, shown under the general error so the reviewer can see what was wrong.
  const otherDetails =
    error instanceof ApiError ? error.details.filter((d) => d.message && !(d.field && (/document_ids/.test(d.field) || /reason/.test(d.field)))) : [];

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setDocError(null);
    setConfirming(false);
  };
  const setAll = (on: boolean) => {
    setChecked(on ? new Set(currentIds) : new Set());
    setDocError(null);
    setConfirming(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!choice || !target || mutation.isPending || approveBlocked) return;
    const text = reason.trim();
    if (approving && ticked.length !== currentIds.length) {
      setDocError(`Tick all ${currentIds.length} documents once you have checked them.`);
      return;
    }
    if (target.needsReason && text.length < REASON_MIN) {
      setReasonError(`Tell the customer what to fix (at least ${REASON_MIN} characters).`);
      return;
    }
    if (text && text.length < REASON_MIN) {
      setReasonError(`A note must be at least ${REASON_MIN} characters, or leave it empty.`);
      return;
    }
    setReasonError(null);
    if (target.confirm && !confirming) {
      setConfirming(true);
      return;
    }
    mutation.mutate(
      {
        status: choice,
        reason: text || null,
        acceptedDocumentIds: approving ? ticked : undefined,
        rejectedDocumentIds: reworking ? ticked : undefined,
      },
      {
        onSuccess: () => onDone({ ok: true, text: `${app.applicationNumber}: ${target.label.toLowerCase()} done.` }),
        // 409: someone else changed it first. The page reloads (and this form resets), so report it at page level.
        onError: (err) => {
          if (err instanceof ApiError && err.status === 409) {
            onDone({ ok: false, text: `${getErrorMessage(err)} The latest details are shown: check them and try again.` });
          }
        },
        onSettled: () => setConfirming(false),
      },
    );
  };

  return (
    <form className={styles.action} onSubmit={submit} noValidate>
      <div className={styles.choices} role="radiogroup" aria-label="New KYC status">
        {app.allowedStatuses.map((s) => {
          const t = targetLabel(s);
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={choice === s}
              className={styles.choice}
              onClick={() => {
                setChoice(s);
                setConfirming(false);
                setReasonError(null);
                setChecked(new Set());
                setDocError(null);
                mutation.reset();
              }}
            >
              <span className={cn(styles.dot, styles[`dot_${t.tone}`])} aria-hidden="true" />
              <span>
                <strong>{t.label}</strong>
                {t.help && <small>{t.help}</small>}
              </span>
            </button>
          );
        })}
      </div>

      {approving && !canApprove && (
        <p className={cn(styles.result, styles.resultErr)} role="note">
          <Lock size={15} />
          <span>Approving KYC needs the Approver, Team leader or Admin role. You can send it back for rework or reject it.</span>
        </p>
      )}
      {approving && canApprove && app.missing.length > 0 && (
        <p className={cn(styles.result, styles.resultErr)} role="note">
          <TriangleAlert size={15} />
          <span>
            {app.missing.map((m) => documentLabel(String(m))).join(', ')} {app.missing.length > 1 ? 'are' : 'is'} not uploaded yet, so KYC can't be
            approved. Send it back for rework to ask the customer for {app.missing.length > 1 ? 'them' : 'it'}.
          </span>
        </p>
      )}
      {((approving && canApprove && app.missing.length === 0) || reworking) && (
        <DocumentChecklist
          app={app}
          mode={approving ? 'approve' : 'rework'}
          checked={checked}
          onToggle={toggle}
          onAll={setAll}
          error={docError ?? apiDocError}
        />
      )}

      {choice && (
        <div className={styles.field}>
          <label htmlFor="kyc-reason">{target?.needsReason ? 'Reason (shown to the customer)' : 'Note (optional)'}</label>
          <textarea
            id="kyc-reason"
            value={reason}
            maxLength={REASON_MAX}
            onChange={(e) => {
              setReason(cleanReason(e.target.value));
              setReasonError(null);
            }}
            placeholder={target?.needsReason ? 'e.g. The Aadhaar back photo is blurred. Please upload a clearer photo.' : ''}
            aria-invalid={reasonError || apiReasonError ? true : undefined}
            aria-describedby="kyc-reason-hint"
            required={target?.needsReason}
          />
          <span className={styles.hint} id="kyc-reason-hint">
            <span>{target?.needsReason ? 'Required.' : 'Saved in the application history.'}</span>
            <span className="tabular">
              {reason.length}/{REASON_MAX}
            </span>
          </span>
          {(reasonError || apiReasonError) && (
            <span className={styles.fieldError} role="alert">
              {reasonError ?? apiReasonError}
            </span>
          )}
        </div>
      )}

      {error && !apiReasonError && !apiDocError && !(error instanceof ApiError && error.status === 409) && (
        <div className={cn(styles.result, styles.resultErr)} role="alert">
          <TriangleAlert size={15} />
          <div>
            <span>{getErrorMessage(error)}</span>
            {otherDetails.length > 0 && (
              <ul className={styles.errorList}>
                {otherDetails.map((d, i) => (
                  <li key={i}>{d.message}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {confirming && target ? (
        <div className={styles.btnRow}>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={mutation.isPending}>
            Cancel
          </button>
          <button type="submit" className={cn('btn', choice === 'REJECTED' ? styles.btnDanger : 'btn-primary')} disabled={mutation.isPending} autoFocus>
            {mutation.isPending ? 'Saving…' : `Confirm: ${target.label}`}
          </button>
        </div>
      ) : (
        <button type="submit" className="btn btn-primary" disabled={!choice || mutation.isPending || approveBlocked}>
          {mutation.isPending ? 'Saving…' : target ? target.label : 'Choose a status'}
        </button>
      )}
    </form>
  );
}

function History({ app }: { app: KycApplication }) {
  if (!app.history.length) return <p className={styles.readonly}>No status changes yet.</p>;
  return (
    <ol className={styles.history}>
      {app.history.map((h, i) => (
        <li key={`${h.changedAt}-${i}`}>
          <p>
            {h.fromStatus ? `${applicationLabel(h.fromStatus).label} → ` : ''}
            <strong>{applicationLabel(h.toStatus).label}</strong>
          </p>
          <small>
            {h.changedBy === 'CUSTOMER' ? 'Customer' : h.changedBy === 'SYSTEM' ? 'System' : h.changedBy} · {formatActivityTime(h.changedAt)}
          </small>
          {h.reason && <q>{h.reason}</q>}
        </li>
      ))}
    </ol>
  );
}

function NotFound({ backTo, text }: { backTo: string; text: string }) {
  return (
    <div className={ps.notFound} role="alert">
      <span className={ps.emptyIcon}>
        <FileSearch size={24} />
      </span>
      <h2>Application not found</h2>
      <p>{text}</p>
      <Link to={backTo} className="btn btn-secondary">
        <ArrowLeft size={16} /> Back to the KYC queue
      </Link>
    </div>
  );
}

export default function KycApplicationPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const { data: app, error, isPending, isFetching, refetch } = useKycApplication(id);
  const [notice, setNotice] = useState<Notice | null>(null);
  useTopbarTitle('KYC review');

  const fromQueue = (location.state as { queueSearch?: string } | null)?.queueSearch;
  const backTo = `/kyc${fromQueue && fromQueue.startsWith('?') ? fromQueue : ''}`;
  const onStale = useCallback(() => void refetch(), [refetch]);
  useEffect(() => setNotice(null), [id]);

  const back = (
    <Link to={backTo} className={styles.back}>
      <ArrowLeft size={15} /> KYC Work Queue
    </Link>
  );

  if (!isUuid(id) || (error instanceof ApiError && (error.status === 404 || error.code === 'VALIDATION_FAILED'))) {
    return (
      <div className={styles.page}>
        {back}
        <NotFound backTo={backTo} text={error instanceof ApiError && error.fromServer ? error.message : 'This application does not exist, or the link is wrong.'} />
      </div>
    );
  }
  if (error instanceof ApiError && error.status === 403 && !error.isAccountBlocked && !app) {
    return (
      <div className={styles.page}>
        {back}
        <Card>
          <div className={styles.noAccess} role="alert">
            <span className={ps.emptyIcon}>
              <Lock size={22} />
            </span>
            <strong>No access to KYC reviews</strong>
            <span>{error.fromServer ? error.message : 'KYC reviews are available to KYC reviewers, team leaders and admins.'}</span>
          </div>
        </Card>
      </div>
    );
  }
  if (!app) {
    return (
      <div className={styles.page}>
        {back}
        {error ? (
          <Card>
            <ErrorState title="Couldn't load this application" message={getErrorMessage(error)} onRetry={() => refetch()} retrying={isFetching} />
          </Card>
        ) : (
          isPending && (
            <Card aria-hidden="true">
              <div style={{ display: 'grid', gap: 12 }}>
                {[40, 70, 55, 85, 60].map((w, i) => (
                  <span key={i} className="skeleton" style={{ height: 16, width: `${w}%` }} />
                ))}
              </div>
            </Card>
          )
        )}
      </div>
    );
  }

  const p = app.applicant;
  const status = applicationLabel(app.status);
  const acc = accountLabel(p.accountStatus);
  const kyc = kycLabel(p.kycStatus);
  const band = cibilBand(p.cibilScore);
  const check = app.aadhaarCheck;

  return (
    <div className={styles.page}>
      {back}

      <section className={styles.appHeader} aria-label="Application summary">
        <div>
          <div className={styles.appTitle}>
            <h1 className="tabular">{app.applicationNumber}</h1>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <div className={styles.appMeta}>
            {app.purpose && (
              <span>
                Purpose <strong>{pretty(app.purpose)}</strong>
              </span>
            )}
            {app.tenureMonths && (
              <span>
                Tenure <strong>{app.tenureMonths} months</strong>
              </span>
            )}
            <span>{app.submittedAt ? `Submitted ${formatActivityTime(app.submittedAt)}` : 'Not submitted yet'}</span>
          </div>
          <div className={styles.applicant}>
            <span>
              <User size={14} aria-hidden="true" />
              <strong>{p.name}</strong>
              <Link to={`/customers?q=${encodeURIComponent(p.customerId)}`} title="Find this customer">
                {p.customerId}
              </Link>
            </span>
            {p.mobile && (
              <span>
                <Phone size={14} aria-hidden="true" /> <span className="tabular">{formatMobile(p.mobile)}</span>
              </span>
            )}
            {p.email && (
              <span>
                <Mail size={14} aria-hidden="true" /> {p.email}
              </span>
            )}
            <Badge tone={kyc.tone}>{kyc.label}</Badge>
            <Badge tone={acc.tone}>{acc.label}</Badge>
            <span>
              CIBIL{' '}
              <strong className={cn('tabular', band.tone !== 'none' && ps[band.tone])}>{band.tone === 'none' ? band.label : p.cibilScore}</strong>
            </span>
          </div>
        </div>
        <div className={styles.amount}>
          <span>Requested</span>
          <strong className="tabular">{formatINR(app.requestedAmount)}</strong>
          {p.monthlyIncome !== null && <small>Income {formatINR(p.monthlyIncome)}/month</small>}
        </div>
      </section>

      {notice && (
        <p className={cn(styles.result, notice.ok ? styles.resultOk : styles.resultErr)} role={notice.ok ? 'status' : 'alert'}>
          {notice.ok ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />} {notice.text}
        </p>
      )}
      {app.statusReason && (
        <div className={ps.banner} role="note">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>
            <strong>Reason on file:</strong> {app.statusReason}
          </span>
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.main}>
          <Card title="Applicant details">
            <dl className={ps.facts}>
              <Fact label="Aadhaar">
                {p.aadhaarMasked && (
                  <>
                    <span className="tabular">{p.aadhaarMasked}</span>
                    <Verified at={p.aadhaarVerifiedAt} />
                  </>
                )}
              </Fact>
              <Fact label="PAN">
                {p.panMasked && (
                  <>
                    <span className="tabular">{p.panMasked}</span>
                    <Verified at={p.panVerifiedAt} />
                  </>
                )}
              </Fact>
              <Fact label="Date of birth">{p.dateOfBirth && formatDate(p.dateOfBirth)}</Fact>
              <Fact label="Gender">{p.gender && pretty(p.gender)}</Fact>
              <Fact label="Father / spouse name">{p.fatherOrSpouseName}</Fact>
              <Fact label="Occupation">{p.occupation}</Fact>
              <Fact label="Employment type">{p.employmentType && pretty(p.employmentType)}</Fact>
              <Fact label="Employer">{p.employerName}</Fact>
              <Fact label="Monthly income">{p.monthlyIncome !== null && <span className="tabular">{formatINR(p.monthlyIncome)}</span>}</Fact>
              <Fact label="Registered">{p.registeredAt && formatDate(p.registeredAt)}</Fact>
            </dl>
            {p.aadhaarReviewOpen && (
              <p className={ps.inlineNote} role="note">
                <TriangleAlert size={15} aria-hidden="true" />A manual Aadhaar review is waiting for staff.
              </p>
            )}
          </Card>

          <Card title="Aadhaar check" actions={check && <Badge tone={reviewLabel(check.status).tone}>{pretty(check.status)}</Badge>}>
            {check ? (
              <dl className={styles.check}>
                <Fact label="Aadhaar">{check.aadhaarMasked && <span className="tabular">{check.aadhaarMasked}</span>}</Fact>
                <Fact label="Name match">
                  {check.nameMatchScore !== null && (
                    <span className={cn(styles.score, 'tabular', check.nameMatchScore >= 0.8 ? ps.good : check.nameMatchScore >= 0.6 ? ps.fair : ps.poor)}>
                      {Math.round(check.nameMatchScore <= 1 ? check.nameMatchScore * 100 : check.nameMatchScore)}%
                    </span>
                  )}
                </Fact>
                <Fact label={check.completedAt ? 'Completed' : 'Checked'}>{formatActivityTime(check.completedAt ?? check.checkedAt)}</Fact>
              </dl>
            ) : (
              <p className={styles.readonly}>
                <ShieldCheck size={14} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> The customer has not scanned their Aadhaar QR code yet.
              </p>
            )}
          </Card>

          <Card title="Addresses">
            {app.addresses.length ? (
              <div className={ps.addresses}>
                {app.addresses.map((a, i) => {
                  const review = reviewLabel(a.verificationStatus);
                  return (
                    <div key={`${a.type}-${i}`} className={ps.address}>
                      <div className={ps.addressHead}>
                        <strong>{pretty(a.type)} address</strong>
                        <Badge tone={review.tone}>
                          {review.label}
                          {a.verificationSource ? ` · ${pretty(a.verificationSource)}` : ''}
                        </Badge>
                      </div>
                      <p>
                        {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
                        <br />
                        {[a.city, a.district && a.district !== a.city ? a.district : null, a.state].filter(Boolean).join(', ')} <span className="tabular">{a.pincode}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className={styles.readonly}>No address yet.</p>
            )}
          </Card>

          <Card title="Documents">
            <SectionBoundary title="Documents" resetKeys={[app.applicationId]}>
              <DocumentGallery documents={app.documents} missing={app.missing} onStale={onStale} large />
            </SectionBoundary>
          </Card>
        </div>

        <aside className={styles.side}>
          <Card title="Update KYC status" subtitle={`Now: ${status.label}`}>
            <StatusAction
              key={`${app.applicationId}:${app.status}:${app.allowedStatuses.join()}`}
              app={app}
              onDone={(n) => {
                setNotice(n);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </Card>
          <Card title="History">
            <History app={app} />
          </Card>
        </aside>
      </div>
    </div>
  );
}
