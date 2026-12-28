import { useEffect, useState } from 'react';

/** True once `active` has stayed true for `ms`. Used to explain slow requests (e.g. a server cold start). */
export function useSlowFlag(active: boolean, ms = 4000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(t);
  }, [active, ms]);
  return slow;
}
