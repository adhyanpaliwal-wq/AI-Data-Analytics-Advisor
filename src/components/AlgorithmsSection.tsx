import { useMemo, useState } from 'react';
import type { GeminiAnalysisResult } from '../types/analytics';
import { AlgorithmSuitabilityChart } from './Charts';

interface AlgorithmsSectionProps {
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
}

export function AlgorithmsSection({ analysis, isAnalyzing }: AlgorithmsSectionProps) {
  const [selectedObjectiveFilter, setSelectedObjectiveFilter] = useState<string>('All');

  const objectiveFilters = useMemo(() => {
    if (!analysis) return ['All'];
    const set = new Set<string>(['All']);
    for (const algo of analysis.algorithmRecommendations) {
      if (algo.recommendedForObjective) {
        set.add(algo.recommendedForObjective);
      }
    }
    return Array.from(set);
  }, [analysis]);

  const filteredAlgorithms = useMemo(() => {
    if (!analysis) return [];
    if (selectedObjectiveFilter === 'All') return analysis.algorithmRecommendations;
    return analysis.algorithmRecommendations.filter(
      (a) => a.recommendedForObjective === selectedObjectiveFilter
    );
  }, [analysis, selectedObjectiveFilter]);

  if (isAnalyzing && !analysis) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6 animate-pulse">
        <div className="h-5 bg-slate-100 rounded w-1/3" />
        <div className="h-32 bg-slate-100 rounded w-full" />
        <div className="h-32 bg-slate-100 rounded w-full" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        Upload or select a dataset to view Gemini AI machine learning and statistical technique
        recommendations.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Best Algorithm Selection Per Analytical Objective */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Best Algorithm Selection by Analytical Objective
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Primary recommended model for each business objective discovered in your dataset.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Analytical Objective</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Target / Key Features</th>
                <th className="py-2.5 px-4">Best-Suited Algorithm</th>
                <th className="py-2.5 px-4">Why Recommended</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analysis.analyticalObjectives.map((obj, idx) => (
                <tr key={`${obj.objectiveTitle}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">{obj.objectiveTitle}</td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{obj.category}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">
                    {obj.targetVariableOrFeatures}
                  </td>
                  <td className="py-3 px-4 font-semibold text-blue-700 whitespace-nowrap">
                    {obj.bestAlgorithm}
                  </td>
                  <td className="py-3 px-4 text-slate-600 leading-relaxed max-w-md">
                    {obj.bestAlgorithmRationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Visual Suitability Score Ranking */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Algorithm Suitability Ranking
        </h2>
        <p className="text-xs text-slate-500 mb-5">
          Comparative suitability score (0–100) evaluated dynamically against dataset size, column
          types, missingness, and target structure.
        </p>
        <AlgorithmSuitabilityChart algorithms={analysis.algorithmRecommendations} />
      </section>

      {/* Detailed Ranked Algorithm Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Detailed Machine Learning Algorithm Evaluations
            </h2>
            <p className="text-xs text-slate-500">
              Every recommendation includes suitability rationale, expected business use,
              advantages, and limitations.
            </p>
          </div>

          {objectiveFilters.length > 2 && (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {objectiveFilters.map((objName) => (
                <button
                  key={objName}
                  onClick={() => setSelectedObjectiveFilter(objName)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedObjectiveFilter === objName
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {objName}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {filteredAlgorithms.map((algo) => (
            <article
              key={`${algo.rank}-${algo.algorithmName}`}
              className="bg-white border border-slate-200 rounded-xl p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">
                    Rank #{algo.rank} · {algo.algorithmType} · Objective:{' '}
                    {algo.recommendedForObjective}
                  </div>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900">
                    {algo.algorithmName}
                  </h3>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Suitability Score</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-blue-700">
                    {algo.suitabilityScore}
                    <span className="text-sm font-normal text-slate-400">/100</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs leading-relaxed">
                <div className="lg:col-span-6 space-y-3">
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">
                      Why Suitable for This Dataset
                    </div>
                    <p className="text-slate-600">{algo.whySuitable}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">
                      Expected Business Application
                    </div>
                    <p className="text-slate-600">{algo.expectedBusinessApplication}</p>
                  </div>
                </div>

                <div className="lg:col-span-3">
                  <div className="font-semibold text-emerald-800 mb-1.5">Advantages</div>
                  <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                    {algo.advantages.map((adv, idx) => (
                      <li key={idx}>{adv}</li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3">
                  <div className="font-semibold text-amber-800 mb-1.5">Limitations</div>
                  <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                    {algo.limitations.map((lim, idx) => (
                      <li key={idx}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Statistical & Analytical Techniques */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Recommended Statistical & Analytical Techniques
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Foundational exploratory, inferential, and predictive methods mapped to exact dataset
            columns.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {analysis.statisticalTechniques.map((tech, idx) => (
            <div
              key={`${tech.techniqueName}-${idx}`}
              className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 text-xs"
            >
              <div className="md:col-span-3">
                <div className="text-slate-400 font-mono">0{idx + 1}.</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {tech.techniqueName}
                </div>
              </div>
              <div className="md:col-span-3">
                <div className="font-medium text-slate-500 mb-1">Applicable Columns</div>
                <div className="font-mono text-slate-700">
                  {tech.applicableColumns.join(', ')}
                </div>
              </div>
              <div className="md:col-span-3">
                <div className="font-medium text-slate-500 mb-1">Analytical Purpose</div>
                <p className="text-slate-600 leading-relaxed">{tech.purpose}</p>
              </div>
              <div className="md:col-span-3">
                <div className="font-medium text-slate-500 mb-1">Business Outcome</div>
                <p className="text-slate-800 leading-relaxed">{tech.businessOutcome}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
