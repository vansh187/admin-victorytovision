import {
  BadgeCheck,
  Building2,
  ChartColumn,
  FileSearch,
  FileText,
  Landmark,
  LayoutDashboard,
  Repeat,
  ScrollText,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard, description: 'Overview of customers, applications, disbursements and revenue' },
  { label: 'Customers', path: '/customers', icon: Users, description: 'Search and manage customer profiles' },
  { label: 'Loan Applications', path: '/loans', icon: FileText, description: 'Track applications across every stage' },
  { label: 'KYC Work Queue', path: '/kyc', icon: BadgeCheck, description: 'Review and action pending KYC applications' },
  { label: 'CIBIL Reports', path: '/cibil', icon: FileSearch, description: 'Pull and review credit bureau reports' },
  { label: 'Disbursements', path: '/disbursements', icon: Landmark, description: 'Disbursal requests and payout status' },
  { label: 'Repayments & eNACH', path: '/repayments', icon: Repeat, description: 'EMI schedules, collections and eNACH mandates' },
  { label: 'Branches', path: '/branches', icon: Building2, description: 'Branch network and performance' },
  { label: 'Staff Management', path: '/staff', icon: UserCog, description: 'Users, roles and permissions' },
  { label: 'Reports', path: '/reports', icon: ChartColumn, description: 'Operational and financial reports' },
  { label: 'Audit Logs', path: '/audit-logs', icon: ScrollText, description: 'Every admin action, with who and when' },
  { label: 'Settings', path: '/settings', icon: Settings, description: 'Platform configuration' },
];
