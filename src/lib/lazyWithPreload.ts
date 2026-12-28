import { lazy, type ComponentType } from 'react';

/**
 * React.lazy plus a `.preload()` so route chunks can be fetched before navigation
 * (on link hover or when the browser is idle). Navigation then feels instant.
 */
export function lazyWithPreload<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>) {
  let promise: Promise<{ default: T }> | undefined;
  const load = () => (promise ??= factory().catch((err) => {
    promise = undefined; // allow a retry after a failed chunk download
    throw err;
  }));
  const Component = lazy(load) as ReturnType<typeof lazy<T>> & { preload: typeof load };
  Component.preload = load;
  return Component;
}
