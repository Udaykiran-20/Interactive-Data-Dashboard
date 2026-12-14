import React, { useMemo, useState } from 'react';
import type {
  AggregationMode,
  ColumnSchema,
  DataRow,
  SortOrder,
} from '../types/data';
import {
  aggregateData,
  formatCompactNumber,
  formatExactNumber,
  tryParseNumeric,
} from '../utils/dataParser';
import { CartesianChart } from './charts/CartesianChart';
import { DonutChart } from './charts/DonutChart';
import { ScatterChart } from './charts/ScatterChart';

interface OverviewViewProps {
  columns: ColumnSchema[];
  rows: DataRow[];
  xKey: string;
  yKey: string;
  groupByKey: string;
  aggregation: AggregationMode;
  sortOrder: SortOrder;
  activeFilterColumn: string;
  activeCrossFilter: string | null;
  onSelectCrossFilter: (columnKey: string, label: string | null) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  columns,
  rows,
  xKey,
  yKey,
  groupByKey,
  aggregation,
  sortOrder,
  activeFilterColumn,
  activeCrossFilter,
  onSelectCrossFilter,
}) => {
  const [primaryMode, setPrimaryMode] = useState<'bar' | 'grouped-bar' | 'line' | 'area'>('bar');

  const numericColumns = useMemo(() => columns.filter((c) => c.type === 'numeric'), [columns]);
  const scatterXKey = numericColumns[1]?.key ?? numericColumns[0]?.key ?? yKey;
  const scatterYKey = yKey;

  const yColLabel = columns.find((c) => c.key === yKey)?.label ?? yKey;
  const xColLabel = columns.find((c) => c.key === xKey)?.label ?? xKey;

  const aggregated = useMemo(
    () => aggregateData(rows, xKey, yKey, aggregation, groupByKey, sortOrder),
    [rows, xKey, yKey, aggregation, groupByKey, sortOrder]
  );

  const secondaryCategoryKey = useMemo(() => {
    const cat = columns.find((c) => c.type === 'categorical' && c.key !== xKey);
    return cat?.key ?? xKey;
  }, [columns, xKey]);

  const compositionData = useMemo(
    () => aggregateData(rows, secondaryCategoryKey, yKey, 'sum', undefined, 'value-desc'),
    [rows, secondaryCategoryKey, yKey]
  );

  const kpis = useMemo(() => {
    const nums = rows
      .map((r) => tryParseNumeric(r[yKey]))
      .filter((v): v is number => v !== null);
    const total = nums.reduce((a, b) => a + b, 0);
    const avg = nums.length > 0 ? total / nums.length : 0;

    let topSegment = '—';
    let topVal = 0;
    for (const d of aggregated.data) {
      if (d.value > topVal || topSegment === '—') {
        topVal = d.value;
        topSegment = d.label;
      }
    }

    return {
      recordCount: rows.length,
      total,
      avg,
      topSegment,
      topVal,
    };
  }, [rows, yKey, aggregated.data]);

  const handleTogglePrimaryFilter = (label: string) => {
    onSelectCrossFilter(
      xKey,
      activeFilterColumn === xKey && activeCrossFilter === label ? null : label
    );
  };

  const handleToggleSecondaryFilter = (label: string) => {
    onSelectCrossFilter(
      secondaryCategoryKey,
      activeFilterColumn === secondaryCategoryKey && activeCrossFilter === label ? null : label
    );
  };

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip (2x2 on mobile) */}
      <section aria-label="Key metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="text-xs font-medium text-slate-500">Active Records</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {kpis.recordCount.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-500">
            {aggregated.data.length} distinct groups
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="text-xs font-medium text-slate-500 truncate">Total {yColLabel}</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatCompactNumber(kpis.total)}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs font-mono tabular-nums text-slate-500 truncate">
            Exact: {formatExactNumber(kpis.total)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="text-xs font-medium text-slate-500 truncate">Mean {yColLabel}</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatCompactNumber(kpis.avg)}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-500">Per record</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="text-xs font-medium text-slate-500 truncate">Leading {xColLabel}</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-slate-900 truncate" title={kpis.topSegment}>
            {kpis.topSegment}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs font-mono tabular-nums text-slate-500 truncate">
            {formatExactNumber(kpis.topVal)} ({aggregation})
          </div>
        </div>
      </section>

      {/* Primary Interactive Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {yColLabel} by {xColLabel}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any bar or data point to cross-filter the dashboard · Aggregation: {aggregation}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Chart mode">
            {(
              [
                { id: 'bar', label: 'Bar' },
                { id: 'grouped-bar', label: 'Grouped' },
                { id: 'line', label: 'Line' },
                { id: 'area', label: 'Area' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPrimaryMode(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  primaryMode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <CartesianChart
          mode={primaryMode}
          data={aggregated.data}
          seriesKeys={aggregated.seriesKeys}
          yLabel={yColLabel}
          activeFilterValue={activeFilterColumn === xKey ? activeCrossFilter : null}
          onSelectCategory={handleTogglePrimaryFilter}
          height={295}
        />
      </section>

      {/* Secondary 2-Column Split: Composition + Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Composition by {columns.find((c) => c.key === secondaryCategoryKey)?.label ?? secondaryCategoryKey}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any slice or segment to cross-filter by {columns.find((c) => c.key === secondaryCategoryKey)?.label ?? secondaryCategoryKey}
            </p>
          </div>
          <div className="flex-1 flex items-center">
            <DonutChart
              data={compositionData.data}
              metricLabel={yColLabel}
              activeFilterValue={
                activeFilterColumn === secondaryCategoryKey ? activeCrossFilter : null
              }
              onSelectCategory={handleToggleSecondaryFilter}
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Correlation: {scatterXKey} vs {scatterYKey}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dashed guides mark dataset mean across both numeric axes
            </p>
          </div>
          <div className="flex-1">
            <ScatterChart
              rows={rows}
              xKey={scatterXKey}
              yKey={scatterYKey}
              groupByKey={groupByKey !== 'none' ? groupByKey : secondaryCategoryKey}
              labelKey={xKey}
              height={260}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
