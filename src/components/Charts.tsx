import { useMemo, useState } from 'react';
import type {
  ColumnProfile,
  CorrelationMatrix,
  GeminiAlgorithmRecommendation,
} from '../types/analytics';
import { formatNumberShort } from '../utils/datasetProfiler';

export function CompletenessBarChart({ columns }: { columns: ColumnProfile[] }) {
  const sorted = useMemo(
    () =>
      [...columns]
        .sort((a, b) => b.missingPercentage - a.missingPercentage)
        .slice(0, 12),
    [columns]
  );

  return (
    <div className="space-y-3">
      {sorted.map((col) => {
        const completeness = 100 - col.missingPercentage;
        const barColor =
          col.missingPercentage >= 20
            ? 'bg-red-600'
            : col.missingPercentage > 0
            ? 'bg-amber-500'
            : 'bg-emerald-600';

        return (
          <div key={col.name} className="space-y-1">
            <div className="flex items-center justify-between gap-4 text-xs">
              <span className="font-medium text-slate-800 truncate" title={col.name}>
                {col.name}
              </span>
              <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                {completeness.toFixed(1)}% complete · {col.missingCount} missing
              </span>
            </div>
            <div className="h-2 w-full rounded-sm bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${barColor}`}
                style={{ width: `${Math.max(2, completeness)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ColumnDistributionChart({ columns }: { columns: ColumnProfile[] }) {
  const chartable = useMemo(
    () =>
      columns.filter(
        (c) =>
          (c.numericStats && c.numericStats.histogram.length > 0) ||
          (c.topCategories && c.topCategories.length > 0)
      ),
    [columns]
  );

  const [selectedName, setSelectedName] = useState<string>(chartable[0]?.name ?? '');
  const activeCol =
    chartable.find((c) => c.name === selectedName) ?? chartable[0] ?? null;

  if (!activeCol) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        No numerical or categorical distribution charts available for this schema.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-500">
          {activeCol.detectedType}
          <span aria-hidden="true" className="mx-1.5">
            ·
          </span>
          <span className="tabular-nums">{activeCol.uniqueCount} unique values</span>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <span>Column</span>
          <select
            value={activeCol.name}
            onChange={(e) => setSelectedName(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {chartable.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.category === 'numerical' ? 'Numeric' : 'Categorical'})
              </option>
            ))}
          </select>
        </label>
      </div>

      {activeCol.numericStats ? (
        <div className="space-y-4">
          <div className="h-48 flex items-end gap-1.5 pt-4 pb-1 border-b border-slate-200">
            {(() => {
              const bins = activeCol.numericStats.histogram;
              const maxCount = Math.max(1, ...bins.map((b) => b.count));
              return bins.map((bin, idx) => {
                const heightPct = (bin.count / maxCount) * 100;
                return (
                  <div
                    key={`${bin.label}-${idx}`}
                    className="group relative flex-1 h-full flex flex-col justify-end items-center"
                  >
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none absolute -top-2 bg-slate-900 text-white text-[11px] font-mono tabular-nums px-2 py-1 rounded whitespace-nowrap z-10">
                      {bin.label}: {bin.count} rows
                    </div>
                    <div
                      className="w-full bg-blue-600/85 hover:bg-blue-700 rounded-t-sm transition-colors"
                      style={{ height: `${Math.max(bin.count > 0 ? 4 : 0, heightPct)}%` }}
                    />
                  </div>
                );
              });
            })()}
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
            <span>Min {formatNumberShort(activeCol.numericStats.min)}</span>
            <span>Q1 {formatNumberShort(activeCol.numericStats.q1)}</span>
            <span>Median {formatNumberShort(activeCol.numericStats.median)}</span>
            <span>Mean {formatNumberShort(activeCol.numericStats.mean)}</span>
            <span>Q3 {formatNumberShort(activeCol.numericStats.q3)}</span>
            <span>Max {formatNumberShort(activeCol.numericStats.max)}</span>
          </div>
        </div>
      ) : activeCol.topCategories ? (
        <div className="space-y-2.5">
          {activeCol.topCategories.slice(0, 7).map((cat) => (
            <div key={cat.value} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-4">
                <span className="font-medium text-slate-800 truncate" title={cat.value}>
                  {cat.value}
                </span>
                <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                  {cat.count.toLocaleString()} ({cat.percentage.toFixed(1)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-sm"
                  style={{ width: `${Math.max(2, cat.percentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function CorrelationHeatmap({ correlations }: { correlations: CorrelationMatrix }) {
  const [hovered, setHovered] = useState<{ a: string; b: string; r: number } | null>(null);

  if (correlations.columns.length < 2) {
    return (
      <div className="py-8 text-sm text-slate-500 text-center">
        At least two numerical columns are required to compute a Pearson correlation matrix.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-500 min-h-[20px]">
        <span>Pearson Correlation Coefficient (r)</span>
        {hovered ? (
          <span className="font-mono tabular-nums font-medium text-slate-800">
            {hovered.a} × {hovered.b}: r = {hovered.r.toFixed(3)}
          </span>
        ) : (
          <span>Hover a cell to inspect pairwise correlation</span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="border-collapse text-xs">
          <thead>
            <tr>
              <th className="p-1.5 text-left font-medium text-slate-500 max-w-[110px]" />
              {correlations.columns.map((col) => (
                <th
                  key={col}
                  className="p-1.5 text-center font-medium text-slate-600 max-w-[78px] truncate"
                  title={col}
                >
                  {col.length > 9 ? `${col.slice(0, 8)}…` : col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {correlations.columns.map((rowCol, i) => (
              <tr key={rowCol}>
                <td
                  className="p-1.5 font-medium text-slate-700 max-w-[120px] truncate pr-3"
                  title={rowCol}
                >
                  {rowCol}
                </td>
                {correlations.columns.map((colCol, j) => {
                  const r = correlations.matrix[i][j];
                  const abs = Math.abs(r);
                  let bg = 'bg-slate-50 text-slate-500';
                  if (i === j) {
                    bg = 'bg-slate-900 text-white';
                  } else if (r > 0.65) {
                    bg = 'bg-blue-700 text-white';
                  } else if (r > 0.35) {
                    bg = 'bg-blue-200 text-blue-950';
                  } else if (r < -0.65) {
                    bg = 'bg-red-700 text-white';
                  } else if (r < -0.35) {
                    bg = 'bg-red-200 text-red-950';
                  } else if (abs > 0.15) {
                    bg = 'bg-slate-100 text-slate-800';
                  }

                  return (
                    <td key={colCol} className="p-0.5">
                      <div
                        onMouseEnter={() => setHovered({ a: rowCol, b: colCol, r })}
                        onMouseLeave={() => setHovered(null)}
                        className={`w-14 h-9 rounded-sm flex items-center justify-center font-mono text-[11px] tabular-nums cursor-default transition-transform hover:scale-105 ${bg}`}
                      >
                        {r.toFixed(2)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AlgorithmSuitabilityChart({
  algorithms,
}: {
  algorithms: GeminiAlgorithmRecommendation[];
}) {
  return (
    <div className="space-y-3">
      {algorithms.map((algo) => (
        <div key={`${algo.rank}-${algo.algorithmName}`} className="space-y-1">
          <div className="flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono tabular-nums text-slate-400 shrink-0">
                #{algo.rank}
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {algo.algorithmName}
              </span>
              <span className="text-slate-400 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500 truncate hidden sm:inline">
                {algo.algorithmType}
              </span>
            </div>
            <span className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap shrink-0">
              {algo.suitabilityScore}/100
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
            <div
              className={`h-full rounded-sm transition-all duration-300 ${
                algo.rank === 1
                  ? 'bg-blue-700'
                  : algo.suitabilityScore >= 75
                  ? 'bg-blue-500'
                  : 'bg-slate-400'
              }`}
              style={{ width: `${algo.suitabilityScore}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
