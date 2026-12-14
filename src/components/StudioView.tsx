import React, { useMemo, useState } from 'react';
import type {
  AggregationMode,
  ChartType,
  ColumnSchema,
  DataRow,
  SortOrder,
} from '../types/data';
import { aggregateData, computeHeatmapMatrix } from '../utils/dataParser';
import { CartesianChart } from './charts/CartesianChart';
import { DonutChart } from './charts/DonutChart';
import { HeatmapChart } from './charts/HeatmapChart';
import { ScatterChart } from './charts/ScatterChart';

interface StudioViewProps {
  columns: ColumnSchema[];
  rows: DataRow[];
  xKey: string;
  yKey: string;
  groupByKey: string;
  aggregation: AggregationMode;
  sortOrder: SortOrder;
  onChangeXKey: (k: string) => void;
  onChangeYKey: (k: string) => void;
  onChangeGroupByKey: (k: string) => void;
  onChangeAggregation: (m: AggregationMode) => void;
  onChangeSortOrder: (s: SortOrder) => void;
}

const CHART_OPTIONS: Array<{ id: ChartType; label: string }> = [
  { id: 'bar', label: 'Bar' },
  { id: 'grouped-bar', label: 'Grouped' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'scatter', label: 'Scatter' },
  { id: 'donut', label: 'Donut' },
  { id: 'heatmap', label: 'Heatmap' },
];

export const StudioView: React.FC<StudioViewProps> = ({
  columns,
  rows,
  xKey,
  yKey,
  groupByKey,
  aggregation,
  sortOrder,
  onChangeXKey,
  onChangeYKey,
  onChangeGroupByKey,
  onChangeAggregation,
  onChangeSortOrder,
}) => {
  const [chartType, setChartType] = useState<ChartType>('grouped-bar');
  const numericCols = useMemo(() => columns.filter((c) => c.type === 'numeric'), [columns]);
  const dimensionCols = useMemo(() => columns.filter((c) => c.type !== 'numeric'), [columns]);

  const [scatterX, setScatterX] = useState<string>(
    () => numericCols[1]?.key ?? numericCols[0]?.key ?? yKey
  );

  const effectiveScatterX = columns.some((c) => c.key === scatterX)
    ? scatterX
    : numericCols[1]?.key ?? numericCols[0]?.key ?? yKey;

  const effectiveHeatmapCol =
    groupByKey !== 'none'
      ? groupByKey
      : dimensionCols.find((d) => d.key !== xKey)?.key ?? xKey;

  const aggregated = useMemo(
    () => aggregateData(rows, xKey, yKey, aggregation, groupByKey, sortOrder),
    [rows, xKey, yKey, aggregation, groupByKey, sortOrder]
  );

  const heatmapMatrix = useMemo(
    () => computeHeatmapMatrix(rows, xKey, effectiveHeatmapCol, yKey, aggregation),
    [rows, xKey, effectiveHeatmapCol, yKey, aggregation]
  );

  const yColLabel = columns.find((c) => c.key === yKey)?.label ?? yKey;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Visualization Studio</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch chart geometries and remap axes, groupings, and aggregations live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Chart Type">
            {CHART_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChartType(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartType === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inline Axis & Control Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-slate-100">
          {chartType === 'scatter' ? (
            <div>
              <label htmlFor="studio-scatter-x" className="block text-[11px] font-medium text-slate-500 mb-1">
                X Numeric Axis
              </label>
              <select
                id="studio-scatter-x"
                value={effectiveScatterX}
                onChange={(e) => setScatterX(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                {numericCols.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="studio-x-dim" className="block text-[11px] font-medium text-slate-500 mb-1">
                X Dimension
              </label>
              <select
                id="studio-x-dim"
                value={xKey}
                onChange={(e) => onChangeXKey(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                {columns.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="studio-y-metric" className="block text-[11px] font-medium text-slate-500 mb-1">
              Y Metric
            </label>
            <select
              id="studio-y-metric"
              value={yKey}
              onChange={(e) => onChangeYKey(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              {(numericCols.length > 0 ? numericCols : columns).map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="studio-group" className="block text-[11px] font-medium text-slate-500 mb-1">
              {chartType === 'heatmap' ? 'Matrix Columns' : 'Group Series'}
            </label>
            <select
              id="studio-group"
              value={groupByKey}
              onChange={(e) => onChangeGroupByKey(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="none">None</option>
              {columns
                .filter((c) => c.key !== xKey)
                .map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="studio-agg" className="block text-[11px] font-medium text-slate-500 mb-1">
              Aggregation
            </label>
            <select
              id="studio-agg"
              value={aggregation}
              onChange={(e) => onChangeAggregation(e.target.value as AggregationMode)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="sum">Sum</option>
              <option value="avg">Average</option>
              <option value="count">Row Count</option>
              <option value="min">Minimum</option>
              <option value="max">Maximum</option>
            </select>
          </div>

          <div>
            <label htmlFor="studio-sort" className="block text-[11px] font-medium text-slate-500 mb-1">
              Sort Order
            </label>
            <select
              id="studio-sort"
              value={sortOrder}
              onChange={(e) => onChangeSortOrder(e.target.value as SortOrder)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="original">Dataset Order</option>
              <option value="value-desc">Highest Value First</option>
              <option value="value-asc">Lowest Value First</option>
              <option value="label-asc">Alphabetical (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Chart Canvas */}
        <div className="pt-4 border-t border-slate-100">
          {(chartType === 'bar' ||
            chartType === 'grouped-bar' ||
            chartType === 'line' ||
            chartType === 'area') && (
            <CartesianChart
              mode={chartType}
              data={aggregated.data}
              seriesKeys={aggregated.seriesKeys}
              yLabel={yColLabel}
              height={330}
            />
          )}

          {chartType === 'scatter' && (
            <ScatterChart
              rows={rows}
              xKey={effectiveScatterX}
              yKey={yKey}
              groupByKey={groupByKey}
              labelKey={xKey}
              height={370}
            />
          )}

          {chartType === 'donut' && (
            <div className="max-w-2xl mx-auto py-4">
              <DonutChart data={aggregated.data} metricLabel={yColLabel} />
            </div>
          )}

          {chartType === 'heatmap' && (
            <HeatmapChart matrix={heatmapMatrix} valueLabel={yColLabel} />
          )}
        </div>
      </div>
    </div>
  );
};
