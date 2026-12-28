import type { User } from '@/types/auth';

const KEY = 'vtv.admin.session';

export interface StoredSession {
  token: string;
  user: User;
}

/**
 * Session kept in memory and mirrored to storage, so a page refresh restores it
 * instantly (no blocking /me call before first paint).
 * "Remember me" → localStorage; otherwise sessionStorage (cleared when the tab closes).
 */
let memory: StoredSession | null | undefined;

function read(storage: Storage): StoredSession | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    return parsed?.token && parsed?.user ? parsed : null;
  } catch {
    return null; // storage blocked or corrupted JSON: treat as signed out
  }
}

export const session = {
  get(): StoredSession | null {
    if (memory === undefined) memory = read(localStorage) ?? read(sessionStorage);
    return memory;
  },
  getToken(): string | null {
    return this.get()?.token ?? null;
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
    const remembered = read(localStorage) !== null;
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
