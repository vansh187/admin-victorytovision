import { useQueryClient } from '@tanstack/react-query';
import { Check, IdCard, Loader2, Lock, Mail, Phone, UserRound, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/context/AuthContext';
import { prefetchDashboard } from '@/hooks/useDashboard';
import {
  EMAIL_RE,
  EMPLOYEE_ID_RE,
  normalizePhone,
  PHONE_IN_RE,
  passwordChecks,
  passwordStrength,
  type Errors,
} from '@/lib/validation';
import { FormAlert } from './FormAlert';
import styles from './Auth.module.css';

interface SignupForm {
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

const FIELD_ORDER: (keyof SignupForm)[] = ['fullName', 'email', 'phone', 'employeeId', 'password', 'confirmPassword', 'acceptTerms'];
const STRENGTH_COLORS = ['var(--border)', '#dc2626', '#f97316', '#eab308', '#16a34a'];

function validate(v: SignupForm): Errors<SignupForm> {
  const e: Errors<SignupForm> = {};
  if (v.fullName.trim().length < 2) e.fullName = 'Enter your full name';
  if (!EMAIL_RE.test(v.email.trim())) e.email = 'Enter a valid work email';
  if (!PHONE_IN_RE.test(normalizePhone(v.phone))) e.phone = 'Enter a valid 10-digit mobile number';
  if (!EMPLOYEE_ID_RE.test(v.employeeId.trim())) e.employeeId = 'Enter a valid employee ID (e.g. EMP-017)';
  if (!passwordChecks(v.password).every((c) => c.ok)) e.password = 'Password does not meet all requirements';
  if (!v.confirmPassword) e.confirmPassword = 'Re-enter your password';
  else if (v.confirmPassword !== v.password) e.confirmPassword = 'Passwords do not match';
  if (!v.acceptTerms) e.acceptTerms = 'You must accept the terms to continue';
  return e;
}

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);

  const [values, setValues] = useState<SignupForm>({
    fullName: '',
    email: '',
    phone: '',
    employeeId: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
  });
  const [errors, setErrors] = useState<Errors<SignupForm>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      await signup({
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        phone: normalizePhone(values.phone),
        employeeId: values.employeeId.trim().toUpperCase(),
        password: values.password,
      });
      prefetchDashboard(queryClient);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        const fieldErrs = err.fieldErrors as Errors<SignupForm>;
        setErrors(fieldErrs);
        focusFirstError(fieldErrs);
      }
      setFormError(
        err instanceof ApiError && err.status === 409 ? 'An account with this email or employee ID already exists.' : getErrorMessage(err),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const strength = passwordStrength(values.password);

  return (
    <>
      <div className={styles.head}>
        <h1>Create your account</h1>
        <p>Register as a staff member to access the Admin CRM.</p>
      </div>

      <form ref={formRef} className={styles.form} onSubmit={onSubmit} noValidate>
        {formError && <FormAlert>{formError}</FormAlert>}

        <TextField
          label="Full name"
          icon={UserRound}
          name="fullName"
          autoComplete="name"
          placeholder="Ananya Sharma"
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
          value={values.email}
          onChange={(e) => set('email', e.target.value)}
          error={errors.email}
        />

        <div className={styles.row}>
          <TextField
            label="Mobile number"
            icon={Phone}
            type="tel"
            name="phone"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
            maxLength={14}
            value={values.phone}
            onChange={(e) => set('phone', e.target.value.replace(/[^\d+\s-]/g, ''))}
            error={errors.phone}
          />
          <TextField
            label="Employee ID"
            icon={IdCard}
            name="employeeId"
            autoComplete="off"
            placeholder="EMP-017"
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
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className={styles.switch}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </>
  );
}
