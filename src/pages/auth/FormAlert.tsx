import { CircleAlert, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './Auth.module.css';

export function FormAlert({ tone = 'error', children }: { tone?: 'error' | 'info'; children: ReactNode }) {
  return (
    <div className={`${styles.alert} ${tone === 'error' ? styles.alertError : styles.alertInfo}`} role={tone === 'error' ? 'alert' : 'status'}>
      {tone === 'error' ? <CircleAlert size={18} /> : <Info size={18} />}
      <div>{children}</div>
    </div>
  );
}
