import { useState, type FormEvent } from 'react';
import { KeyRound, Lock, Mail, Moon, Shield, Sun } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';

export type AuthMode = 'login' | 'register' | 'reset' | 'update-password';

interface AuthPortalProps {
  initialMode?: AuthMode;
  isDark: boolean;
  onToggleTheme: () => void;
  onPasswordUpdated?: () => void;
}

export function AuthPortal({
  initialMode = 'login',
  isDark,
  onToggleTheme,
  onPasswordUpdated,
}: AuthPortalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage(
        'Supabase credentials are not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to authenticate.'
      );
      return;
    }

    if (mode === 'register' || mode === 'update-password') {
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMessage(error.message);
        }
      } else if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) {
          setErrorMessage(error.message);
        } else if (data.user && !data.session) {
          setInfoMessage(
            'Registration succeeded. Check your email inbox to confirm your account before signing in.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: window.location.origin,
          }
        );
        if (error) {
          setErrorMessage(error.message);
        } else {
          setInfoMessage(
            'Password reset instructions have been sent to your email address.'
          );
        }
      } else if (mode === 'update-password') {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          setErrorMessage(error.message);
        } else {
          setInfoMessage('Password updated successfully.');
          setPassword('');
          setConfirmPassword('');
          onPasswordUpdated?.();
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'An unexpected authentication error occurred.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Minimal Header */}
      <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            CyberShield AI
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          {isDark ? (
            <>
              <Moon className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Dark</span>
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>Light</span>
            </>
          )}
        </button>
      </header>

      {/* Main Split Container */}
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-start lg:py-16 lg:px-8">
        {/* Left: Academic Context & Security Architecture Summary */}
        <section className="space-y-6 lg:col-span-6 lg:pt-4">
          <div className="space-y-3">
            <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
              Authenticated Analyst Workspace · Module 3
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance sm:text-4xl">
              Network Traffic Inspection &amp; Intrusion Classification
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Sign in with your analyst account to access the protected CyberShield AI dashboard,
              run Random Forest classification via FastAPI, and persist your scan history in
              PostgreSQL.
            </p>
          </div>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            <div className="p-4">
              <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                Supabase Authentication &amp; Session Persistence
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Supports email/password registration, sign-in, password reset recovery, and
                protected dashboard routes with zero mock bypasses.
              </p>
            </div>
            <div className="p-4">
              <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                PostgreSQL Row Level Security (RLS)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Profiles, scan summaries, and per-flow classification logs are isolated per
                authenticated user via <code className="font-mono">auth.uid()</code> policies.
              </p>
            </div>
            <div className="p-4">
              <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                Scikit-learn &amp; FastAPI Inference Pipeline
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Inspect CSV flow datasets or single flow features and save genuine classification
                results directly to your private scan history.
              </p>
            </div>
          </div>
        </section>

        {/* Right: Auth Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8 lg:col-span-6">
          {/* Missing Credentials Notice */}
          {!isSupabaseConfigured && (
            <div
              role="status"
              className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <p className="font-semibold">Supabase Credentials Not Configured</p>
              <p className="mt-1">
                Authentication and database persistence require real Supabase project credentials.
                Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="font-mono">.env</code> (see <code className="font-mono">supabase/README.md</code>)
                and run <code className="font-mono">supabase/migrations/001_cybershield_schema.sql</code>{' '}
                in your Supabase SQL Editor.
              </p>
            </div>
          )}

          {/* Mode Tabs (hidden during password recovery update) */}
          {mode !== 'update-password' && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mb-6 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'reset'}
                onClick={() => switchMode('reset')}
                className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'reset'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Reset Password
              </button>
            </div>
          )}

          <div className="mb-5">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {mode === 'login' && 'Sign in to your account'}
              {mode === 'register' && 'Create an analyst account'}
              {mode === 'reset' && 'Reset your password'}
              {mode === 'update-password' && 'Set a new password'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {mode === 'login' && 'Enter your registered email and password.'}
              {mode === 'register' &&
                'Register with email and password. A profile record is provisioned automatically.'}
              {mode === 'reset' &&
                'Enter your account email to receive a Supabase password reset link.'}
              {mode === 'update-password' &&
                'Choose a new password (minimum 6 characters) for your account.'}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode !== 'update-password' && (
              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="analyst@university.edu"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {(mode === 'login' || mode === 'register' || mode === 'update-password') && (
              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {mode === 'update-password' ? 'New Password' : 'Password'}
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={
                      mode === 'login' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {(mode === 'register' || mode === 'update-password') && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-confirm-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? 'Processing...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : mode === 'reset'
                      ? 'Send Reset Link'
                      : 'Update Password'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
