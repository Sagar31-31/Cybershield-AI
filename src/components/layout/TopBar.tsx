import { Menu, RefreshCw, Upload } from 'lucide-react';
import type { DashboardView } from '../../types/traffic';

interface TopBarProps {
  activeView: DashboardView;
  onOpenMobileMenu: () => void;
  onTriggerCsvUpload: () => void;
  onCheckApiHealth: () => void;
  isCheckingApi: boolean;
}

const VIEW_TITLES: Record<DashboardView, string> = {
  overview: 'Overview',
  inspector: 'Dataset Inspector',
  'single-flow': 'Single Flow Input',
  history: 'Scan History',
  'api-status': 'Model & API Status',
  architecture: 'Architecture & Docs',
};

export function TopBar({
  activeView,
  onOpenMobileMenu,
  onTriggerCsvUpload,
  onCheckApiHealth,
  isCheckingApi,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 lg:px-8">
      {/* Left: Mobile drawer trigger + Breadcrumb trail */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-slate-500 dark:text-slate-400 sm:inline whitespace-nowrap">
            CyberShield AI
          </span>
          <span
            className="hidden text-slate-400 dark:text-slate-600 sm:inline"
            aria-hidden="true"
          >
            /
          </span>
          <h1 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
            {VIEW_TITLES[activeView]}
          </h1>
        </nav>
      </div>

      {/* Right: Functional primary actions */}
      <div className="flex shrink-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onCheckApiHealth}
          disabled={isCheckingApi}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 shrink-0 ${isCheckingApi ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isCheckingApi ? 'Checking API...' : 'Check API'}</span>
        </button>

        <button
          type="button"
          onClick={onTriggerCsvUpload}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
        >
          <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Upload CSV</span>
        </button>
      </div>
    </header>
  );
}
