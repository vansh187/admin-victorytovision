import { Check, Clock3, IdCard, Loader2, Lock, Mail, Phone, UserRound, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/context/AuthContext';
import { useSlowFlag } from '@/hooks/useSlowFlag';
import { AUTH_FIELD_MAP } from '@/services/auth.mapper';
import {
  EMAIL_RE,
  EMPLOYEE_ID_RE,
  FULL_NAME_RE,
  friendlyFieldError,
  MOBILE_IN_RE,
  normalizeMobile,
  passwordChecks,
  passwordStrength,
  type Errors,
} from '@/lib/validation';
import type { SignupResult } from '@/types/auth';
import { FormAlert } from './FormAlert';
import styles from './Auth.module.css';

interface SignupForm {
  fullName: string;
  email: string;
  mobile: string;
  employeeId: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

const FIELD_ORDER: (keyof SignupForm)[] = ['fullName', 'email', 'mobile', 'employeeId', 'password', 'confirmPassword', 'acceptTerms'];
const STRENGTH_COLORS = ['var(--border)', '#dc2626', '#f97316', '#eab308', '#16a34a'];

function validate(v: SignupForm): Errors<SignupForm> {
  const e: Errors<SignupForm> = {};
  const name = v.fullName.trim();
  if (name.length < 2) e.fullName = 'Enter your full name';
  else if (!FULL_NAME_RE.test(name)) e.fullName = 'Use letters, spaces, dots, apostrophes or hyphens only';
  if (!EMAIL_RE.test(v.email.trim())) e.email = 'Enter a valid work email';
  if (!MOBILE_IN_RE.test(normalizeMobile(v.mobile))) e.mobile = 'Enter a valid 10-digit Indian mobile number';
  if (!EMPLOYEE_ID_RE.test(v.employeeId.trim())) e.employeeId = 'Use 2–20 letters, numbers or hyphens (e.g. EMP-017)';
  if (!passwordChecks(v.password).every((c) => c.ok)) e.password = 'Password does not meet all requirements';
  if (!v.confirmPassword) e.confirmPassword = 'Re-enter your password';
  else if (v.confirmPassword !== v.password) e.confirmPassword = 'Passwords do not match';
  if (!v.acceptTerms) e.acceptTerms = 'You must accept the terms to continue';
  return e;
}

export default function SignupPage() {
  const { signup } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);

  const [values, setValues] = useState<SignupForm>({
    fullName: '',
    email: '',
    mobile: '',
    employeeId: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
  });
  const [errors, setErrors] = useState<Errors<SignupForm>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SignupResult | null>(null);
  const slow = useSlowFlag(submitting);

  const set = <K extends keyof SignupForm>(key: K, value: SignupForm[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const focusFirstError = (errs: Errors<SignupForm>) => {
    const first = FIELD_ORDER.find((k) => errs[k]);
    if (first) formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length) return focusFirstError(errs);

    setSubmitting(true);
    try {
      const res = await signup({
        fullName: values.fullName.trim().replace(/\s+/g, ' '),
        email: values.email.trim().toLowerCase(),
        mobile: normalizeMobile(values.mobile),
        employeeId: values.employeeId.trim().toUpperCase(),
        password: values.password,
      });
      setResult(res);
    } catch (err) {
      // 422: put each server validation message under its input.
      if (err instanceof ApiError && err.details.length) {
        const fieldErrs: Errors<SignupForm> = {};
        for (const [field, d] of Object.entries(err.fieldErrors)) {
          const key = AUTH_FIELD_MAP[field] as keyof SignupForm | undefined;
          if (key) fieldErrs[key] = friendlyFieldError(key, d);
        }
        setErrors(fieldErrs);
        focusFirstError(fieldErrs);
      }
      setFormError(
        err instanceof ApiError && err.status === 409
          ? `${err.fromServer ? err.message : 'This email or employee ID is already registered.'} Try signing in instead.`
          : err instanceof ApiError && err.status === 422 && err.details.length
            ? 'Please correct the highlighted fields.'
            : getErrorMessage(err),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (result) return <SignupSubmitted result={result} />;

  const strength = passwordStrength(values.password);

  return (
    <>
      <div className={styles.head}>
        <h1>Request an account</h1>
        <p>Register as a staff member. An administrator will approve your access.</p>
      </div>

      <form ref={formRef} className={styles.form} onSubmit={onSubmit} noValidate>
        {formError && <FormAlert>{formError}</FormAlert>}

        <TextField
          label="Full name"
          icon={UserRound}
          name="fullName"
          autoComplete="name"
          placeholder="Priya Verma"
          maxLength={150}
          value={values.fullName}
          onChange={(e) => set('fullName', e.target.value)}
          error={errors.fullName}
          autoFocus
        />

        <TextField
          label="Work email"
          icon={Mail}
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@victorytovision.in"
          maxLength={254}
          value={values.email}
          onChange={(e) => set('email', e.target.value)}
          error={errors.email}
        />

        <div className={styles.row}>
          <TextField
            label="Mobile number"
            icon={Phone}
            type="tel"
            name="mobile"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="98765 43210"
            maxLength={15}
            value={values.mobile}
            onChange={(e) => set('mobile', e.target.value.replace(/[^\d+\s-]/g, ''))}
            error={errors.mobile}
          />
          <TextField
            label="Employee ID"
            icon={IdCard}
            name="employeeId"
            autoComplete="off"
            placeholder="EMP-017"
            maxLength={20}
            value={values.employeeId}
            onChange={(e) => set('employeeId', e.target.value)}
            error={errors.employeeId}
          />
        </div>

        <TextField
          label="Password"
          icon={Lock}
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          maxLength={128}
          value={values.password}
          onChange={(e) => set('password', e.target.value)}
          error={errors.password}
        />

        {values.password && (
          <div className={styles.strength} aria-live="polite">
            <div className={styles.bars}>
              {[1, 2, 3, 4].map((i) => (
                <span key={i} style={{ background: i <= strength.score ? STRENGTH_COLORS[strength.score] : undefined }} />
              ))}
            </div>
            <span className={styles.strengthLabel}>Strength: {strength.label}</span>
            <ul className={styles.checks}>
              {passwordChecks(values.password).map((c) => (
                <li key={c.label} className={c.ok ? styles.ok : undefined}>
                  {c.ok ? <Check size={13} /> : <X size={13} />} {c.label}
                </li>
              ))}
            </ul>
          </div>
        )}

        <TextField
          label="Confirm password"
          icon={Lock}
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          maxLength={128}
          value={values.confirmPassword}
          onChange={(e) => set('confirmPassword', e.target.value)}
          error={errors.confirmPassword}
        />

        <label className={styles.check}>
          <input
            type="checkbox"
            name="acceptTerms"
            checked={values.acceptTerms}
            onChange={(e) => set('acceptTerms', e.target.checked)}
            aria-invalid={errors.acceptTerms ? true : undefined}
          />
          <span>I agree to the acceptable use policy and confirm I am authorised to access customer data.</span>
        </label>
        {errors.acceptTerms && (
          <p className={styles.checkError} role="alert">
            {errors.acceptTerms}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting && <Loader2 size={18} className="spin" />}
          {submitting ? 'Submitting request…' : 'Request account'}
        </button>
        {slow && <p className={styles.slowHint}>Waking up the server, this can take up to a minute on first use…</p>}
      </form>

      <p className={styles.switch}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </>
  );
}

function SignupSubmitted({ result }: { result: SignupResult }) {
  const { user, message } = result;
  return (
    <div className={styles.done}>
      <span className={styles.doneIcon}>
        <Clock3 size={30} />
      </span>
      <h1>Request submitted</h1>
      <p>{message}</p>
      <dl className={styles.doneCard}>
        <dt>Name</dt>
        <dd>{user.name}</dd>
        <dt>Email</dt>
        <dd>{user.email}</dd>
        <dt>Employee ID</dt>
        <dd>{user.employeeId}</dd>
        <dt>Status</dt>
        <dd>Pending approval</dd>
      </dl>
      <Link to="/login" state={{ identifier: user.email }} className="btn btn-primary btn-lg btn-block">
        Back to sign in
      </Link>
    </div>
  );
}
