import type { DatasetProfile, GeminiAnalysisResult } from '../types/analytics';
import { AlgorithmSuitabilityChart } from './Charts';

interface OverviewSectionProps {
  profile: DatasetProfile;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  onNavigateTab: (
    tab: 'overview' | 'profiling' | 'quality' | 'algorithms' | 'insights' | 'explorer'
  ) => void;
}

export function OverviewSection({
  profile,
  analysis,
  isAnalyzing,
  onNavigateTab,
}: OverviewSectionProps) {
  const criticalCount = profile.qualityIssues.filter((q) => q.severity === 'Critical').length;
  const moderateCount = profile.qualityIssues.filter((q) => q.severity === 'Moderate').length;

  return (
    <div className="space-y-8">
      {/* 5-Column Summary KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Records</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {profile.totalRows.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.fileFormat}
            {profile.sheetName ? ` · ${profile.sheetName}` : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Columns</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {profile.totalColumns}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.numericalColumnCount} num · {profile.categoricalColumnCount} cat
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Data Completeness</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {profile.completenessScore.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.totalMissingCells.toLocaleString()} missing cells
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Duplicate Rows</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {profile.duplicateRowCount.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.duplicateRowPercentage.toFixed(1)}% of total rows
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 md:col-span-1">
          <div className="text-xs font-medium text-slate-500">Quality Findings</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {profile.qualityIssues.length}
          </div>
          <div className="mt-1 text-xs tabular-nums">
            {criticalCount > 0 ? (
              <span className="text-red-700 font-medium">
                {criticalCount} Critical · {moderateCount} Moderate
              </span>
            ) : moderateCount > 0 ? (
              <span className="text-amber-700 font-medium">{moderateCount} Moderate</span>
            ) : (
              <span className="text-emerald-700 font-medium">Nominal health</span>
            )}
          </div>
        </div>
      </section>

      {/* AI Domain Summary & Top Recommendation */}
      <section className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        <div className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Dataset Intelligence & Domain Assessment
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {profile.datasetName} · {(profile.fileSizeBytes / 1024).toFixed(1)} KB
              </p>
            </div>
            {analysis?.algorithmRecommendations[0] && (
              <button
                onClick={() => onNavigateTab('algorithms')}
                className="px-3.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Inspect All {analysis.algorithmRecommendations.length} Ranked Models
              </button>
            )}
          </div>

          {isAnalyzing && !analysis ? (
            <div className="mt-4 space-y-2.5 animate-pulse">
              <div className="h-4 bg-slate-100 rounded w-11/12" />
              <div className="h-4 bg-slate-100 rounded w-4/5" />
            </div>
          ) : analysis ? (
            <p className="mt-4 text-sm leading-relaxed text-slate-700 max-w-4xl">
              {analysis.datasetDomainSummary}
            </p>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              Statistical profiling is complete. Trigger AI analysis to generate dataset-specific
              objectives and algorithm rankings.
            </p>
          )}
        </div>

        {/* Analytical Objectives & Best Algorithm Selection */}
        <div className="p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Identified Analytical Objectives & Best-Suited Algorithms
            </h3>
            <button
              onClick={() => onNavigateTab('insights')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Read Business Insights
            </button>
          </div>

          {isAnalyzing && !analysis ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="space-y-2 py-2">
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                  <div className="h-3 bg-slate-100 rounded w-full" />
                  <div className="h-3 bg-slate-100 rounded w-5/6" />
                </div>
              ))}
            </div>
          ) : analysis ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              {analysis.analyticalObjectives.map((obj, idx) => (
                <div
                  key={`${obj.objectiveTitle}-${idx}`}
                  className="pt-4 border-t border-slate-100 first:border-t-0 md:[&:nth-child(2)]:border-t-0"
                >
                  <div className="text-xs text-slate-500">
                    0{idx + 1}. {obj.category}
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">
                    {obj.objectiveTitle}
                  </h4>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {obj.businessValue}
                  </p>
                  <div className="mt-3 text-xs text-slate-700 space-y-1">
                    <div>
                      <span className="font-medium text-slate-900">Columns: </span>
                      <span className="font-mono text-slate-600">
                        {obj.targetVariableOrFeatures}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-700">Best Algorithm: </span>
                      <span className="font-semibold text-slate-900">{obj.bestAlgorithm}</span>
                      <span className="text-slate-600"> — {obj.bestAlgorithmRationale}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Two-Column Visual Snapshot: Algorithm Rankings + Data Quality Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Top Recommended Machine Learning Models
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Suitability scores calibrated to {profile.totalRows.toLocaleString()} rows and{' '}
                {profile.totalColumns} features
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('algorithms')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Full Model Comparison
            </button>
          </div>

          {isAnalyzing && !analysis ? (
            <div className="space-y-4 animate-pulse">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="space-y-1.5">
                  <div className="h-3 bg-slate-100 rounded w-1/3" />
                  <div className="h-2.5 bg-slate-100 rounded w-full" />
                </div>
              ))}
            </div>
          ) : analysis ? (
            <AlgorithmSuitabilityChart
              algorithms={analysis.algorithmRecommendations.slice(0, 6)}
            />
          ) : (
            <div className="py-8 text-sm text-slate-500">
              Model ranking will appear once AI analysis completes.
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                Priority Data Quality Alerts
              </h3>
              <button
                onClick={() => onNavigateTab('quality')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                View All ({profile.qualityIssues.length})
              </button>
            </div>

            {profile.qualityIssues.length === 0 ? (
              <div className="py-6 text-sm text-emerald-700">
                Nominal dataset quality: no missing values, duplicates, or mixed types detected.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {profile.qualityIssues.slice(0, 4).map((issue) => (
                  <div key={issue.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          issue.severity === 'Critical'
                            ? 'text-red-700'
                            : issue.severity === 'Moderate'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {issue.severity} · {issue.category}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {issue.affectedCount.toLocaleString()} affected
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900">{issue.title}</div>
                    <div className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                      {issue.suggestion}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Schema distribution</span>
            <button
              onClick={() => onNavigateTab('profiling')}
              className="font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Open Statistical Profiler
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
