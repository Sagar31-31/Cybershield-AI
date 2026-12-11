import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import type {
  BatchPredictionResponse,
  NetworkFlowRecord,
  RiskCategory,
  SingleFlowInput,
  SinglePredictionResponse,
} from '../types/traffic';

export interface ScanRecord {
  id: string;
  user_id: string;
  filename: string;
  total_flows: number;
  normal_count: number;
  suspicious_count: number;
  risk_breakdown: Record<RiskCategory, number>;
  dataset_source: string;
  created_at: string;
}

export interface ScanResultRecord {
  id: string;
  scan_id: string;
  user_id: string;
  source_ip: string;
  destination_ip: string;
  destination_port: number;
  protocol: string;
  prediction: string;
  confidence: number;
  risk_category: RiskCategory;
  created_at: string;
}

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase client is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
    );
  }
  return supabase;
}

/**
 * Ensures a corresponding row exists in public.profiles for the authenticated user.
 */
export async function ensureUserProfile(user: User): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('profiles').upsert(
    {
      id: user.id,
      email: user.email ?? '',
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Profile sync failed: ${error.message}`);
  }
}

/**
 * Persists a completed batch ML scan summary (scans) and its per-flow predictions (scan_results).
 */
export async function saveBatchScanToDatabase(params: {
  userId: string;
  filename: string;
  records: NetworkFlowRecord[];
  batchResponse: BatchPredictionResponse;
}): Promise<ScanRecord> {
  const client = requireClient();
  const { userId, filename, records, batchResponse } = params;

  const { data: scanRow, error: scanError } = await client
    .from('scans')
    .insert({
      user_id: userId,
      filename,
      total_flows: batchResponse.summary.total_analyzed,
      normal_count: batchResponse.summary.normal_count,
      suspicious_count: batchResponse.summary.suspicious_count,
      risk_breakdown: batchResponse.summary.risk_breakdown,
      dataset_source: batchResponse.dataset_source,
    })
    .select()
    .single();

  if (scanError || !scanRow) {
    throw new Error(
      `Failed to save scan summary: ${scanError?.message ?? 'Unknown error'}`
    );
  }

  const recordMap = new Map(records.map((r) => [r.id, r]));
  const resultRows = batchResponse.results.map((item) => {
    const original = item.id ? recordMap.get(item.id) : undefined;
    return {
      scan_id: scanRow.id,
      user_id: userId,
      source_ip: item.src_ip,
      destination_ip: item.dst_ip,
      destination_port: original?.dstPort ?? 0,
      protocol: original?.protocol ?? 'TCP',
      prediction: item.prediction,
      confidence: Number(item.confidence.toFixed(4)),
      risk_category: item.risk_category,
    };
  });

  // Insert in chunks of 500 to stay well within PostgREST payload limits
  const chunkSize = 500;
  for (let i = 0; i < resultRows.length; i += chunkSize) {
    const chunk = resultRows.slice(i, i + chunkSize);
    const { error: resultsError } = await client
      .from('scan_results')
      .insert(chunk);

    if (resultsError) {
      throw new Error(
        `Scan saved (${scanRow.id}), but saving flow rows failed: ${resultsError.message}`
      );
    }
  }

  return scanRow as ScanRecord;
}

/**
 * Persists a single flow prediction into scans + scan_results.
 */
export async function saveSingleFlowScanToDatabase(params: {
  userId: string;
  input: SingleFlowInput;
  prediction: SinglePredictionResponse;
}): Promise<ScanRecord> {
  const client = requireClient();
  const { userId, input, prediction } = params;

  const riskBreakdown: Record<RiskCategory, number> = {
    Low: 0,
    Medium: 0,
    High: 0,
    Critical: 0,
  };
  riskBreakdown[prediction.risk_category] = 1;

  const { data: scanRow, error: scanError } = await client
    .from('scans')
    .insert({
      user_id: userId,
      filename: `Single Flow (${input.srcIp} -> ${input.dstIp}:${input.dstPort})`,
      total_flows: 1,
      normal_count: prediction.is_suspicious ? 0 : 1,
      suspicious_count: prediction.is_suspicious ? 1 : 0,
      risk_breakdown: riskBreakdown,
      dataset_source: prediction.dataset_source ?? prediction.model_name,
    })
    .select()
    .single();

  if (scanError || !scanRow) {
    throw new Error(
      `Failed to save single flow scan: ${scanError?.message ?? 'Unknown error'}`
    );
  }

  const { error: resultError } = await client.from('scan_results').insert({
    scan_id: scanRow.id,
    user_id: userId,
    source_ip: input.srcIp,
    destination_ip: input.dstIp,
    destination_port: input.dstPort,
    protocol: input.protocol,
    prediction: prediction.prediction,
    confidence: Number(prediction.confidence.toFixed(4)),
    risk_category: prediction.risk_category,
  });

  if (resultError) {
    throw new Error(`Failed to save single flow result row: ${resultError.message}`);
  }

  return scanRow as ScanRecord;
}

/**
 * Retrieves the authenticated user's scan history (isolated by PostgreSQL RLS).
 */
export async function fetchUserScans(userId: string): Promise<ScanRecord[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('scans')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load scan history: ${error.message}`);
  }

  return (data ?? []) as ScanRecord[];
}

/**
 * Retrieves detailed flow classification rows for a specific scan ID.
 */
export async function fetchScanResults(
  scanId: string,
  userId: string
): Promise<ScanResultRecord[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('scan_results')
    .select('*')
    .eq('scan_id', scanId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to load scan details: ${error.message}`);
  }

  return (data ?? []) as ScanResultRecord[];
}

/**
 * Deletes a scan owned by the authenticated user (cascades to scan_results).
 */
export async function deleteUserScan(
  scanId: string,
  userId: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('scans')
    .delete()
    .eq('id', scanId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to delete scan: ${error.message}`);
  }
}
