import { X } from 'lucide-react';
import { NavLink } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { cn } from '@/lib/cn';
import { preloadRoute } from '@/routes/pages';
import { NAV_ITEMS } from '@/routes/nav';
import styles from './Sidebar.module.css';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      <div className={cn(styles.backdrop, open && styles.backdropOpen)} onClick={onClose} aria-hidden="true" />
      <aside className={cn(styles.sidebar, open && styles.open)} aria-label="Main navigation">
        <div className={styles.brand}>
          <Logo />
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <nav className={styles.nav}>
          {NAV_ITEMS.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) => cn(styles.link, isActive && styles.active)}
              onMouseEnter={() => preloadRoute(path)}
              onFocus={() => preloadRoute(path)}
              onClick={onClose}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.footer}>
          <svg className={styles.wave} viewBox="0 0 248 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 70 C 60 30, 120 110, 248 40 L248 120 L0 120 Z" fill="rgba(59,130,246,0.18)" />
            <path d="M0 95 C 80 60, 150 120, 248 75 L248 120 L0 120 Z" fill="rgba(59,130,246,0.22)" />
          </svg>
          <div className={styles.credit}>
            <span>Prepared by</span>
            <strong>Webnest Studio</strong>
            <span>Version {__APP_VERSION__}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
