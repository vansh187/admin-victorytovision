import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Lock, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiError, getErrorMessage } from '@/api/errors';
import { TextField } from '@/components/ui/TextField';
import { env } from '@/config/env';
import { useAuth } from '@/context/AuthContext';
import { prefetchDashboard } from '@/hooks/useDashboard';
import { useSlowFlag } from '@/hooks/useSlowFlag';
import { AUTH_FIELD_MAP } from '@/services/auth.mapper';
import { authService } from '@/services/auth.service';
import { EMAIL_RE, EMPLOYEE_ID_RE, friendlyFieldError, type Errors } from '@/lib/validation';
import { DashboardPage } from '@/routes/pages';
import type { LoginPayload } from '@/types/auth';
import { FormAlert } from './FormAlert';
import styles from './Auth.module.css';

type FormMessage = { tone: 'error' | 'warning'; title?: string; text: string };

function validate(v: LoginPayload): Errors<LoginPayload> {
  const e: Errors<LoginPayload> = {};
  const id = v.identifier.trim();
  if (!id) e.identifier = 'Enter your work email or employee ID';
  else if (id.includes('@') ? !EMAIL_RE.test(id) : !EMPLOYEE_ID_RE.test(id)) e.identifier = 'Enter a valid email or employee ID (e.g. EMP-017)';
  if (!v.password) e.password = 'Enter your password';
  return e;
}

/** Maps each backend failure to what the user should see. */
function describeLoginError(err: unknown): FormMessage {
  if (err instanceof ApiError && err.kind === 'http') {
    switch (err.status) {
      case 401:
        return { tone: 'error', text: err.fromServer ? err.message : 'Incorrect email/employee ID or password.' };
      case 403: // waiting for approval, rejected, suspended or closed
        return { tone: 'warning', title: 'Account not active', text: getErrorMessage(err) };
      case 423:
        return { tone: 'warning', title: 'Account temporarily locked', text: getErrorMessage(err) };
      case 422:
        return { tone: 'error', text: 'Please correct the highlighted fields.' };
    }
  }
  return { tone: 'error', text: getErrorMessage(err) };
}

export default function LoginPage() {
  const { login, signOutReason, clearSignOutReason } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const state = location.state as { from?: string; identifier?: string } | null;
  const from = state?.from && state.from !== '/login' ? state.from : '/';

  const [values, setValues] = useState<LoginPayload>({ identifier: state?.identifier ?? '', password: '', remember: true });
  const [errors, setErrors] = useState<Errors<LoginPayload>>({});
  const [formMsg, setFormMsg] = useState<FormMessage | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const slow = useSlowFlag(submitting);
  const idRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);

  // Wake the backend and download the dashboard chunk while the user types,
  // so the post-login transition is instant.
  useEffect(() => {
    authService.warmUp();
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
    setFormMsg(null);
    clearSignOutReason();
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
      if (err instanceof ApiError && err.details.length) {
        const fieldErrs: Errors<LoginPayload> = {};
        for (const [field, d] of Object.entries(err.fieldErrors)) {
          const key = AUTH_FIELD_MAP[field] as keyof LoginPayload | undefined;
          if (key) fieldErrs[key] = friendlyFieldError(key, d);
        }
        setErrors(fieldErrs);
      }
      setFormMsg(describeLoginError(err));
      if (err instanceof ApiError && err.status === 401) {
        setValues((v) => ({ ...v, password: '' }));
        pwRef.current?.focus();
      }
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
        {formMsg ? (
          <FormAlert tone={formMsg.tone} title={formMsg.title}>
            {formMsg.text}
          </FormAlert>
        ) : signOutReason ? (
          <FormAlert tone="warning">{signOutReason}</FormAlert>
        ) : null}

        <TextField
          ref={idRef}
          label="Work email or Employee ID"
          icon={UserRound}
          name="username"
          autoComplete="username"
          placeholder="you@victorytovision.in or EMP-017"
          maxLength={254}
          value={values.identifier}
          onChange={(e) => set('identifier', e.target.value)}
          error={errors.identifier}
          autoFocus={!values.identifier}
        />

        <TextField
          ref={pwRef}
          label="Password"
          icon={Lock}
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          maxLength={128}
          value={values.password}
          onChange={(e) => set('password', e.target.value)}
          error={errors.password}
          autoFocus={!!values.identifier}
          labelAction={
            <button type="button" className={styles.linkBtn} onClick={() => setShowReset((s) => !s)}>
              Forgot password?
            </button>
          }
        />

        {showReset && (
          <FormAlert tone="info">Password resets are handled by an administrator. Contact your ADMIN to reset your access.</FormAlert>
        )}

        <label className={styles.check}>
          <input type="checkbox" checked={values.remember} onChange={(e) => set('remember', e.target.checked)} />
          Keep me signed in on this device
        </label>

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting && <Loader2 size={18} className="spin" />}
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
        {slow && <p className={styles.slowHint}>Waking up the server, this can take up to a minute on first use…</p>}
      </form>

      <p className={styles.switch}>
        New staff member? <Link to="/signup">Request an account</Link>
      </p>
      {env.mocks.auth && (
        <p className={styles.mockNote}>Mock auth: any valid credentials work. Password “wrong” → 401, “pending” → 403.</p>
      )}
    </>
  );
}
