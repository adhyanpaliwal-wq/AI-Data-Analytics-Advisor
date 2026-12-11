import { useCallback, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  BarChart3,
  BrainCircuit,
  Briefcase,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Table2,
  Upload,
} from 'lucide-react';
import type { DatasetProfile, GeminiAnalysisResult } from './types/analytics';
import {
  buildAnalyzePayload,
  parseCsvString,
  parseUploadedFile,
  profileDataset,
} from './utils/datasetProfiler';
import { downloadHtmlReport, downloadMarkdownReport } from './utils/reportExporter';
import { SAMPLE_DATASETS, type SampleDatasetSpec } from './data/sampleDatasets';
import { OverviewSection } from './components/OverviewSection';
import { ProfilingSection } from './components/ProfilingSection';
import { QualitySection } from './components/QualitySection';
import { AlgorithmsSection } from './components/AlgorithmsSection';
import { InsightsSection } from './components/InsightsSection';
import { DataExplorerSection } from './components/DataExplorerSection';

type WorkspaceTab =
  | 'overview'
  | 'profiling'
  | 'quality'
  | 'algorithms'
  | 'insights'
  | 'explorer';

const WORKSPACE_NAV: Array<{
  id: WorkspaceTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Executive Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'profiling', label: 'Data Profiling & Charts', shortLabel: 'Profiling', icon: BarChart3 },
  { id: 'quality', label: 'Data Quality Audit', shortLabel: 'Data Quality', icon: ShieldCheck },
  { id: 'algorithms', label: 'ML & Statistical Advisor', shortLabel: 'ML Advisor', icon: BrainCircuit },
  { id: 'insights', label: 'Business Insights', shortLabel: 'Insights', icon: Briefcase },
  { id: 'explorer', label: 'Data Explorer', shortLabel: 'Explorer', icon: Table2 },
];

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestSeqRef = useRef(0);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [analysis, setAnalysis] = useState<GeminiAnalysisResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const runGeminiAnalysis = useCallback(async (computedProfile: DatasetProfile) => {
    const seq = ++requestSeqRef.current;
    setIsAnalyzing(true);
    setApiError(null);

    try {
      const payload = buildAnalyzePayload(computedProfile);
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (seq !== requestSeqRef.current) return;

      if (!response.ok) {
        throw new Error(data?.error || `Analysis request failed (${response.status}).`);
      }

      setAnalysis(data as GeminiAnalysisResult);
    } catch (err: unknown) {
      if (seq !== requestSeqRef.current) return;
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to complete Gemini AI analysis. Please retry.';
      setApiError(msg);
    } finally {
      if (seq === requestSeqRef.current) {
        setIsAnalyzing(false);
      }
    }
  }, []);

  const processFile = useCallback(
    async (file: File, sheetName?: string) => {
      setFileError(null);
      setApiError(null);
      setIsParsing(true);

      try {
        const parsed = await parseUploadedFile(file, sheetName);
        const computedProfile = profileDataset(file.name, file.size, parsed);
        setUploadedFile(file);
        setProfile(computedProfile);
        setAnalysis(null);
        setActiveTab('overview');
        setIsParsing(false);
        await runGeminiAnalysis(computedProfile);
      } catch (err: unknown) {
        setIsParsing(false);
        const message =
          err instanceof Error
            ? err.message
            : 'Could not read the uploaded file. Please ensure it is a valid CSV or Excel dataset.';
        setFileError(message);
      }
    },
    [runGeminiAnalysis]
  );

  const handleLoadSample = useCallback(
    async (sample: SampleDatasetSpec) => {
      setFileError(null);
      setApiError(null);
      setIsParsing(true);
      setUploadedFile(null);

      try {
        const csvText = sample.csvGenerator();
        const { headers, rows } = parseCsvString(csvText);
        const byteSize = new Blob([csvText]).size;
        const computedProfile = profileDataset(sample.fileName, byteSize, {
          headers,
          rows,
          fileFormat: 'Sample',
        });
        setProfile(computedProfile);
        setAnalysis(null);
        setActiveTab('overview');
        setIsParsing(false);
        await runGeminiAnalysis(computedProfile);
      } catch (err: unknown) {
        setIsParsing(false);
        setFileError(
          err instanceof Error ? err.message : 'Failed to load sample dataset.'
        );
      }
    },
    [runGeminiAnalysis]
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleReset = () => {
    requestSeqRef.current += 1;
    setUploadedFile(null);
    setProfile(null);
    setAnalysis(null);
    setFileError(null);
    setApiError(null);
    setIsParsing(false);
    setIsAnalyzing(false);
    setActiveTab('overview');
  };

  const handleSheetChange = (nextSheet: string) => {
    if (uploadedFile) {
      void processFile(uploadedFile, nextSheet);
    }
  };

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Upload CSV or Excel dataset"
      />

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-line Brand wordmark */}
        <button
          onClick={handleReset}
          className="text-base md:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left hover:text-blue-700 transition-colors"
        >
          AI Data Analytics Advisor
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        {profile ? (
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {WORKSPACE_NAV.slice(0, 5).map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  activeTab === item.id
                    ? 'text-slate-900 border-blue-700'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.shortLabel}
              </button>
            ))}
          </nav>
        ) : (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#upload-workbench"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Upload
            </a>
            <a
              href="#capabilities"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#sample-datasets"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Sample Datasets
            </a>
          </nav>
        )}

        {/* Zone 3: 1 Primary CTA */}
        <div className="shrink-0">
          <button
            onClick={triggerFilePicker}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {profile ? 'Upload New Dataset' : 'Upload Dataset'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      {!profile ? (
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 py-10 md:py-14 space-y-12">
          {/* Hero & Upload Workbench */}
          <section
            id="upload-workbench"
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
          >
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <div className="text-xs font-medium text-blue-700">
                Automated Data Profiling · ML Model Selection · Business Advisory
              </div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                Turn raw CSV and Excel datasets into clear machine learning and business strategy
              </h1>
              <p className="text-sm md:text-base text-slate-600 leading-relaxed max-w-xl">
                Upload any spreadsheet to automatically profile every column, audit data quality
                risks, and receive dynamically ranked machine learning algorithms, statistical
                methods, and executive decision insights powered by Gemini AI.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  onClick={triggerFilePicker}
                  disabled={isParsing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {isParsing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  Select CSV or Excel File
                </button>
                <a
                  href="#sample-datasets"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Try a Sample Dataset
                </a>
              </div>
            </div>

            {/* Interactive Dropzone */}
            <div className="lg:col-span-6 flex">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={triggerFilePicker}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerFilePicker();
                  }
                }}
                className={`w-full rounded-xl border-2 border-dashed p-8 flex flex-col items-center justify-center text-center transition-colors cursor-pointer bg-white ${
                  isDragging
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-300 hover:border-blue-500 hover:bg-slate-50/50'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-4">
                  {isParsing ? (
                    <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
                  ) : (
                    <FileSpreadsheet className="w-6 h-6 text-blue-700" />
                  )}
                </div>
                <div className="text-base font-semibold text-slate-900">
                  {isParsing
                    ? 'Reading and profiling your dataset...'
                    : 'Drop your CSV or Excel file here'}
                </div>
                <p className="mt-1.5 text-xs text-slate-500 max-w-sm leading-relaxed">
                  Supports <span className="font-mono text-slate-700">.csv</span>,{' '}
                  <span className="font-mono text-slate-700">.xlsx</span>, and{' '}
                  <span className="font-mono text-slate-700">.xls</span> workbooks. All rows and
                  columns are profiled automatically on upload.
                </p>

                {fileError && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-5 w-full max-w-md rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-left flex items-start gap-2.5 text-xs text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">File Upload Error</div>
                      <div className="mt-0.5">{fileError}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 4-Column Capability Strip */}
          <section
            id="capabilities"
            className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200"
          >
            <div className="p-5 space-y-1.5">
              <div className="text-xs font-mono text-slate-400">01</div>
              <h2 className="text-sm font-semibold text-slate-900">Automatic Data Profiling</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Reads every row and column to infer numeric, categorical, date, and ID types with
                summary statistics and correlation heatmaps.
              </p>
            </div>
            <div className="p-5 space-y-1.5">
              <div className="text-xs font-mono text-slate-400">02</div>
              <h2 className="text-sm font-semibold text-slate-900">Data Quality Auditing</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Flags missing cells, exact duplicate rows, mixed column types, IQR statistical
                outliers, and inconsistent category casing.
              </p>
            </div>
            <div className="p-5 space-y-1.5">
              <div className="text-xs font-mono text-slate-400">03</div>
              <h2 className="text-sm font-semibold text-slate-900">Dynamic ML Model Ranking</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Gemini AI evaluates your actual schema and sample rows to rank supervised,
                unsupervised, and time-series algorithms with suitability scores.
              </p>
            </div>
            <div className="p-5 space-y-1.5">
              <div className="text-xs font-mono text-slate-400">04</div>
              <h2 className="text-sm font-semibold text-slate-900">Executive Business Briefs</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Translates technical modeling options into plain-language business objectives,
                expected outcomes, and exportable reports.
              </p>
            </div>
          </section>

          {/* Sample Datasets Showcase */}
          <section id="sample-datasets" className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Sample Business Datasets for Demonstration
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load any demonstration dataset below to observe how statistical profiling and Gemini
                AI recommendations adapt dynamically to different business problems.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {SAMPLE_DATASETS.map((sample) => (
                <div
                  key={sample.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500">
                      {sample.domain} · {sample.rowCountLabel}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">
                      {sample.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {sample.description}
                    </p>
                  </div>

                  <button
                    onClick={() => void handleLoadSample(sample)}
                    disabled={isParsing}
                    className="w-full py-2 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-blue-700 hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Analyze {sample.title}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </main>
      ) : (
        /* Active Dashboard Workspace: Sidebar + Main Viewport */
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex w-64 shrink-0 bg-white border-r border-slate-200 flex-col justify-between p-4">
            <div className="space-y-6">
              {/* Active Dataset Summary */}
              <div className="pb-4 border-b border-slate-100 space-y-2">
                <div className="text-xs font-medium text-slate-500">Active Dataset</div>
                <div
                  className="text-sm font-semibold text-slate-900 truncate"
                  title={profile.datasetName}
                >
                  {profile.datasetName}
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500">
                  {profile.totalRows.toLocaleString()} rows × {profile.totalColumns} cols ·{' '}
                  {profile.fileFormat}
                </div>

                {profile.availableSheets && profile.availableSheets.length > 1 && (
                  <label className="block pt-1">
                    <span className="text-[11px] font-medium text-slate-500 block mb-1">
                      Excel Worksheet
                    </span>
                    <select
                      value={profile.sheetName}
                      onChange={(e) => handleSheetChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                    >
                      {profile.availableSheets.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {/* Workspace Navigation */}
              <nav className="space-y-1">
                {WORKSPACE_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 text-blue-800 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Export & Reset Actions */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <button
                onClick={() => downloadHtmlReport(profile, analysis)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download HTML Report
              </button>
              <button
                onClick={() => downloadMarkdownReport(profile, analysis)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Markdown
              </button>
              <button
                onClick={handleReset}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Workspace
              </button>
            </div>
          </aside>

          {/* Main Dashboard Viewport */}
          <main className="flex-1 min-w-0 p-5 md:p-8 max-w-[1280px] mx-auto w-full space-y-6">
            {/* Mobile Section Switcher & Compact Actions */}
            <div className="lg:hidden space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {WORKSPACE_NAV.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                      activeTab === item.id
                        ? 'bg-blue-700 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => downloadHtmlReport(profile, analysis)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  HTML Report
                </button>
                <button
                  onClick={() => downloadMarkdownReport(profile, analysis)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Markdown
                </button>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-600 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>

            {/* Workspace Title Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs text-slate-500">
                  {profile.datasetName}
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {profile.totalRows.toLocaleString()} rows × {profile.totalColumns} columns
                  </span>
                </div>
                <h1 className="mt-0.5 text-xl font-bold text-slate-900">
                  {WORKSPACE_NAV.find((n) => n.id === activeTab)?.label}
                </h1>
              </div>

              <div className="flex items-center gap-3">
                {isAnalyzing && (
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Running Gemini AI Advisory Analysis...</span>
                  </div>
                )}
                {!isAnalyzing && analysis && (
                  <button
                    onClick={() => void runGeminiAnalysis(profile)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Re-run AI Analysis
                  </button>
                )}
              </div>
            </div>

            {/* File or API Error Banners */}
            {fileError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">File Error</div>
                  <div className="mt-0.5">{fileError}</div>
                </div>
              </div>
            )}

            {apiError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-red-800">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Gemini AI Analysis Unavailable</div>
                    <div className="mt-0.5">{apiError}</div>
                  </div>
                </div>
                <button
                  onClick={() => void runGeminiAnalysis(profile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry AI Analysis
                </button>
              </div>
            )}

            {/* Active View */}
            {activeTab === 'overview' && (
              <OverviewSection
                profile={profile}
                analysis={analysis}
                isAnalyzing={isAnalyzing}
                onNavigateTab={setActiveTab}
              />
            )}
            {activeTab === 'profiling' && <ProfilingSection profile={profile} />}
            {activeTab === 'quality' && (
              <QualitySection
                profile={profile}
                guidance={analysis?.dataQualityGuidance}
                isAnalyzing={isAnalyzing}
              />
            )}
            {activeTab === 'algorithms' && (
              <AlgorithmsSection analysis={analysis} isAnalyzing={isAnalyzing} />
            )}
            {activeTab === 'insights' && (
              <InsightsSection analysis={analysis} isAnalyzing={isAnalyzing} />
            )}
            {activeTab === 'explorer' && <DataExplorerSection profile={profile} />}
          </main>
        </div>
      )}

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <span>AI Data Analytics Advisor · Automated Data Profiling & ML Decision Support</span>
        <span>Supports CSV, XLSX, and XLS datasets</span>
      </footer>
    </div>
  );
}
