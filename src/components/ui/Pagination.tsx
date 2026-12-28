import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Select } from './Select';
import styles from './Pagination.module.css';

interface PaginationProps {
  page: number; // 1-based
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizes?: number[];
  disabled?: boolean;
  /** Highest page that can be requested (e.g. the API caps offset at 10,000). */
  maxPage?: number;
}

/** 1 … 4 5 [6] 7 8 … 20 */
function pageList(current: number, last: number): Array<number | 'gap'> {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
  const pages = new Set([1, last, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= last - 2) [last - 3, last - 2, last - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1]! > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

export function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange, pageSizes = [10, 25, 50], disabled, maxPage }: PaginationProps) {
  const last = Math.max(1, Math.min(Math.ceil(total / pageSize), maxPage ?? Infinity));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <nav className={styles.bar} aria-label="Pagination">
      <p className={styles.info}>
        Showing <b>{formatNumber(from)}</b>–<b>{formatNumber(to)}</b> of <b>{formatNumber(total)}</b>
      </p>
      <div className={styles.controls}>
        {onPageSizeChange && (
          <Select
            label="Rows per page"
            value={String(pageSize)}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            options={pageSizes.map((s) => ({ value: String(s), label: `${s} / page` }))}
            disabled={disabled}
          />
        )}
        <button type="button" className={styles.btn} onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1} aria-label="Previous page">
          <ChevronLeft size={16} />
        </button>
        {pageList(page, last).map((p, i) =>
          p === 'gap' ? (
            <span key={`gap-${i}`} className={styles.gap} aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              className={cn(styles.btn, p === page && styles.current)}
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
              disabled={disabled}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className={styles.btn} onClick={() => onPageChange(page + 1)} disabled={disabled || page >= last} aria-label="Next page">
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
