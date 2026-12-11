import type {
  DatasetSummary,
  NetworkFlowRecord,
  PortFrequency,
  ProtocolType,
} from '../types/traffic';

/**
 * Common well-known port labels for readable academic inspection.
 */
const WELL_KNOWN_PORTS: Record<number, string> = {
  20: 'FTP-Data',
  21: 'FTP',
  22: 'SSH',
  23: 'Telnet',
  25: 'SMTP',
  53: 'DNS',
  80: 'HTTP',
  110: 'POP3',
  143: 'IMAP',
  443: 'HTTPS',
  445: 'SMB',
  993: 'IMAPS',
  1433: 'MSSQL',
  3306: 'MySQL',
  3389: 'RDP',
  5432: 'PostgreSQL',
  6379: 'Redis',
  8000: 'FastAPI/Alt-HTTP',
  8080: 'HTTP-Proxy',
};

/**
 * Parses a single CSV line while respecting quoted values containing commas.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

/**
 * Normalizes column header names so standard datasets (CICIDS2017, UNSW-NB15,
 * NSL-KDD, or custom flow exports) map cleanly without rigid header spelling.
 */
function normalizeKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findField(
  rowMap: Record<string, string>,
  candidates: string[],
  fallback = ''
): string {
  for (const key of candidates) {
    if (rowMap[key] !== undefined && rowMap[key] !== '') {
      return rowMap[key];
    }
  }
  return fallback;
}

function parseNumeric(value: string, fallback = 0): number {
  const cleaned = value.replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeProtocol(raw: string): ProtocolType {
  const upper = raw.trim().toUpperCase();
  if (upper === 'TCP' || upper === '6') return 'TCP';
  if (upper === 'UDP' || upper === '17') return 'UDP';
  if (upper === 'ICMP' || upper === '1') return 'ICMP';
  return 'OTHER';
}

export interface ParsedCsvResult {
  records: NetworkFlowRecord[];
  summary: DatasetSummary;
}

/**
 * Parses raw CSV text into typed NetworkFlowRecord items and computes
 * deterministic descriptive statistics directly from the file contents.
 */
export function parseNetworkFlowCsv(
  csvText: string,
  fileName: string,
  fileSizeBytes: number
): ParsedCsvResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    throw new Error(
      'The CSV file must contain a header row and at least one network flow record.'
    );
  }

  const rawHeaders = parseCsvLine(lines[0]);
  const normalizedHeaders = rawHeaders.map(normalizeKey);

  const records: NetworkFlowRecord[] = [];
  const maxRowsToParse = Math.min(lines.length - 1, 5000);

  for (let i = 1; i <= maxRowsToParse; i += 1) {
    const values = parseCsvLine(lines[i]);
    if (values.length === 0 || (values.length === 1 && values[0] === '')) {
      continue;
    }

    const normalizedMap: Record<string, string> = {};
    const rawFields: Record<string, string> = {};

    rawHeaders.forEach((header, idx) => {
      const val = values[idx] ?? '';
      rawFields[header] = val;
      normalizedMap[normalizedHeaders[idx]] = val;
    });

    const timestamp = findField(
      normalizedMap,
      ['timestamp', 'time', 'starttime', 'flowstart'],
      `Row ${i}`
    );
    const srcIp = findField(
      normalizedMap,
      ['srcip', 'sourceip', 'sip', 'srcaddr', 'src'],
      '0.0.0.0'
    );
    const dstIp = findField(
      normalizedMap,
      ['dstip', 'destinationip', 'dip', 'dstaddr', 'dst'],
      '0.0.0.0'
    );
    const srcPort = parseNumeric(
      findField(normalizedMap, ['srcport', 'sourceport', 'sport'], '0'),
      0
    );
    const dstPort = parseNumeric(
      findField(normalizedMap, ['dstport', 'destinationport', 'dport', 'port'], '0'),
      0
    );
    const protocol = normalizeProtocol(
      findField(normalizedMap, ['protocol', 'protocoltype', 'proto'], 'OTHER')
    );
    const durationMs = parseNumeric(
      findField(normalizedMap, ['durationms', 'duration', 'flowduration', 'dur'], '0'),
      0
    );
    const srcBytes = parseNumeric(
      findField(
        normalizedMap,
        ['srcbytes', 'sbytes', 'totlenfwdpkts', 'fwdbytes'],
        '0'
      ),
      0
    );
    const dstBytes = parseNumeric(
      findField(
        normalizedMap,
        ['dstbytes', 'dbytes', 'totlenbwdpkts', 'bwdbytes'],
        '0'
      ),
      0
    );
    const packetCount = parseNumeric(
      findField(
        normalizedMap,
        ['packetcount', 'packets', 'totpkts', 'count', 'spkts'],
        '1'
      ),
      1
    );
    const tcpFlags = findField(
      normalizedMap,
      ['tcpflags', 'flags', 'flag'],
      '—'
    );

    records.push({
      id: `flow-${i}`,
      rowNumber: i,
      timestamp,
      srcIp,
      dstIp,
      srcPort,
      dstPort,
      protocol,
      durationMs,
      srcBytes,
      dstBytes,
      packetCount,
      tcpFlags,
      classificationState: 'pending_backend',
      predictedClass: null,
      confidenceScore: null,
      rawFields,
    });
  }

  if (records.length === 0) {
    throw new Error('No valid data rows were found beneath the CSV header.');
  }

  const summary = computeDatasetSummary(
    records,
    rawHeaders,
    fileName,
    fileSizeBytes
  );

  return { records, summary };
}

/**
 * Computes real summary statistics from parsed flow records.
 */
export function computeDatasetSummary(
  records: NetworkFlowRecord[],
  columns: string[],
  fileName: string,
  fileSizeBytes: number
): DatasetSummary {
  const sourceIps = new Set<string>();
  const destinationIps = new Set<string>();
  const protocolCounts: Record<ProtocolType, number> = {
    TCP: 0,
    UDP: 0,
    ICMP: 0,
    OTHER: 0,
  };
  const portCounter = new Map<number, number>();

  let totalBytes = 0;
  let totalDuration = 0;

  for (const row of records) {
    if (row.srcIp && row.srcIp !== '0.0.0.0') sourceIps.add(row.srcIp);
    if (row.dstIp && row.dstIp !== '0.0.0.0') destinationIps.add(row.dstIp);
    protocolCounts[row.protocol] += 1;
    totalBytes += row.srcBytes + row.dstBytes;
    totalDuration += row.durationMs;

    if (row.dstPort > 0) {
      portCounter.set(row.dstPort, (portCounter.get(row.dstPort) ?? 0) + 1);
    }
  }

  const topDestinationPorts: PortFrequency[] = Array.from(portCounter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([port, count]) => ({
      port,
      serviceLabel: WELL_KNOWN_PORTS[port] ?? 'Custom/Ephemeral',
      count,
    }));

  return {
    fileName,
    fileSizeBytes,
    loadedAt: new Date().toISOString(),
    totalRows: records.length,
    columns,
    uniqueSourceIps: sourceIps.size,
    uniqueDestinationIps: destinationIps.size,
    totalBytes,
    avgDurationMs: records.length > 0 ? Math.round(totalDuration / records.length) : 0,
    protocolCounts,
    topDestinationPorts,
  };
}

/**
 * Formats byte sizes cleanly for UI display.
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

/**
 * Generates a realistic academic test CSV template (raw network flow features only,
 * no fabricated ML predictions) so examiners can test CSV parsing right away.
 */
export function generateSampleCsvContent(): string {
  const header =
    'timestamp,src_ip,dst_ip,src_port,dst_port,protocol,duration_ms,src_bytes,dst_bytes,packet_count,tcp_flags';
  const rows = [
    '2026-12-04T09:00:01Z,192.168.1.14,10.0.0.5,51422,443,TCP,128,2450,18420,24,ACK-PSH',
    '2026-12-04T09:00:03Z,192.168.1.28,10.0.0.12,49184,80,TCP,94,812,6210,12,ACK',
    '2026-12-04T09:00:04Z,203.0.113.45,10.0.0.5,60112,22,TCP,14,120,0,3,SYN',
    '2026-12-04T09:00:05Z,203.0.113.45,10.0.0.5,60113,23,TCP,11,120,0,3,SYN',
    '2026-12-04T09:00:05Z,203.0.113.45,10.0.0.5,60114,3389,TCP,12,120,0,3,SYN',
    '2026-12-04T09:00:07Z,192.168.1.19,10.0.0.2,53411,53,UDP,18,74,216,2,NONE',
    '2026-12-04T09:00:09Z,198.51.100.77,10.0.0.8,44102,80,TCP,4210,184000,1240,310,SYN-ACK',
    '2026-12-04T09:00:12Z,192.168.1.40,10.0.0.15,55091,5432,TCP,340,1480,9820,19,ACK-PSH',
    '2026-12-04T09:00:14Z,198.51.100.89,10.0.0.1,0,0,ICMP,6,64,64,2,ECHO',
    '2026-12-04T09:00:16Z,192.168.1.14,10.0.0.5,51488,443,TCP,215,3120,24800,31,ACK-PSH',
    '2026-12-04T09:00:18Z,203.0.113.90,10.0.0.12,38910,3306,TCP,22,180,96,4,SYN-RST',
    '2026-12-04T09:00:21Z,192.168.1.33,10.0.0.2,61204,53,UDP,15,68,192,2,NONE',
  ];

  return [header, ...rows].join('\n');
}

export function downloadSampleCsv(): void {
  const csv = generateSampleCsvContent();
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'cybershield_sample_flows.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports filtered NetworkFlowRecord rows to a downloadable CSV file.
 */
export function exportFlowsToCsv(
  records: NetworkFlowRecord[],
  filename = 'cybershield_filtered_flows.csv'
): void {
  const headers = [
    'row_number',
    'timestamp',
    'src_ip',
    'dst_ip',
    'src_port',
    'dst_port',
    'protocol',
    'duration_ms',
    'src_bytes',
    'dst_bytes',
    'packet_count',
    'tcp_flags',
    'classification_status',
  ];

  const rows = records.map((r) => [
    r.rowNumber,
    `"${r.timestamp.replace(/"/g, '""')}"`,
    r.srcIp,
    r.dstIp,
    r.srcPort,
    r.dstPort,
    r.protocol,
    r.durationMs,
    r.srcBytes,
    r.dstBytes,
    r.packetCount,
    `"${r.tcpFlags.replace(/"/g, '""')}"`,
    r.predictedClass ?? 'Pending FastAPI ML Backend',
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
