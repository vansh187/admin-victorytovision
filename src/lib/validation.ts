export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_IN_RE = /^[6-9]\d{9}$/;
export const EMPLOYEE_ID_RE = /^[A-Za-z]{2,5}-?\d{2,6}$/;

export type Errors<T> = Partial<Record<keyof T, string>>;

export function passwordChecks(pw: string) {
  return [
    { label: 'At least 8 characters', ok: pw.length >= 8 },
    { label: 'One uppercase letter', ok: /[A-Z]/.test(pw) },
    { label: 'One number', ok: /\d/.test(pw) },
    { label: 'One special character', ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  const score = passwordChecks(pw).filter((c) => c.ok).length as 0 | 1 | 2 | 3 | 4;
  return { score, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}

/** Strips spaces, dashes and a leading +91 / 0 from an Indian mobile number. */
export const normalizePhone = (v: string) => v.replace(/[\s-]/g, '').replace(/^(\+?91|0)(?=\d{10}$)/, '');
