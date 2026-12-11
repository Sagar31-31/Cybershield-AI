import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthPortal } from './AuthPortal';

interface ProtectedRouteProps {
  session: Session | null;
  authLoading: boolean;
  isPasswordRecovery: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onPasswordUpdated: () => void;
  children: ReactNode;
}

/**
 * Guards all CyberShield AI dashboard modules so unauthenticated users
 * cannot access protected views or scan data.
 */
export function ProtectedRoute({
  session,
  authLoading,
  isPasswordRecovery,
  isDark,
  onToggleTheme,
  onPasswordUpdated,
  children,
}: ProtectedRouteProps) {
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-sm font-semibold">
            Verifying session...
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Checking authenticated Supabase session state.
          </p>
        </div>
      </div>
    );
  }

  if (!session || isPasswordRecovery) {
    return (
      <AuthPortal
        initialMode={isPasswordRecovery ? 'update-password' : 'login'}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onPasswordUpdated={onPasswordUpdated}
      />
    );
  }

  return <>{children}</>;
}
