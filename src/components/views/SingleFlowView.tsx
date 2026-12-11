import { useState, type FormEvent } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import { predictSingleFlow } from '../../services/apiClient';
import type {
  BackendHealthState,
  ProtocolType,
  SingleFlowInput,
  SinglePredictionResponse,
} from '../../types/traffic';

interface SingleFlowViewProps {
  backendHealth: BackendHealthState;
  onSaveSingleScan?: (
    input: SingleFlowInput,
    prediction: SinglePredictionResponse
  ) => Promise<void>;
}

const DEFAULT_FORM: SingleFlowInput = {
  srcIp: '192.168.1.24',
  dstIp: '10.0.0.5',
  srcPort: 52140,
  dstPort: 443,
  protocol: 'TCP',
  durationMs: 145,
  srcBytes: 1840,
  dstBytes: 12480,
  packetCount: 22,
  tcpFlags: 'ACK-PSH',
};

const PRESET_SCAN_FLOW: SingleFlowInput = {
  srcIp: '203.0.113.45',
  dstIp: '10.0.0.5',
  srcPort: 60114,
  dstPort: 22,
  protocol: 'TCP',
  durationMs: 9,
  srcBytes: 120,
  dstBytes: 0,
  packetCount: 3,
  tcpFlags: 'SYN',
};

export function SingleFlowView({
  backendHealth,
  onSaveSingleScan,
}: SingleFlowViewProps) {
  const [form, setForm] = useState<SingleFlowInput>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [predictionResult, setPredictionResult] =
    useState<SinglePredictionResponse | null>(null);

  const updateField = <K extends keyof SingleFlowInput>(
    field: K,
    value: SingleFlowInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setApiError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setApiError(null);
    setSaveNotice(null);
    setPredictionResult(null);

    try {
      const response = await predictSingleFlow(backendHealth.baseUrl, form);
      setPredictionResult(response);
      if (onSaveSingleScan) {
        try {
          await onSaveSingleScan(form, response);
          setSaveNotice('Saved to PostgreSQL Scan History.');
        } catch (dbErr) {
          setSaveNotice(
            dbErr instanceof Error
              ? `Prediction succeeded, but database save failed: ${dbErr.message}`
              : 'Prediction succeeded, but database save failed.'
          );
        }
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach FastAPI /api/v1/predict endpoint.';
      setApiError(
        `${message}. Start the Python FastAPI server (Module 2) at ${backendHealth.baseUrl} to receive real scikit-learn predictions.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const serializedPayload = JSON.stringify(
    {
      src_ip: form.srcIp,
      dst_ip: form.dstIp,
      src_port: form.srcPort,
      dst_port: form.dstPort,
      protocol: form.protocol,
      duration_ms: form.durationMs,
      src_bytes: form.srcBytes,
      dst_bytes: form.dstBytes,
      packet_count: form.packetCount,
      tcp_flags: form.tcpFlags,
    },
    null,
    2
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Input Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Single Flow Feature Input
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Enter network flow parameters to test the FastAPI inference request structure.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setForm(PRESET_SCAN_FLOW);
                setApiError(null);
                setPredictionResult(null);
              }}
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              Load SYN Example
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(DEFAULT_FORM);
                setApiError(null);
                setPredictionResult(null);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="srcIp"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Source IP Address
              </label>
              <input
                id="srcIp"
                type="text"
                required
                value={form.srcIp}
                onChange={(e) => updateField('srcIp', e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="dstIp"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Destination IP Address
              </label>
              <input
                id="dstIp"
                type="text"
                required
                value={form.dstIp}
                onChange={(e) => updateField('dstIp', e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="srcPort"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Source Port (0–65535)
              </label>
              <input
                id="srcPort"
                type="number"
                min={0}
                max={65535}
                required
                value={form.srcPort}
                onChange={(e) => updateField('srcPort', Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="dstPort"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Destination Port (0–65535)
              </label>
              <input
                id="dstPort"
                type="number"
                min={0}
                max={65535}
                required
                value={form.dstPort}
                onChange={(e) => updateField('dstPort', Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="protocol"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Transport Protocol
              </label>
              <select
                id="protocol"
                value={form.protocol}
                onChange={(e) => updateField('protocol', e.target.value as ProtocolType)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="TCP">TCP</option>
                <option value="UDP">UDP</option>
                <option value="ICMP">ICMP</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="tcpFlags"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                TCP Flags
              </label>
              <input
                id="tcpFlags"
                type="text"
                value={form.tcpFlags}
                onChange={(e) => updateField('tcpFlags', e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="durationMs"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Flow Duration (ms)
              </label>
              <input
                id="durationMs"
                type="number"
                min={0}
                required
                value={form.durationMs}
                onChange={(e) => updateField('durationMs', Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="packetCount"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Packet Count
              </label>
              <input
                id="packetCount"
                type="number"
                min={1}
                required
                value={form.packetCount}
                onChange={(e) => updateField('packetCount', Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="srcBytes"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Source Bytes
              </label>
              <input
                id="srcBytes"
                type="number"
                min={0}
                required
                value={form.srcBytes}
                onChange={(e) => updateField('srcBytes', Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="dstBytes"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Destination Bytes
              </label>
              <input
                id="dstBytes"
                type="number"
                min={0}
                required
                value={form.dstBytes}
                onChange={(e) => updateField('dstBytes', Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? 'Sending Request...' : 'Send to FastAPI Predict'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Right Column: Live Payload Preview & Real Response Area */}
      <aside className="space-y-6 lg:col-span-5">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            REST Payload Preview
          </h3>
          <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
            POST {backendHealth.baseUrl}/api/v1/predict
          </p>
          <pre className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
            {serializedPayload}
          </pre>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Backend Classification Response
          </h3>

          {apiError && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
            >
              {apiError}
            </div>
          )}

          {predictionResult ? (
            <div className="mt-4 space-y-3">
              {predictionResult.is_synthetic_demo && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  Synthetic Demonstration Model: trained for API testing only (not real CIC-IDS2017 data).
                </div>
              )}
              <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500 dark:text-slate-400">Predicted Class</dt>
                  <dd
                    className={`font-semibold ${
                      predictionResult.is_suspicious
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {predictionResult.prediction}
                  </dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500 dark:text-slate-400">Confidence</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {(predictionResult.confidence * 100).toFixed(2)}%
                  </dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500 dark:text-slate-400">Risk Category</dt>
                  <dd
                    className={`font-semibold ${
                      predictionResult.risk_category === 'Critical' ||
                      predictionResult.risk_category === 'High'
                        ? 'text-rose-600 dark:text-rose-400'
                        : predictionResult.risk_category === 'Medium'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {predictionResult.risk_category}
                  </dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500 dark:text-slate-400">Model</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100">
                    {predictionResult.model_name}
                  </dd>
                </div>
              </dl>
              {saveNotice && (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {saveNotice}
                </p>
              )}
            </div>
          ) : (
            !apiError && (
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Submit the form above to send a real HTTP POST request to the FastAPI backend. No
                synthetic predictions are generated on the client.
              </p>
            )
          )}
        </section>
      </aside>
    </div>
  );
}
