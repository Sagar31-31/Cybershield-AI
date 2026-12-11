import {
  ArrowRight,
  Database,
  Download,
  FileSpreadsheet,
  Info,
  Network,
  Server,
  Upload,
} from 'lucide-react';
import type {
  BackendHealthState,
  DashboardView,
  DatasetSummary,
  ProtocolType,
} from '../../types/traffic';
import { formatBytes } from '../../utils/csvParser';

interface OverviewViewProps {
  summary: DatasetSummary | null;
  backendHealth: BackendHealthState;
  onTriggerCsvUpload: () => void;
  onLoadSampleDataset: () => void;
  onDownloadSampleCsv: () => void;
  onNavigate: (view: DashboardView) => void;
}

const PROTOCOL_ORDER: ProtocolType[] = ['TCP', 'UDP', 'ICMP', 'OTHER'];

const PROTOCOL_BAR_COLORS: Record<ProtocolType, string> = {
  TCP: 'bg-sky-600 dark:bg-sky-500',
  UDP: 'bg-teal-600 dark:bg-teal-500',
  ICMP: 'bg-amber-600 dark:bg-amber-500',
  OTHER: 'bg-slate-500 dark:bg-slate-400',
};

export function OverviewView({
  summary,
  backendHealth,
  onTriggerCsvUpload,
  onLoadSampleDataset,
  onDownloadSampleCsv,
  onNavigate,
}: OverviewViewProps) {
  const apiStatusText =
    backendHealth.status === 'connected'
      ? 'Connected'
      : backendHealth.status === 'checking'
        ? 'Checking...'
        : 'Disconnected';

  const apiSubtext =
    backendHealth.status === 'connected' && backendHealth.latencyMs !== null
      ? `${backendHealth.latencyMs} ms response`
      : 'Pending Module 2 (FastAPI)';

  return (
    <div className="space-y-6">
      {/* Academic Scope Notice (Honest capability boundary) */}
      <section
        aria-label="Academic project scope"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-start sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Module 1: Frontend Structure &amp; Client-Side Flow Parser
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              This interface parses uploaded network flow CSV files directly in the browser and
              prepares structured payloads for the Python FastAPI + scikit-learn inference service.
              Classification results are never fabricated locally and real-time packet sniffing is
              not claimed.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('architecture')}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
        >
          <span>View Architecture</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* 4-Column Metric Strip */}
      <section
        aria-label="Dataset summary metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Parsed Flow Records</span>
            <FileSpreadsheet className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary ? summary.totalRows.toLocaleString() : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary ? `${summary.columns.length} CSV columns detected` : 'No CSV file loaded'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Unique Source IPs</span>
            <Network className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary ? summary.uniqueSourceIps.toLocaleString() : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary
              ? `${summary.uniqueDestinationIps.toLocaleString()} unique destination IPs`
              : 'Computed upon CSV upload'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Payload Volume</span>
            <Database className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary ? formatBytes(summary.totalBytes) : '0 B'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary
              ? `Avg flow duration: ${summary.avgDurationMs.toLocaleString()} ms`
              : 'Sum of source + destination bytes'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>ML Backend Service</span>
            <Server className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p
            className={`mt-3 font-display text-2xl font-semibold ${
              backendHealth.status === 'connected'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {apiStatusText}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{apiSubtext}</p>
          {backendHealth.status === 'connected' && backendHealth.isSyntheticDemo && (
            <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
              Synthetic Demo Model (not real CIC-IDS2017)
            </p>
          )}
        </div>
      </section>

      {/* Main Content Area: Empty State vs Populated Dataset Breakdown */}
      {!summary ? (
        <section
          aria-label="Load network dataset"
          className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-lg space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sky-600 dark:border-slate-800 dark:bg-slate-950 dark:text-sky-400">
              <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 text-balance">
                Upload a Network Flow CSV to Begin Inspection
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Inspect TCP/UDP/ICMP flow headers, port frequencies, and byte volumes from standard
                CSV exports, or load the academic sample CSV template to test the parser right away.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onTriggerCsvUpload}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Flow CSV</span>
              </button>
              <button
                type="button"
                onClick={onLoadSampleDataset}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <span>Load Sample Template</span>
              </button>
              <button
                type="button"
                onClick={onDownloadSampleCsv}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download Sample CSV</span>
              </button>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Protocol Distribution */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Protocol Distribution
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {summary.fileName} · {formatBytes(summary.fileSizeBytes)} ·{' '}
                  {summary.totalRows.toLocaleString()} flows
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inspector')}
                className="inline-flex h-8 items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
              >
                <span>Inspect Rows</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {PROTOCOL_ORDER.map((proto) => {
                const count = summary.protocolCounts[proto];
                const percentage =
                  summary.totalRows > 0 ? Math.round((count / summary.totalRows) * 100) : 0;

                return (
                  <div key={proto} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                        {proto}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {count.toLocaleString()} ({percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${PROTOCOL_BAR_COLORS[proto]}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top Destination Ports */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Top Destination Ports
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Most frequently targeted service ports in the uploaded CSV
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('single-flow')}
                className="inline-flex h-8 items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
              >
                <span>Test Single Flow</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {summary.topDestinationPorts.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No numeric destination ports (&gt; 0) found in this CSV.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2 font-medium">Port</th>
                      <th className="py-2 font-medium">Service</th>
                      <th className="py-2 text-right font-medium">Flow Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {summary.topDestinationPorts.map((item) => (
                      <tr key={item.port} className="h-10">
                        <td className="py-2 font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {item.port}
                        </td>
                        <td className="py-2 text-slate-600 dark:text-slate-300">
                          {item.serviceLabel}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {item.count.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
