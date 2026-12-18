import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ApiStatusView } from './components/views/ApiStatusView';
import { ArchitectureView } from './components/views/ArchitectureView';
import { DatasetInspectorView } from './components/views/DatasetInspectorView';
import { OverviewView } from './components/views/OverviewView';
import { ScanHistoryView } from './components/views/ScanHistoryView';
import { SingleFlowView } from './components/views/SingleFlowView';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import {
  checkBackendHealth,
  DEFAULT_BACKEND_URL,
  predictBatchFlows,
} from './services/apiClient';
import {
  ensureUserProfile,
  saveBatchScanToDatabase,
  saveSingleFlowScanToDatabase,
} from './services/scanHistoryService';
import type {
  BackendHealthState,
  DashboardView,
  DatasetSummary,
  NetworkFlowRecord,
  SingleFlowInput,
  SinglePredictionResponse,
} from './types/traffic';
import {
  downloadSampleCsv,
  generateSampleCsvContent,
  parseNetworkFlowCsv,
} from './utils/csvParser';

export default function App() {
  const [activeView, setActiveView] = useState<DashboardView>('overview');
  const [isDark, setIsDark] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Supabase Authentication state (never mocked)
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const [records, setRecords] = useState<NetworkFlowRecord[]>([]);
  const [summary, setSummary] = useState<DatasetSummary | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchSaveNotice, setBatchSaveNotice] = useState<string | null>(null);
  const [isClassifyingBatch, setIsClassifyingBatch] = useState(false);
  const [batchModelInfo, setBatchModelInfo] = useState<{
    modelName: string;
    isSyntheticDemo: boolean;
    datasetSource: string;
    suspiciousCount: number;
    totalAnalyzed: number;
  } | null>(null);

  const [backendHealth, setBackendHealth] = useState<BackendHealthState>({
    status: 'unchecked',
    baseUrl: DEFAULT_BACKEND_URL,
    latencyMs: null,
    message:
      'Click "Check API" once the Python FastAPI backend (Module 2) is running.',
    checkedAt: null,
    modelLoaded: false,
    modelName: null,
    isSyntheticDemo: false,
    datasetSource: null,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Subscribe to real Supabase session persistence and auth state transitions
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      setSession(null);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        setAuthLoading(false);
        if (data.session?.user) {
          void ensureUserProfile(data.session.user).catch(() => {
            // Profile trigger handles initial creation; ignore transient sync errors
          });
        }
      })
      .catch(() => {
        if (mounted) {
          setAuthLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
        setActiveView('overview');
      }
      setSession(nextSession);
      if (nextSession?.user) {
        void ensureUserProfile(nextSession.user).catch(() => {
          // Profile trigger handles initial creation
        });
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setRecords([]);
    setSummary(null);
    setBatchModelInfo(null);
    setBatchSaveNotice(null);
    setActiveView('overview');
  };

  const handleTriggerCsvUpload = () => {
    fileInputRef.current?.click();
  };

  const handleCsvFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseNetworkFlowCsv(text, file.name, file.size);
      setRecords(parsed.records);
      setSummary(parsed.summary);
      setParseError(null);
      setBatchError(null);
      setBatchSaveNotice(null);
      setBatchModelInfo(null);
      setActiveView('inspector');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to parse the selected CSV file.';
      setParseError(msg);
      setActiveView('inspector');
    }
  };

  const handleLoadSampleDataset = () => {
    const sampleText = generateSampleCsvContent();
    const parsed = parseNetworkFlowCsv(
      sampleText,
      'cybershield_sample_flows.csv',
      new Blob([sampleText]).size
    );
    setRecords(parsed.records);
    setSummary(parsed.summary);
    setParseError(null);
    setBatchError(null);
    setBatchSaveNotice(null);
    setBatchModelInfo(null);
  };

  const handleClearDataset = () => {
    setRecords([]);
    setSummary(null);
    setParseError(null);
    setBatchError(null);
    setBatchSaveNotice(null);
    setBatchModelInfo(null);
  };

  const handleClassifyBatch = async () => {
    if (records.length === 0) return;
    setIsClassifyingBatch(true);
    setBatchError(null);
    setBatchSaveNotice(null);

    try {
      const response = await predictBatchFlows(backendHealth.baseUrl, records);
      const resultMap = new Map(
        response.results.map((item) => [item.id ?? String(item.row_number), item])
      );

      setRecords((prev) =>
        prev.map((row) => {
          const match = resultMap.get(row.id) ?? resultMap.get(String(row.rowNumber));
          if (!match) return row;
          return {
            ...row,
            classificationState: match.is_suspicious ? 'suspicious' : 'normal',
            predictedClass: match.prediction,
            confidenceScore: Math.round(match.confidence * 1000) / 10,
            riskCategory: match.risk_category,
          };
        })
      );

      setBatchModelInfo({
        modelName: response.model_name,
        isSyntheticDemo: response.is_synthetic_demo,
        datasetSource: response.dataset_source,
        suspiciousCount: response.summary.suspicious_count,
        totalAnalyzed: response.summary.total_analyzed,
      });

      if (session?.user) {
        try {
          await saveBatchScanToDatabase({
            userId: session.user.id,
            filename: summary?.fileName ?? 'uploaded_flows.csv',
            records,
            batchResponse: response,
          });
          setBatchSaveNotice('Saved to Scan History');
        } catch (dbErr) {
          setBatchSaveNotice(
            dbErr instanceof Error
              ? `Database save failed: ${dbErr.message}`
              : 'Database save failed'
          );
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to reach FastAPI /api/v1/predict/batch.';
      setBatchError(
        `${msg}. Ensure the FastAPI server is running at ${backendHealth.baseUrl}.`
      );
    } finally {
      setIsClassifyingBatch(false);
    }
  };

  const handleSaveSingleScan = async (
    input: SingleFlowInput,
    prediction: SinglePredictionResponse
  ) => {
    if (!session?.user) return;
    await saveSingleFlowScanToDatabase({
      userId: session.user.id,
      input,
      prediction,
    });
  };

  const handleRunHealthCheck = async (urlOverride?: string) => {
    const targetUrl = urlOverride ?? backendHealth.baseUrl;
    setBackendHealth((prev) => ({
      ...prev,
      status: 'checking',
      baseUrl: targetUrl,
    }));

    const result = await checkBackendHealth(targetUrl);
    setBackendHealth(result);
  };

  
  // Automatically check backend health after authentication
  useEffect(() => {
    if (!session?.user?.id) return;

    let isCurrent = true;

    const runAutomaticHealthCheck = async () => {
      const targetUrl = DEFAULT_BACKEND_URL;

      setBackendHealth((prev) => ({
        ...prev,
        status: 'checking',
        baseUrl: targetUrl,
      }));

      const result = await checkBackendHealth(targetUrl);

      if (isCurrent) {
        setBackendHealth(result);
      }
    };

    void runAutomaticHealthCheck();

    return () => {
      isCurrent = false;
    };
  }, [session?.user?.id]);

  const handleUpdateBaseUrl = (nextUrl: string) => {
    setBackendHealth((prev) => ({
      ...prev,
      baseUrl: nextUrl.trim(),
    }));
  };

  const userEmail = session?.user?.email ?? '';
  const userId = session?.user?.id ?? '';

  return (
    <ProtectedRoute
      session={session}
      authLoading={authLoading}
      isPasswordRecovery={isPasswordRecovery}
      isDark={isDark}
      onToggleTheme={() => setIsDark((prev) => !prev)}
      onPasswordUpdated={() => setIsPasswordRecovery(false)}
    >
      <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Hidden global CSV file input triggered by TopBar or View CTAs */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleCsvFileSelected}
          className="hidden"
          aria-hidden="true"
        />

        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          backendHealth={backendHealth}
          loadedRowsCount={records.length}
          userEmail={userEmail}
          onSignOut={() => void handleSignOut()}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            activeView={activeView}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onTriggerCsvUpload={handleTriggerCsvUpload}
            onCheckApiHealth={() => handleRunHealthCheck()}
            isCheckingApi={backendHealth.status === 'checking'}
          />

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {activeView === 'overview' && (
              <OverviewView
                summary={summary}
                backendHealth={backendHealth}
                onTriggerCsvUpload={handleTriggerCsvUpload}
                onLoadSampleDataset={handleLoadSampleDataset}
                onDownloadSampleCsv={downloadSampleCsv}
                onNavigate={setActiveView}
              />
            )}

            {activeView === 'inspector' && (
              <DatasetInspectorView
                records={records}
                summary={summary}
                parseError={parseError}
                batchError={batchError}
                batchModelInfo={batchModelInfo}
                batchSaveNotice={batchSaveNotice}
                isClassifyingBatch={isClassifyingBatch}
                onTriggerCsvUpload={handleTriggerCsvUpload}
                onLoadSampleDataset={handleLoadSampleDataset}
                onDownloadSampleCsv={downloadSampleCsv}
                onClearDataset={handleClearDataset}
                onClassifyBatch={handleClassifyBatch}
              />
            )}

            {activeView === 'single-flow' && (
              <SingleFlowView
                backendHealth={backendHealth}
                onSaveSingleScan={handleSaveSingleScan}
              />
            )}

            {activeView === 'history' && (
              <ScanHistoryView userId={userId} onNavigate={setActiveView} />
            )}

            {activeView === 'api-status' && (
              <ApiStatusView
                backendHealth={backendHealth}
                onUpdateBaseUrl={handleUpdateBaseUrl}
                onRunHealthCheck={handleRunHealthCheck}
              />
            )}

            {activeView === 'architecture' && <ArchitectureView />}
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
