import {
  Activity,
  BookOpen,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Moon,
  Server,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import type { BackendHealthState, DashboardView } from '../../types/traffic';

interface SidebarProps {
  activeView: DashboardView;
  onSelectView: (view: DashboardView) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  backendHealth: BackendHealthState;
  loadedRowsCount: number;
  userEmail: string;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: DashboardView;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'inspector', label: 'Dataset Inspector', icon: FileSpreadsheet },
  { id: 'single-flow', label: 'Single Flow Input', icon: Activity },
  { id: 'history', label: 'Scan History', icon: History },
  { id: 'api-status', label: 'Model & API Status', icon: Server },
  { id: 'architecture', label: 'Architecture & Docs', icon: BookOpen },
];

export function Sidebar({
  activeView,
  onSelectView,
  isDark,
  onToggleTheme,
  backendHealth,
  loadedRowsCount,
  userEmail,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNavigate = (view: DashboardView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const backendLabel =
    backendHealth.status === 'connected'
      ? 'Connected'
      : backendHealth.status === 'checking'
        ? 'Checking...'
        : backendHealth.status === 'unreachable'
          ? 'Not Connected'
          : 'Not Checked';

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Brand Wordmark */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 rounded-md"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            CyberShield AI
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-5">
        <p className="px-3 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Workspace Modules
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                isActive
                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Workspace Summary & Theme Switcher */}
      <div className="border-t border-slate-200 p-4 space-y-4 dark:border-slate-800">
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span>Loaded Flows</span>
            <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
              {loadedRowsCount.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span>FastAPI Service</span>
            <span
              className={`font-medium ${
                backendHealth.status === 'connected'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {backendLabel}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span>Project Phase</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              Modules 1–3
            </span>
          </div>
        </div>

        {/* Authenticated Account Info & Logout */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Signed in as
          </p>
          <p
            title={userEmail}
            className="mt-0.5 truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {userEmail}
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
        >
          <span>{isDark ? 'Dark Appearance' : 'Light Appearance'}</span>
          {isDark ? (
            <Moon className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
          ) : (
            <Sun className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:shrink-0">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
