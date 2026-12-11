import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  DatasetSummary,
  NetworkFlowRecord,
  ProtocolType,
} from '../../types/traffic';
import { exportFlowsToCsv, formatBytes } from '../../utils/csvParser';

interface DatasetInspectorViewProps {
  records: NetworkFlowRecord[];
  summary: DatasetSummary | null;
  parseError: string | null;
  batchError: string | null;
  batchModelInfo: {
    modelName: string;
    isSyntheticDemo: boolean;
    datasetSource: string;
    suspiciousCount: number;
    totalAnalyzed: number;
  } | null;
  batchSaveNotice: string | null;
  isClassifyingBatch: boolean;
  onTriggerCsvUpload: () => void;
  onLoadSampleDataset: () => void;
  onDownloadSampleCsv: () => void;
  onClearDataset: () => void;
  onClassifyBatch: () => void;
}

type ProtocolFilter = 'ALL' | ProtocolType;
type SortField = 'rowNumber' | 'durationMs' | 'srcBytes' | 'packetCount';

const PAGE_SIZE = 20;

export function DatasetInspectorView({
  records,
  summary,
  parseError,
  batchError,
  batchModelInfo,
  batchSaveNotice,
  isClassifyingBatch,
  onTriggerCsvUpload,
  onLoadSampleDataset,
  onDownloadSampleCsv,
  onClearDataset,
  onClassifyBatch,
}: DatasetInspectorViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [protocolFilter, setProtocolFilter] = useState<ProtocolFilter>('ALL');
  const [sortField, setSortField] = useState<SortField>('rowNumber');
  const [sortDesc, setSortDesc] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedFlow, setSelectedFlow] = useState<NetworkFlowRecord | null>(null);

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = records.filter((row) => {
      if (protocolFilter !== 'ALL' && row.protocol !== protocolFilter) {
        return false;
      }

      if (!query) return true;

      return (
        row.srcIp.toLowerCase().includes(query) ||
        row.dstIp.toLowerCase().includes(query) ||
        String(row.dstPort).includes(query) ||
        String(row.srcPort).includes(query) ||
        row.protocol.toLowerCase().includes(query) ||
        row.tcpFlags.toLowerCase().includes(query)
      );
    });

    return [...filtered].sort((a, b) => {
      const diff = a[sortField] - b[sortField];
      return sortDesc ? -diff : diff;
    });
  }, [records, searchQuery, protocolFilter, sortField, sortDesc]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredRecords.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleFilterChange = (next: ProtocolFilter) => {
    setProtocolFilter(next);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Parse Error Alert */}
      {parseError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {parseError}
        </div>
      )}

      {/* Batch Inference Error Alert */}
      {batchError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          {batchError}
        </div>
      )}

      {/* Batch Inference Result Summary */}
      {batchModelInfo && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {batchModelInfo.modelName}
          </span>{' '}
          analyzed {batchModelInfo.totalAnalyzed.toLocaleString()} flows ({batchModelInfo.suspiciousCount.toLocaleString()} flagged suspicious).
          {batchModelInfo.isSyntheticDemo && (
            <span className="ml-2 font-medium text-amber-600 dark:text-amber-400">
              Synthetic Demonstration Model (not real CIC-IDS2017 data).
            </span>
          )}
          {batchSaveNotice && (
            <span className="ml-2 text-slate-500 dark:text-slate-400">
              · {batchSaveNotice}
            </span>
          )}
        </div>
      )}

      {/* Toolbar: Dataset Actions + Search + Filter */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Network Flow CSV Table
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {summary
                ? `${summary.fileName} · ${summary.totalRows.toLocaleString()} parsed flows · ${formatBytes(summary.fileSizeBytes)}`
                : 'Upload a CSV file or load the sample template to inspect individual flow records.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onTriggerCsvUpload}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload CSV</span>
            </button>

            <button
              type="button"
              onClick={onDownloadSampleCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sample CSV</span>
            </button>

            {records.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onClassifyBatch}
                  disabled={isClassifyingBatch}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
                >
                  <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isClassifyingBatch ? 'Classifying...' : 'Classify Flows'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportFlowsToCsv(filteredRecords)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export Filtered</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFlow(null);
                    onClearDataset();
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/50 dark:bg-slate-800 dark:text-rose-300 dark:hover:bg-rose-950/40 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Filter & Search Bar */}
        {records.length > 0 && (
          <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
            {/* Search Input */}
            <div className="relative w-full lg:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Filter by IP, port, flag..."
                aria-label="Search parsed network flows"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Protocol Segmented Filter */}
              <div
                role="group"
                aria-label="Filter by protocol"
                className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950"
              >
                {(['ALL', 'TCP', 'UDP', 'ICMP', 'OTHER'] as ProtocolFilter[]).map(
                  (proto) => (
                    <button
                      key={proto}
                      type="button"
                      onClick={() => handleFilterChange(proto)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        protocolFilter === proto
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {proto}
                    </button>
                  )
                )}
              </div>

              {/* Sort Controls */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="sort-field"
                  className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap"
                >
                  Sort:
                </label>
                <select
                  id="sort-field"
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="rowNumber">Row Order</option>
                  <option value="durationMs">Duration (ms)</option>
                  <option value="srcBytes">Source Bytes</option>
                  <option value="packetCount">Packet Count</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortDesc((prev) => !prev)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {sortDesc ? 'Desc' : 'Asc'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Empty State vs Data Grid */}
      {records.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto max-w-md space-y-4">
            <FileSpreadsheet
              className="mx-auto h-10 w-10 text-slate-400"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                No Traffic Flows Loaded
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Upload your own network flow CSV or load the sample academic CSV to inspect columns,
                filter protocols, and export subsets.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onTriggerCsvUpload}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload CSV</span>
              </button>
              <button
                type="button"
                onClick={onLoadSampleDataset}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <span>Load Sample Template</span>
              </button>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Table Container */}
          <section
            className={`rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 ${
              selectedFlow ? 'xl:col-span-8' : 'xl:col-span-12'
            }`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-4 py-3 font-medium whitespace-nowrap">#</th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">Source IP</th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">Destination IP</th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">Proto</th>
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">Dst Port</th>
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">Duration</th>
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">Src Bytes</th>
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">Packets</th>
                    <th className="px-4 py-3 font-medium whitespace-nowrap">ML Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {paginatedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        No flow records match your current search or protocol filter.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row) => {
                      const isSelected = selectedFlow?.id === row.id;
                      return (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedFlow(row)}
                          className={`h-10 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-sky-50 dark:bg-sky-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {row.rowNumber}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {row.srcIp}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {row.dstIp}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                            {row.protocol}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.dstPort}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.durationMs.toLocaleString()} ms
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.srcBytes.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.packetCount.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {row.predictedClass ? (
                              <span
                                className={`font-medium ${
                                  row.classificationState === 'suspicious'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {row.predictedClass}
                                {row.riskCategory ? ` · ${row.riskCategory}` : ''}
                              </span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400">
                                Pending ML Backend
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span className="tabular-nums">
                Showing {filteredRecords.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredRecords.length)} of{' '}
                {filteredRecords.length.toLocaleString()} flows
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </button>
                <span className="font-mono tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          {/* Selected Row Feature Inspector */}
          {selectedFlow && (
            <aside className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 xl:col-span-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Flow #{selectedFlow.rowNumber} Details
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    {selectedFlow.srcIp} → {selectedFlow.dstIp}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFlow(null)}
                  aria-label="Close flow detail panel"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <div className="font-medium text-slate-700 dark:text-slate-300">
                    Classification Status
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    {selectedFlow.predictedClass
                      ? `${selectedFlow.predictedClass} · ${selectedFlow.confidenceScore ?? 0}% confidence · Risk: ${selectedFlow.riskCategory ?? 'Low'}`
                      : 'Awaiting Module 2 FastAPI + scikit-learn inference. No prediction is fabricated locally.'}
                  </p>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Parsed CSV Attributes
                  </h4>
                  <dl className="divide-y divide-slate-100 border-t border-b border-slate-100 text-xs dark:divide-slate-800 dark:border-slate-800">
                    {Object.entries(selectedFlow.rawFields).map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between gap-4 py-2">
                        <dt className="truncate font-mono text-slate-500 dark:text-slate-400">
                          {key}
                        </dt>
                        <dd className="truncate font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {value || '—'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
