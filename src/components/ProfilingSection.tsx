import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ColumnCategory, DatasetProfile } from '../types/analytics';
import { formatNumberShort } from '../utils/datasetProfiler';
import {
  ColumnDistributionChart,
  CompletenessBarChart,
  CorrelationHeatmap,
} from './Charts';

interface ProfilingSectionProps {
  profile: DatasetProfile;
}

export function ProfilingSection({ profile }: ProfilingSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ColumnCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredColumns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profile.columns.filter((col) => {
      if (categoryFilter !== 'all' && col.category !== categoryFilter) return false;
      if (q && !col.name.toLowerCase().includes(q) && !col.detectedType.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [profile.columns, categoryFilter, searchQuery]);

  const numericColumns = useMemo(
    () => profile.columns.filter((c) => c.numericStats),
    [profile.columns]
  );

  return (
    <div className="space-y-8">
      {/* Interactive Visual Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Column Distribution Explorer
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Inspect histogram buckets for numerical attributes or frequency breakdown for categories.
          </p>
          <ColumnDistributionChart columns={profile.columns} />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Column Completeness Profile
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Columns ordered from highest missingness to full completeness.
          </p>
          <CompletenessBarChart columns={profile.columns} />
        </div>
      </section>

      {/* Full Schema & Column Profiler Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Automatic Schema & Column Profile
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Showing {filteredColumns.length} of {profile.totalColumns} columns ·{' '}
              {profile.numericalColumnCount} numerical · {profile.categoricalColumnCount} categorical
              · {profile.datetimeColumnCount} datetime · {profile.textColumnCount} text/ID
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['all', 'All'],
                  ['numerical', 'Numerical'],
                  ['categorical', 'Categorical'],
                  ['datetime', 'Date/Time'],
                  ['text', 'Text/ID'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setCategoryFilter(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter columns..."
                aria-label="Filter columns"
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none w-44"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Column Name</th>
                <th className="py-2.5 px-4">Detected Type</th>
                <th className="py-2.5 px-4 text-right">Missing</th>
                <th className="py-2.5 px-4 text-right">Unique</th>
                <th className="py-2.5 px-4">Sample Values / Top Categories</th>
                <th className="py-2.5 px-4">Quality Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredColumns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No columns match the current filter criteria.
                  </td>
                </tr>
              ) : (
                filteredColumns.map((col) => (
                  <tr key={col.name} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {col.name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 font-mono whitespace-nowrap">
                      {col.detectedType}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          col.missingPercentage >= 20
                            ? 'text-red-700 font-semibold'
                            : col.missingCount > 0
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-600'
                        }
                      >
                        {col.missingCount.toLocaleString()} ({col.missingPercentage.toFixed(1)}%)
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {col.uniqueCount.toLocaleString()} ({col.uniquePercentage.toFixed(0)}%)
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 max-w-xs truncate">
                      {col.topCategories && col.topCategories.length > 0
                        ? col.topCategories
                            .slice(0, 3)
                            .map((c) => `${c.value} (${c.percentage.toFixed(0)}%)`)
                            .join(' · ')
                        : col.sampleValues.slice(0, 3).join(' · ') || '—'}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {col.qualityFlags.length > 0 ? (
                        <span className="text-amber-700 font-medium">
                          {col.qualityFlags.join(' · ')}
                        </span>
                      ) : (
                        <span className="text-emerald-700">Nominal</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Numerical Descriptive Statistics Table */}
      {numericColumns.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Descriptive Statistics — Numerical Features
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Central tendency, dispersion, quartiles, and 1.5x IQR outlier counts across all{' '}
              {numericColumns.length} numeric columns.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Column</th>
                  <th className="py-2.5 px-3 text-right">Count</th>
                  <th className="py-2.5 px-3 text-right">Min</th>
                  <th className="py-2.5 px-3 text-right">Q1 (25%)</th>
                  <th className="py-2.5 px-3 text-right">Median</th>
                  <th className="py-2.5 px-3 text-right">Mean</th>
                  <th className="py-2.5 px-3 text-right">Q3 (75%)</th>
                  <th className="py-2.5 px-3 text-right">Max</th>
                  <th className="py-2.5 px-3 text-right">Std Dev</th>
                  <th className="py-2.5 px-4 text-right">IQR Outliers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {numericColumns.map((col) => {
                  const s = col.numericStats!;
                  return (
                    <tr key={col.name} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {s.count.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberShort(s.min)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatNumberShort(s.q1)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatNumberShort(s.median)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {formatNumberShort(s.mean)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatNumberShort(s.q3)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberShort(s.max)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatNumberShort(s.stdDev)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            s.outlierCount > 0 ? 'text-amber-700 font-semibold' : 'text-slate-500'
                          }
                        >
                          {s.outlierCount}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Pearson Correlation Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Numerical Correlation Matrix
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Linear relationships between numeric attributes (useful for feature selection and detecting
          multicollinearity).
        </p>
        <CorrelationHeatmap correlations={profile.correlations} />
      </section>
    </div>
  );
}
