import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';

export interface TopbarTitle {
  title: string;
  /** Small pill next to the title, e.g. "Sample data" */
  badge?: string;
}

// Value and setter live in separate contexts so pages that only set the title don't re-render when it changes.
const ValueCtx = createContext<TopbarTitle | null>(null);
const SetCtx = createContext<Dispatch<SetStateAction<TopbarTitle | null>> | null>(null);

export function TopbarTitleProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<TopbarTitle | null>(null);
  return (
    <SetCtx.Provider value={setValue}>
      <ValueCtx.Provider value={value}>{children}</ValueCtx.Provider>
    </SetCtx.Provider>
  );
}

/**
 * Shows the page title in the top bar while the calling page is mounted.
 */
export function useTopbarTitle(title: string, badge?: string) {
  const set = useContext(SetCtx);
  useEffect(() => {
    if (!set) return;
    set({ title, badge });
    return () => set(null);
  }, [set, title, badge]);
}

export const useTopbarTitleValue = () => useContext(ValueCtx);
