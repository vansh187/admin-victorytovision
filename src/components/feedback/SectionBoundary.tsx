import type { ReactNode } from 'react';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Card } from '@/components/ui/Card';

/**
 * Isolates one section of a page (a dashboard widget, a table, a stats row):
 * if it throws while rendering, only that section shows an error.
 */
export function SectionBoundary({
  title,
  resetKeys,
  className,
  children,
}: {
  title: string;
  resetKeys?: unknown[];
  className?: string;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary
      name={`section:${title}`}
      resetKeys={resetKeys}
      fallback={({ reset }) => (
        <Card title={title} className={className}>
          <ErrorState title={`Couldn't display ${title.toLowerCase()}`} message="An unexpected error occurred in this section." onRetry={reset} />
        </Card>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}
