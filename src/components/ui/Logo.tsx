import { cn } from '@/lib/cn';
import styles from './Logo.module.css';

interface LogoProps {
  variant?: 'light' | 'dark';
  subtitle?: string;
  className?: string;
}

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M4 6h9l7 18 7-18h9L24 34h-8z" fill="currentColor" />
      <path d="M24.5 6H36l-5.5 11z" fill="#3b82f6" />
    </svg>
  );
}

export function Logo({ variant = 'light', subtitle = 'Admin CRM', className }: LogoProps) {
  return (
    <div className={cn(styles.logo, styles[variant], className)}>
      <LogoMark />
      <div>
        <div className={styles.name}>Victory to Vision</div>
        {subtitle && <div className={styles.sub}>{subtitle}</div>}
      </div>
    </div>
  );
}
