import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './Auth.module.css';

type Tone = 'error' | 'warning' | 'info' | 'success';

const ICONS = { error: CircleAlert, warning: TriangleAlert, info: Info, success: CircleCheck };
const CLASSES = { error: styles.alertError, warning: styles.alertWarning, info: styles.alertInfo, success: styles.alertSuccess };

export function FormAlert({ tone = 'error', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  const Icon = ICONS[tone];
  return (
    <div className={`${styles.alert} ${CLASSES[tone]}`} role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}>
      <Icon size={18} />
      <div>
        {title && <strong className={styles.alertTitle}>{title}</strong>}
        {children}
      </div>
    </div>
  );
}
