import { RefreshCw, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import styles from './ErrorState.module.css';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retrying,
  compact,
  className,
}: ErrorStateProps) {
  return (
    <div className={cn(styles.wrap, compact && styles.compact, className)} role="alert">
      <span className={styles.icon}>
        <TriangleAlert size={compact ? 16 : 20} />
      </span>
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        {message && <p className={styles.message}>{message}</p>}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry} disabled={retrying}>
          <RefreshCw size={14} className={retrying ? 'spin' : undefined} />
          {retrying ? 'Retrying…' : 'Retry'}
        </button>
      )}
    </div>
  );
}
