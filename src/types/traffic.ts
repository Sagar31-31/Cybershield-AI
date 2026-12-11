/**
 * Core TypeScript definitions for CyberShield AI.
 * Keeps frontend data structures aligned with the upcoming FastAPI + scikit-learn backend.
 */

export type DashboardView =
  | 'overview'
  | 'inspector'
  | 'single-flow'
  | 'history'
  | 'api-status'
  | 'architecture';

export type ProtocolType = 'TCP' | 'UDP' | 'ICMP' | 'OTHER';

export type ClassificationState =
  | 'pending_backend'
  | 'normal'
  | 'suspicious';

export type RiskCategory = 'Low' | 'Medium' | 'High' | 'Critical';

export interface NetworkFlowRecord {
  id: string;
  rowNumber: number;
  timestamp: string;
  srcIp: string;
  dstIp: string;
  srcPort: number;
  dstPort: number;
  protocol: ProtocolType;
  durationMs: number;
  srcBytes: number;
  dstBytes: number;
  packetCount: number;
  tcpFlags: string;
  /**
   * Honest state tracking: stays 'pending_backend' until the FastAPI
   * scikit-learn model returns a genuine prediction.
   */
  classificationState: ClassificationState;
  predictedClass: string | null;
  confidenceScore: number | null;
  riskCategory?: RiskCategory | null;
  rawFields: Record<string, string>;
}

export interface PortFrequency {
  port: number;
  serviceLabel: string;
  count: number;
}

export interface DatasetSummary {
  fileName: string;
  fileSizeBytes: number;
  loadedAt: string;
  totalRows: number;
  columns: string[];
  uniqueSourceIps: number;
  uniqueDestinationIps: number;
  totalBytes: number;
  avgDurationMs: number;
  protocolCounts: Record<ProtocolType, number>;
  topDestinationPorts: PortFrequency[];
}

export interface SingleFlowInput {
  srcIp: string;
  dstIp: string;
  srcPort: number;
  dstPort: number;
  protocol: ProtocolType;
  durationMs: number;
  srcBytes: number;
  dstBytes: number;
  packetCount: number;
  tcpFlags: string;
}

export interface BackendHealthState {
  status: 'unchecked' | 'checking' | 'connected' | 'unreachable';
  baseUrl: string;
  latencyMs: number | null;
  message: string;
  checkedAt: string | null;
  modelLoaded: boolean;
  modelName: string | null;
  isSyntheticDemo?: boolean;
  datasetSource?: string | null;
}

export interface SinglePredictionResponse {
  prediction: string;
  is_suspicious: boolean;
  confidence: number;
  risk_category: RiskCategory;
  model_name: string;
  is_synthetic_demo?: boolean;
  dataset_source?: string;
  analyzed_at: string;
}

export interface BatchPredictionItem extends SinglePredictionResponse {
  id: string | null;
  row_number: number | null;
  src_ip: string;
  dst_ip: string;
}

export interface BatchPredictionResponse {
  results: BatchPredictionItem[];
  summary: {
    total_analyzed: number;
    normal_count: number;
    suspicious_count: number;
    risk_breakdown: Record<RiskCategory, number>;
  };
  model_name: string;
  is_synthetic_demo: boolean;
  dataset_source: string;
  analyzed_at: string;
}
