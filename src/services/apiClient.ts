import type {
  BackendHealthState,
  BatchPredictionResponse,
  NetworkFlowRecord,
  SingleFlowInput,
  SinglePredictionResponse,
} from '../types/traffic';

function resolveDefaultBackendUrl(): string {
  const envUrl = (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim();
  if (envUrl && /^(https?:\/\/.+|\/.+)/i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api-backend`;
  }
  return 'http://127.0.0.1:8001';
}

export const DEFAULT_BACKEND_URL = resolveDefaultBackendUrl();

/**
 * Performs a real HTTP GET /health request against the configured FastAPI URL.
 * Never fabricates a "connected" status; reports actual network reachability.
 */
export async function checkBackendHealth(
  baseUrl: string
): Promise<BackendHealthState> {
  const normalizedUrl = baseUrl.trim().replace(/\/+$/, '');
  const startedAt = performance.now();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(`${normalizedUrl}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const latencyMs = Math.round(performance.now() - startedAt);

    if (!response.ok) {
      return {
        status: 'unreachable',
        baseUrl: normalizedUrl,
        latencyMs,
        message: `FastAPI responded with HTTP ${response.status}. Verify the /health endpoint.`,
        checkedAt: new Date().toISOString(),
        modelLoaded: false,
        modelName: null,
        isSyntheticDemo: false,
        datasetSource: null,
      };
    }

    const data = (await response.json()) as {
      status?: string;
      model_loaded?: boolean;
      model_name?: string;
      is_synthetic_demo?: boolean;
      dataset_source?: string | null;
      error?: string | null;
    };

    return {
      status: 'connected',
      baseUrl: normalizedUrl,
      latencyMs,
      message: data.model_loaded
        ? 'Connected to FastAPI backend service with trained model loaded.'
        : data.error ||
          'Connected to FastAPI, but no trained model artifact is loaded yet.',
      checkedAt: new Date().toISOString(),
      modelLoaded: Boolean(data.model_loaded),
      modelName: data.model_name ?? null,
      isSyntheticDemo: Boolean(data.is_synthetic_demo),
      datasetSource: data.dataset_source ?? null,
    };
  } catch (error) {
    const isAbort = error instanceof DOMException && error.name === 'AbortError';
    return {
      status: 'unreachable',
      baseUrl: normalizedUrl,
      latencyMs: null,
      message: isAbort
        ? 'Connection timed out after 4s. FastAPI backend is not running at this URL.'
        : 'Backend unreachable. Start the Python FastAPI server (Module 2) to run ML predictions.',
      checkedAt: new Date().toISOString(),
      modelLoaded: false,
      modelName: null,
      isSyntheticDemo: false,
      datasetSource: null,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    if (body.detail) return body.detail;
  } catch {
    // Ignore non-JSON error bodies
  }
  return `FastAPI inference failed with status ${response.status}`;
}

/**
 * Sends a single network flow feature payload to FastAPI POST /api/v1/predict.
 * Throws a clear error if the backend module is not yet running.
 */
export async function predictSingleFlow(
  baseUrl: string,
  payload: SingleFlowInput
): Promise<SinglePredictionResponse> {
  const normalizedUrl = baseUrl.trim().replace(/\/+$/, '');
  const response = await fetch(`${normalizedUrl}/api/v1/predict`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      src_ip: payload.srcIp,
      dst_ip: payload.dstIp,
      src_port: payload.srcPort,
      dst_port: payload.dstPort,
      protocol: payload.protocol,
      duration_ms: payload.durationMs,
      src_bytes: payload.srcBytes,
      dst_bytes: payload.dstBytes,
      packet_count: payload.packetCount,
      tcp_flags: payload.tcpFlags,
    }),
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  return (await response.json()) as SinglePredictionResponse;
}

/**
 * Sends parsed CSV network flows to FastAPI POST /api/v1/predict/batch.
 */
export async function predictBatchFlows(
  baseUrl: string,
  records: NetworkFlowRecord[]
): Promise<BatchPredictionResponse> {
  const normalizedUrl = baseUrl.trim().replace(/\/+$/, '');
  const response = await fetch(`${normalizedUrl}/api/v1/predict/batch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      flows: records.map((r) => ({
        id: r.id,
        row_number: r.rowNumber,
        src_ip: r.srcIp,
        dst_ip: r.dstIp,
        src_port: r.srcPort,
        dst_port: r.dstPort,
        protocol: r.protocol,
        duration_ms: r.durationMs,
        src_bytes: r.srcBytes,
        dst_bytes: r.dstBytes,
        packet_count: r.packetCount,
        tcp_flags: r.tcpFlags,
      })),
    }),
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  return (await response.json()) as BatchPredictionResponse;
}
