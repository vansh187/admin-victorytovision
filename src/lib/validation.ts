// Client rules mirror the backend's StaffSignupRequest / StaffLoginRequest schemas,
// so users get instant feedback and the server rarely has to reject a submission.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const FULL_NAME_RE = /^\p{L}[\p{L}\p{M} .'-]*$/u;
export const MOBILE_IN_RE = /^[6-9]\d{9}$/;
export const EMPLOYEE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9-]{1,19}$/;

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

/** Strips spaces, dashes and a leading +91 / 91 / 0 from an Indian mobile number → 10 digits. */
export const normalizeMobile = (v: string) => v.replace(/[\s-]/g, '').replace(/^(\+?91|0)(?=\d{10}$)/, '');

/** Friendly copy for backend validation codes whose raw message is technical (regex patterns etc.). */
const FRIENDLY: Record<string, string> = {
  fullName: 'Use letters, spaces, dots, apostrophes or hyphens only',
  email: 'Enter a valid work email',
  mobile: 'Enter a valid 10-digit Indian mobile number',
  employeeId: 'Use 2–20 letters, numbers or hyphens (e.g. EMP-017)',
  identifier: 'Enter a valid email or employee ID',
};

export function friendlyFieldError(field: string, detail: { message: string; code?: string | null }): string {
  const technical = /PATTERN|VALUE_ERROR|TYPE|MISSING|EXTRA/i.test(detail.code ?? '') || /pattern|regex|\^/.test(detail.message);
  if (technical && FRIENDLY[field]) return FRIENDLY[field];
  // Pydantic messages like "String should have at least 8 characters" are readable enough.
  return detail.message.replace(/^String should/, 'Should').replace(/^Value error, /i, '');
}
