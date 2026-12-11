import { useState, type FormEvent } from 'react';
import { RefreshCw, Server } from 'lucide-react';
import type { BackendHealthState } from '../../types/traffic';

interface ApiStatusViewProps {
  backendHealth: BackendHealthState;
  onUpdateBaseUrl: (url: string) => void;
  onRunHealthCheck: (urlOverride?: string) => void;
}

interface EndpointSpec {
  method: 'GET' | 'POST';
  path: string;
  purpose: string;
  modulePhase: string;
}

const PLANNED_ENDPOINTS: EndpointSpec[] = [
  {
    method: 'GET',
    path: '/health',
    purpose: 'Verify FastAPI availability and confirm whether the scikit-learn model is loaded',
    modulePhase: 'Module 2 · FastAPI Core',
  },
  {
    method: 'POST',
    path: '/api/v1/predict',
    purpose: 'Classify a single network flow JSON payload into Normal or Suspicious',
    modulePhase: 'Module 2 · ML Inference',
  },
  {
    method: 'POST',
    path: '/api/v1/predict/batch',
    purpose: 'Upload a flow CSV file and return row-by-row scikit-learn classifications',
    modulePhase: 'Module 2 · ML Inference',
  },
  {
    method: 'POST',
    path: '/api/v1/auth/register',
    purpose: 'Create an analyst account with hashed password stored in PostgreSQL / Supabase',
    modulePhase: 'Module 3 · Auth & DB',
  },
  {
    method: 'POST',
    path: '/api/v1/auth/login',
    purpose: 'Authenticate user credentials and issue a signed JWT access token',
    modulePhase: 'Module 3 · Auth & DB',
  },
  {
    method: 'GET',
    path: '/api/v1/history',
    purpose: 'Retrieve persisted scan history and classification logs for the logged-in analyst',
    modulePhase: 'Module 3 · Auth & DB',
  },
];

export function ApiStatusView({
  backendHealth,
  onUpdateBaseUrl,
  onRunHealthCheck,
}: ApiStatusViewProps) {
  const [urlInput, setUrlInput] = useState(backendHealth.baseUrl);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onUpdateBaseUrl(urlInput);
    onRunHealthCheck(urlInput);
  };

  const statusText =
    backendHealth.status === 'connected'
      ? 'Connected'
      : backendHealth.status === 'checking'
        ? 'Checking...'
        : backendHealth.status === 'unreachable'
          ? 'Unreachable'
          : 'Not Checked Yet';

  return (
    <div className="space-y-6">
      {/* FastAPI Connection Configuration & Real Health Check */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Python FastAPI Backend Configuration
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure the FastAPI server URL and run a live HTTP GET /health probe.
            </p>
          </div>
          <span
            className={`text-xs font-semibold ${
              backendHealth.status === 'connected'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {statusText}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="fastapi-url" className="sr-only">
              FastAPI Base URL
            </label>
            <input
              id="fastapi-url"
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="http://localhost:8001"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={backendHealth.status === 'checking'}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                backendHealth.status === 'checking' ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            />
            <span>
              {backendHealth.status === 'checking' ? 'Probing...' : 'Test /health'}
            </span>
          </button>
        </form>

        {/* Real Probe Result Summary */}
        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-xs dark:border-slate-800 sm:grid-cols-4">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Endpoint Reachability</dt>
            <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              {statusText}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Measured Latency</dt>
            <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {backendHealth.latencyMs !== null ? `${backendHealth.latencyMs} ms` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">scikit-learn Model</dt>
            <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
              {backendHealth.modelLoaded
                ? backendHealth.modelName ?? 'Loaded'
                : 'Not Connected'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Last Checked</dt>
            <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {backendHealth.checkedAt
                ? new Date(backendHealth.checkedAt).toLocaleTimeString()
                : 'Never'}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
          {backendHealth.message}
          {backendHealth.datasetSource ? ` Dataset: ${backendHealth.datasetSource}` : ''}
        </p>

        {backendHealth.status === 'connected' && backendHealth.isSyntheticDemo && (
          <div
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
          >
            Synthetic Demonstration Model active: trained on synthetic data for API pipeline testing only (not real CIC-IDS2017 data).
          </div>
        )}
      </section>

      {/* Planned Backend REST API Contract */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          <Server className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            REST API &amp; Authentication Contract
          </h2>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">Method</th>
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">Endpoint</th>
                <th className="py-2.5 pr-4 font-medium">Responsibility</th>
                <th className="py-2.5 font-medium whitespace-nowrap">Implementation Phase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {PLANNED_ENDPOINTS.map((ep) => (
                <tr key={ep.path} className="h-11">
                  <td className="py-2.5 pr-4 font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                    {ep.method}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {ep.path}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                    {ep.purpose}
                  </td>
                  <td className="py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {ep.modulePhase}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
