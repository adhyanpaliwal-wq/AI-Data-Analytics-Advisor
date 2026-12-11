import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type {
  DatasetProfile,
  GeminiQualityGuidance,
  QualitySeverity,
} from '../types/analytics';

interface QualitySectionProps {
  profile: DatasetProfile;
  guidance: GeminiQualityGuidance[] | undefined;
  isAnalyzing: boolean;
}

export function QualitySection({ profile, guidance, isAnalyzing }: QualitySectionProps) {
  const [severityFilter, setSeverityFilter] = useState<'All' | QualitySeverity>('All');

  const filteredIssues = useMemo(() => {
    if (severityFilter === 'All') return profile.qualityIssues;
    return profile.qualityIssues.filter((i) => i.severity === severityFilter);
  }, [profile.qualityIssues, severityFilter]);

  const counts = useMemo(
    () => ({
      Critical: profile.qualityIssues.filter((i) => i.severity === 'Critical').length,
      Moderate: profile.qualityIssues.filter((i) => i.severity === 'Moderate').length,
      Advisory: profile.qualityIssues.filter((i) => i.severity === 'Advisory').length,
    }),
    [profile.qualityIssues]
  );

  return (
    <div className="space-y-8">
      {/* Summary Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Missing Values</div>
          <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {profile.totalMissingCells.toLocaleString()}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {profile.missingCellPercentage.toFixed(2)}% of total cells
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Duplicate Records</div>
          <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {profile.duplicateRowCount.toLocaleString()}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {profile.duplicateRowIndices.length > 0
              ? `First at row ${profile.duplicateRowIndices[0]}`
              : 'No duplicate rows'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Critical Issues</div>
          <div className="mt-1 text-xl font-bold text-red-700 font-mono tabular-nums">
            {counts.Critical}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Requires immediate cleaning</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Moderate & Advisory</div>
          <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {counts.Moderate + counts.Advisory}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Outliers, casing & encoding</div>
        </div>
      </section>

      {/* Automated Statistical Audit */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Automated Data Quality Audit
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Checks for missing values, duplicate rows, mixed data types, IQR outliers, and
              inconsistent formatting.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Critical', 'Moderate', 'Advisory'] as const).map((sev) => (
              <button
                key={sev}
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  severityFilter === sev
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              No {severityFilter === 'All' ? '' : `${severityFilter.toLowerCase()} `}data quality
              issues detected
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              All scanned columns pass completeness, type consistency, and uniqueness thresholds for
              this filter.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredIssues.map((issue) => (
              <div
                key={issue.id}
                className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs">
                    {issue.severity === 'Critical' ? (
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                    ) : issue.severity === 'Moderate' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    ) : (
                      <Info className="w-4 h-4 text-blue-600 shrink-0" />
                    )}
                    <span
                      className={`font-semibold ${
                        issue.severity === 'Critical'
                          ? 'text-red-700'
                          : issue.severity === 'Moderate'
                          ? 'text-amber-700'
                          : 'text-blue-700'
                      }`}
                    >
                      {issue.severity}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600 font-medium">{issue.category}</span>
                    {issue.column && (
                      <>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-slate-700">{issue.column}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{issue.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{issue.description}</p>
                </div>

                <div className="md:w-80 shrink-0 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Recommended Remediation
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed">{issue.suggestion}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Gemini Preprocessing & Improvement Plan */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            AI-Recommended Preprocessing Pipeline
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Practical preparation steps tailored by Gemini AI for your specific dataset schema.
          </p>
        </div>

        {isAnalyzing && !guidance ? (
          <div className="p-6 space-y-4 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 bg-slate-100 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-5/6" />
              </div>
            ))}
          </div>
        ) : guidance && guidance.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {guidance.map((step, idx) => (
              <div key={`${step.area}-${idx}`} className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4">
                  <div className="text-xs text-slate-500">
                    0{idx + 1}. Priority: {step.priority}
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-slate-900">{step.area}</h3>
                  <p className="mt-1 text-xs text-slate-600">{step.issueSummary}</p>
                </div>
                <div className="md:col-span-4">
                  <div className="text-xs font-medium text-slate-500">Preprocessing Action</div>
                  <p className="mt-1 text-xs text-slate-800 leading-relaxed">
                    {step.preprocessingStep}
                  </p>
                </div>
                <div className="md:col-span-4">
                  <div className="text-xs font-medium text-slate-500">Practical Guidance</div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {step.practicalAdvice}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-xs text-slate-500">
            Preprocessing roadmap will display once AI analysis finishes.
          </div>
        )}
      </section>
    </div>
  );
}
