import { ChevronDown } from 'lucide-react';
import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import styles from './Select.module.css';

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  /** Accessible name (the select has no visible label). */
  label: string;
  options: Array<{ value: string; label: string }>;
}

/** Compact native select: keyboard and screen-reader friendly, no dropdown library. */
export function Select({ label, options, className, ...rest }: SelectProps) {
  return (
    <div className={cn(styles.wrap, className)}>
      <select aria-label={label} className={styles.select} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className={styles.chev} aria-hidden="true" />
    </div>
  );
}
