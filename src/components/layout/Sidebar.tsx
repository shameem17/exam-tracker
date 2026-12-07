import {
  BookOpen, ChartColumn, Cpu, DatabaseBackup, GraduationCap, History,
  Landmark, LayoutDashboard, LogOut, Settings, Target, TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router';
import { Button } from '@/components/ui/button';
import { PAGES, type NavKey } from '@/config/navigation';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

const ICONS: Record<NavKey, typeof BookOpen> = {
  dashboard: LayoutDashboard,
  bcs: Landmark,
  cse: Cpu,
  exams: History,
  analytics: ChartColumn,
  weakness: TriangleAlert,
  subjects: BookOpen,
  goals: Target,
  settings: Settings,
  backup: DatabaseBackup,
};

/** Navigation, profile and logout. Used by the desktop sidebar and the mobile drawer. */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { state, logout } = useAuth();
  const [logoutFailed, setLogoutFailed] = useState(false);
  const email = state.status === 'authorized' ? state.email : '';

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
        <GraduationCap className="size-6 text-primary" aria-hidden />
        <span className="font-semibold">Exam Tracker</span>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {PAGES.map((page) => {
          const Icon = ICONS[page.key];
          return (
            <NavLink key={page.key} to={page.path} end={page.path === '/'} onClick={onNavigate}
              className={({ isActive }) => cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}>
              <Icon className="size-4 shrink-0" aria-hidden />
              {page.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-border p-3">
        <div className="flex items-center gap-3 px-1">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold uppercase">
            {email.charAt(0)}
          </span>
          <span className="min-w-0 truncate text-sm" title={email}>{email}</span>
        </div>
        <Button variant="outline" className="w-full"
          onClick={() => logout().catch(() => setLogoutFailed(true))}>
          <LogOut aria-hidden /> Log out
        </Button>
        {logoutFailed && <p role="alert" className="text-sm text-danger">Log out failed. Try again.</p>}
      </div>
    </div>
  );
}
