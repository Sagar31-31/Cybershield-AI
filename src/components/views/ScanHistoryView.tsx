import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  History,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deleteUserScan,
  fetchScanResults,
  fetchUserScans,
  type ScanRecord,
  type ScanResultRecord,
} from '../../services/scanHistoryService';
import type { DashboardView } from '../../types/traffic';

interface ScanHistoryViewProps {
  userId: string;
  onNavigate: (view: DashboardView) => void;
}

export function ScanHistoryView({ userId, onNavigate }: ScanHistoryViewProps) {
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [loadingScans, setLoadingScans] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedScan, setSelectedScan] = useState<ScanRecord | null>(null);
  const [scanResults, setScanResults] = useState<ScanResultRecord[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [resultFilter, setResultFilter] = useState('');

  const loadScans = useCallback(async () => {
    setLoadingScans(true);
    setErrorMessage(null);
    try {
      const data = await fetchUserScans(userId);
      setScans(data);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load scan history.'
      );
    } finally {
      setLoadingScans(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadScans();
  }, [loadScans]);

  const handleSelectScan = async (scan: ScanRecord) => {
    setSelectedScan(scan);
    setLoadingDetails(true);
    setDetailsError(null);
    setResultFilter('');

    try {
      const rows = await fetchScanResults(scan.id, userId);
      setScanResults(rows);
    } catch (err) {
      setDetailsError(
        err instanceof Error ? err.message : 'Unable to load scan flow results.'
      );
      setScanResults([]);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleDeleteScan = async (scanId: string) => {
    try {
      await deleteUserScan(scanId, userId);
      setScans((prev) => prev.filter((item) => item.id !== scanId));
      if (selectedScan?.id === scanId) {
        setSelectedScan(null);
        setScanResults([]);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to delete scan record.'
      );
    }
  };

  const filteredDetails = useMemo(() => {
    const q = resultFilter.trim().toLowerCase();
    if (!q) return scanResults;
    return scanResults.filter(
      (r) =>
        r.source_ip.toLowerCase().includes(q) ||
        r.destination_ip.toLowerCase().includes(q) ||
        String(r.destination_port).includes(q) ||
        r.protocol.toLowerCase().includes(q) ||
        r.prediction.toLowerCase().includes(q) ||
        r.risk_category.toLowerCase().includes(q)
    );
  }, [scanResults, resultFilter]);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Saved PostgreSQL Scan History
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Scans are isolated per authenticated user via PostgreSQL Row Level Security (RLS).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadScans()}
          disabled={loadingScans}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingScans ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      {loadingScans ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-3">
            <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
            <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
            <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
          </div>
        </section>
      ) : scans.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto max-w-md space-y-4">
            <History
              className="mx-auto h-10 w-10 text-slate-400"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                No Saved Scans Yet
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Run ML classification on a CSV dataset or a single network flow to persist results
                into your private PostgreSQL scan history.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('inspector')}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap"
              >
                <span>Open Dataset Inspector</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Scan List */}
          <section
            className={`rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 ${
              selectedScan ? 'xl:col-span-5' : 'xl:col-span-12'
            }`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-4 py-3 font-medium">Dataset / Source</th>
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">
                      Flows
                    </th>
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">
                      Suspicious
                    </th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">Date</th>
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {scans.map((scan) => {
                    const isSelected = selectedScan?.id === scan.id;
                    return (
                      <tr
                        key={scan.id}
                        onClick={() => void handleSelectScan(scan)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-50 dark:bg-sky-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {scan.filename}
                          </div>
                          <div className="mt-0.5 truncate max-w-[260px] text-[11px] text-slate-500 dark:text-slate-400">
                            {scan.dataset_source}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {scan.total_flows.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-rose-600 dark:text-rose-400">
                          {scan.suspicious_count.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {new Date(scan.created_at).toLocaleString()}
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => void handleDeleteScan(scan.id)}
                            aria-label={`Delete scan ${scan.filename}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Selected Scan Detailed Flow Results */}
          {selectedScan && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 xl:col-span-7">
              <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {selectedScan.filename}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedScan.normal_count} Normal · {selectedScan.suspicious_count} Suspicious ·
                    Risk Breakdown: Low {selectedScan.risk_breakdown?.Low ?? 0} / Med{' '}
                    {selectedScan.risk_breakdown?.Medium ?? 0} / High{' '}
                    {selectedScan.risk_breakdown?.High ?? 0} / Crit{' '}
                    {selectedScan.risk_breakdown?.Critical ?? 0}
                  </p>
                </div>

                <div className="relative w-full sm:max-w-[210px]">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={resultFilter}
                    onChange={(e) => setResultFilter(e.target.value)}
                    placeholder="Filter IP, class, risk..."
                    aria-label="Filter saved scan results"
                    className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              {detailsError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  {detailsError}
                </div>
              )}

              {loadingDetails ? (
                <div className="mt-4 space-y-2">
                  <div className="h-8 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-8 rounded bg-slate-100 dark:bg-slate-800" />
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2 pr-3 font-medium">Source IP</th>
                        <th className="py-2 pr-3 font-medium">Dest IP</th>
                        <th className="py-2 pr-3 text-right font-medium">Port</th>
                        <th className="py-2 pr-3 font-medium">Proto</th>
                        <th className="py-2 pr-3 font-medium">Prediction</th>
                        <th className="py-2 pr-3 text-right font-medium">Conf</th>
                        <th className="py-2 font-medium">Risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {filteredDetails.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 text-center text-slate-500 dark:text-slate-400"
                          >
                            No saved flow records match this filter.
                          </td>
                        </tr>
                      ) : (
                        filteredDetails.map((row) => (
                          <tr key={row.id} className="h-9">
                            <td className="py-2 pr-3 font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {row.source_ip}
                            </td>
                            <td className="py-2 pr-3 font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {row.destination_ip}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {row.destination_port}
                            </td>
                            <td className="py-2 pr-3 font-mono text-slate-700 dark:text-slate-300">
                              {row.protocol}
                            </td>
                            <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {row.prediction}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {(Number(row.confidence) * 100).toFixed(1)}%
                            </td>
                            <td
                              className={`py-2 font-semibold whitespace-nowrap ${
                                row.risk_category === 'Critical' ||
                                row.risk_category === 'High'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : row.risk_category === 'Medium'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {row.risk_category}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
