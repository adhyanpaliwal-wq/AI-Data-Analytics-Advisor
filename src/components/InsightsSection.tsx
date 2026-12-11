import type { GeminiAnalysisResult } from '../types/analytics';

interface InsightsSectionProps {
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
}

export function InsightsSection({ analysis, isAnalyzing }: InsightsSectionProps) {
  if (isAnalyzing && !analysis) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-5 animate-pulse">
        <div className="h-5 bg-slate-100 rounded w-1/3" />
        <div className="h-4 bg-slate-100 rounded w-full" />
        <div className="h-4 bg-slate-100 rounded w-5/6" />
        <div className="h-4 bg-slate-100 rounded w-4/5" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        Executive business insights will be generated once a dataset is analyzed.
      </div>
    );
  }

  const { businessInsights } = analysis;

  return (
    <div className="space-y-8">
      {/* Plain-Language Executive Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="text-xs font-medium text-slate-500">Executive Management Brief</div>
        <h2 className="mt-1 text-lg font-semibold text-slate-900">
          Business Insights & Strategic Value
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-700 max-w-4xl">
          {businessInsights.executiveSummary}
        </p>
      </section>

      {/* Four Structured Business Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            01. Solvable Business Problems
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-600 list-disc pl-5">
            {businessInsights.solvableBusinessProblems.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            02. Potential Business Applications
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-600 list-disc pl-5">
            {businessInsights.potentialApplications.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            03. Expected Business Outcomes
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-600 list-disc pl-5">
            {businessInsights.expectedOutcomes.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            04. Possible Limitations & Caveats
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-600 list-disc pl-5">
            {businessInsights.possibleLimitations.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Actionable Decision-Making Recommendations */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Recommendations for Business Decision-Making
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Prioritized action plan translating analytics findings into operational decisions.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {businessInsights.decisionMakingRecommendations.map((rec, idx) => (
            <div
              key={idx}
              className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start text-sm"
            >
              <div className="md:col-span-2">
                <span className="text-xs font-semibold text-blue-700">
                  {rec.priority}
                </span>
              </div>
              <div className="md:col-span-6 text-slate-900 font-medium leading-relaxed">
                {rec.recommendation}
              </div>
              <div className="md:col-span-4 text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-700">Expected Impact: </span>
                {rec.expectedImpact}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
