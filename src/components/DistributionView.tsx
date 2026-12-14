import React, { useMemo, useState } from 'react';
import type { AggregationMode, ColumnSchema, DataRow } from '../types/data';
import {
  computeColumnStats,
  computeHeatmapMatrix,
  computeHistogram,
  formatExactNumber,
} from '../utils/dataParser';
import { HeatmapChart } from './charts/HeatmapChart';
import { HistogramChart } from './charts/HistogramChart';

interface DistributionViewProps {
  columns: ColumnSchema[];
  rows: DataRow[];
  yKey: string;
  aggregation: AggregationMode;
}

export const DistributionView: React.FC<DistributionViewProps> = ({
  columns,
  rows,
  yKey,
  aggregation,
}) => {
  const numericCols = useMemo(() => columns.filter((c) => c.type === 'numeric'), [columns]);
  const dimCols = useMemo(() => columns.filter((c) => c.type !== 'numeric'), [columns]);

  const [histKey, setHistKey] = useState<string>(() => yKey);
  const [rowDim, setRowDim] = useState<string>(() => dimCols[0]?.key ?? columns[0]?.key ?? '');
  const [colDim, setColDim] = useState<string>(
    () => dimCols[1]?.key ?? dimCols[0]?.key ?? columns[0]?.key ?? ''
  );

  const safeHistKey = numericCols.some((c) => c.key === histKey)
    ? histKey
    : numericCols[0]?.key ?? yKey;
  const safeRowDim = columns.some((c) => c.key === rowDim)
    ? rowDim
    : dimCols[0]?.key ?? columns[0]?.key ?? '';
  const safeColDim = columns.some((c) => c.key === colDim)
    ? colDim
    : dimCols[1]?.key ?? dimCols[0]?.key ?? columns[0]?.key ?? '';

  const histogramBins = useMemo(
    () => computeHistogram(rows, safeHistKey, 6),
    [rows, safeHistKey]
  );

  const matrix = useMemo(
    () => computeHeatmapMatrix(rows, safeRowDim, safeColDim, safeHistKey, aggregation),
    [rows, safeRowDim, safeColDim, safeHistKey, aggregation]
  );

  const stats = useMemo(() => computeColumnStats(rows, columns), [rows, columns]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Frequency Distribution</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Record count binned across value intervals
              </p>
            </div>
            {numericCols.length > 0 && (
              <select
                aria-label="Histogram metric"
                value={safeHistKey}
                onChange={(e) => setHistKey(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                {numericCols.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          <HistogramChart bins={histogramBins} metricLabel={safeHistKey} />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Cross-Dimension Heatmap</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {safeHistKey} ({aggregation}) across two dimensions
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Heatmap row dimension"
                value={safeRowDim}
                onChange={(e) => setRowDim(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                {columns.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-400">×</span>
              <select
                aria-label="Heatmap column dimension"
                value={safeColDim}
                onChange={(e) => setColDim(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                {columns.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <HeatmapChart matrix={matrix} valueLabel={safeHistKey} />
        </section>
      </div>

      {/* Numeric Column Statistics Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Statistical Column Profile</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Descriptive statistics computed dynamically across all numeric fields
          </p>
        </div>
        {stats.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No numeric columns detected in the active dataset.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-medium text-slate-700">Field</th>
                  <th className="px-4 py-2.5 font-medium text-slate-700 text-right">Count</th>
                  <th className="px-4 py-2.5 font-medium text-slate-700 text-right">Sum</th>
                  <th className="px-4 py-2.5 font-medium text-slate-700 text-right">Mean</th>
                  <th className="px-4 py-2.5 font-medium text-slate-700 text-right">Median</th>
                  <th className="px-4 py-2.5 font-medium text-slate-700 text-right">Min</th>
                  <th className="px-4 py-2.5 font-medium text-slate-700 text-right">Max</th>
                  <th className="px-4 py-2.5 font-medium text-slate-700 text-right">Std Dev</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.map((st) => (
                  <tr key={st.key} className="h-10 hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {st.label}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                      {st.count}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {formatExactNumber(st.sum)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                      {formatExactNumber(st.mean)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                      {formatExactNumber(st.median)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                      {formatExactNumber(st.min)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                      {formatExactNumber(st.max)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                      {formatExactNumber(st.stdDev)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
