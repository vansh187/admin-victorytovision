import { Bell, ChevronDown, LogOut, Menu, Settings, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { initials } from '@/lib/format';
import { primaryRoleLabel } from '@/services/auth.mapper';
import { useTopbarTitleValue } from './TopbarTitleContext';
import styles from './Topbar.module.css';

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const pageTitle = useTopbarTitleValue();

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const onLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const roleLabel = user ? primaryRoleLabel(user.roles) : '';

  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.menuBtn} onClick={onMenu} aria-label="Open menu">
        <Menu size={20} />
      </button>

      {/* Optional page title set by the current page via useTopbarTitle(). */}
      <div className={styles.pageTitle}>
        {pageTitle && (
          <>
            <h1>{pageTitle.title}</h1>
            {pageTitle.badge && <span className={styles.titleBadge}>{pageTitle.badge}</span>}
          </>
        )}
      </div>

      <div className={styles.right}>
        <button type="button" className={styles.iconBtn} aria-label="Notifications (3 unread)">
          <Bell size={20} />
          <span className={styles.badge} aria-hidden="true" />
        </button>

        <div className={styles.userWrap} ref={menuRef}>
          <button
            type="button"
            className={styles.user}
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className={styles.avatar}>{initials(user?.name ?? '')}</span>
            <span className={styles.userText}>
              <strong>{user?.name}</strong>
              <span>{roleLabel}</span>
            </span>
            <ChevronDown size={16} className={styles.chevron} />
          </button>

          {menuOpen && (
            <div className={styles.menu} role="menu">
              <div className={styles.menuHead}>
                <strong>{user?.name}</strong>
                <span>{user?.email}</span>
                {user?.employeeId && <span>{user.employeeId}</span>}
              </div>
              <Link to="/settings" role="menuitem" className={styles.menuItem} onClick={() => setMenuOpen(false)}>
                <UserRound size={16} /> My profile
              </Link>
              <Link to="/settings" role="menuitem" className={styles.menuItem} onClick={() => setMenuOpen(false)}>
                <Settings size={16} /> Settings
              </Link>
              <button type="button" role="menuitem" className={`${styles.menuItem} ${styles.danger}`} onClick={onLogout}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
