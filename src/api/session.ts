import type { User } from '@/types/auth';

const KEY = 'vtv.admin.session';

export interface StoredSession {
  token: string;
  /** ISO timestamp from the login response; the token is useless after this. */
  expiresAt: string;
  sessionId: string;
  user: User;
}

/**
 * Session kept in memory and mirrored to storage, so a page refresh restores it
 * instantly (no blocking /me call before first paint).
 * "Remember me" → localStorage; otherwise sessionStorage (cleared when the tab closes).
 */
let memory: StoredSession | null | undefined;

const isExpired = (s: StoredSession) => {
  const t = Date.parse(s.expiresAt);
  return Number.isFinite(t) && t <= Date.now();
};

function read(storage: Storage): StoredSession | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.token || !parsed?.user || !parsed?.expiresAt) return null;
    if (isExpired(parsed)) {
      storage.removeItem(KEY);
      return null;
    }
    return parsed;
  } catch {
    return null; // storage blocked or corrupted JSON: treat as signed out
  }
}

export const session = {
  get(): StoredSession | null {
    if (memory === undefined) memory = read(localStorage) ?? read(sessionStorage);
    if (memory && isExpired(memory)) this.clear();
    return memory ?? null;
  },
  getToken(): string | null {
    return this.get()?.token ?? null;
  },
  /** Milliseconds until the token expires (null when signed out). */
  msUntilExpiry(): number | null {
    const s = this.get();
    if (!s) return null;
    const t = Date.parse(s.expiresAt);
    return Number.isFinite(t) ? t - Date.now() : null;
  },
  set(value: StoredSession, remember: boolean) {
    memory = value;
    try {
      const [target, other] = remember ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
      target.setItem(KEY, JSON.stringify(value));
      other.removeItem(KEY);
    } catch {
      /* storage unavailable (e.g. private mode): the in-memory session still works for this tab */
    }
  },
  updateUser(user: User) {
    const current = this.get();
    if (!current) return;
    let remembered = false;
    try {
      remembered = localStorage.getItem(KEY) !== null;
    } catch {
      /* ignore */
    }
    this.set({ ...current, user }, remembered);
  },
  clear() {
    memory = null;
    try {
      localStorage.removeItem(KEY);
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};
