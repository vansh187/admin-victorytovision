import { Bell, ChevronDown, LogOut, Menu, Search, Settings, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { initials } from '@/lib/format';
import type { AdminRole } from '@/types/auth';
import styles from './Topbar.module.css';

const ROLE_LABEL: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  BRANCH_MANAGER: 'Branch Manager',
  KYC_REVIEWER: 'KYC Reviewer',
  VIEWER: 'Viewer',
};

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) navigate(`/customers?q=${encodeURIComponent(q)}`);
  };

  const onLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const roleLabel = user ? ROLE_LABEL[user.role] ?? user.role : '';

  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.menuBtn} onClick={onMenu} aria-label="Open menu">
        <Menu size={20} />
      </button>

      <form className={styles.search} role="search" onSubmit={onSearch}>
        <Search size={18} className={styles.searchIcon} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by Customer ID, Application ID, Loan A/c, Contact..."
          aria-label="Search"
        />
      </form>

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
