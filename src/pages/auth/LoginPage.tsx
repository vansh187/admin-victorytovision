import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Lock, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { TextField } from '@/components/ui/TextField';
import { env } from '@/config/env';
import { useAuth } from '@/context/AuthContext';
import { prefetchDashboard } from '@/hooks/useDashboard';
import { EMAIL_RE, EMPLOYEE_ID_RE, type Errors } from '@/lib/validation';
import { DashboardPage } from '@/routes/pages';
import type { LoginPayload } from '@/types/auth';
import { FormAlert } from './FormAlert';
import styles from './Auth.module.css';

function validate(v: LoginPayload): Errors<LoginPayload> {
  const e: Errors<LoginPayload> = {};
  const id = v.identifier.trim();
  if (!id) e.identifier = 'Enter your email or employee ID';
  else if (id.includes('@') ? !EMAIL_RE.test(id) : !EMPLOYEE_ID_RE.test(id)) e.identifier = 'Enter a valid email or employee ID (e.g. EMP-017)';
  if (!v.password) e.password = 'Enter your password';
  return e;
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [values, setValues] = useState<LoginPayload>({ identifier: '', password: '', remember: true });
  const [errors, setErrors] = useState<Errors<LoginPayload>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const idRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);

  // Download the dashboard chunk while the user types, so the post-login transition is instant.
  useEffect(() => {
    const preload = () => void DashboardPage.preload().catch(() => undefined);
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload);
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(preload, 300);
    return () => clearTimeout(t);
  }, []);

  const set = <K extends keyof LoginPayload>(key: K, value: LoginPayload[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    const errs = validate(values);
    setErrors(errs);
    if (errs.identifier) return idRef.current?.focus();
    if (errs.password) return pwRef.current?.focus();

    setSubmitting(true);
    try {
      await login({ ...values, identifier: values.identifier.trim() });
      prefetchDashboard(queryClient);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrors(err.fieldErrors as Errors<LoginPayload>);
      setFormError(
        err instanceof ApiError && (err.status === 401 || err.status === 400)
          ? 'Incorrect email/employee ID or password.'
          : getErrorMessage(err),
      );
      setValues((v) => ({ ...v, password: '' }));
      pwRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className={styles.head}>
        <h1>Welcome back</h1>
        <p>Sign in to the Victory to Vision Admin CRM.</p>
      </div>

      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {formError && <FormAlert>{formError}</FormAlert>}

        <TextField
          ref={idRef}
          label="Email or Employee ID"
          icon={UserRound}
          name="username"
          autoComplete="username"
          placeholder="you@victorytovision.in"
          value={values.identifier}
          onChange={(e) => set('identifier', e.target.value)}
          error={errors.identifier}
          autoFocus
        />

        <TextField
          ref={pwRef}
          label="Password"
          icon={Lock}
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={values.password}
          onChange={(e) => set('password', e.target.value)}
          error={errors.password}
          labelAction={
            <button type="button" className={styles.linkBtn} onClick={() => setShowReset((s) => !s)}>
              Forgot password?
            </button>
          }
        />

        {showReset && (
          <FormAlert tone="info">Password resets are handled by your Super Admin. Contact them to reset your access.</FormAlert>
        )}

        <label className={styles.check}>
          <input type="checkbox" checked={values.remember} onChange={(e) => set('remember', e.target.checked)} />
          Keep me signed in on this device
        </label>

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting && <Loader2 size={18} className="spin" />}
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className={styles.switch}>
        New staff member? <Link to="/signup">Create an account</Link>
      </p>
      {env.useMocks && <p className={styles.mockNote}>Mock mode: any valid credentials work. Use password “wrong” to test the error state.</p>}
    </>
  );
}
