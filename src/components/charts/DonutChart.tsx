import React, { useMemo, useState } from 'react';
import type { AggregatedDatum } from '../../types/data';
import { formatCompactNumber, formatExactNumber } from '../../utils/dataParser';
import { getSeriesColor } from './palette';

interface DonutChartProps {
  data: AggregatedDatum[];
  metricLabel: string;
  activeFilterValue?: string | null;
  onSelectCategory?: (label: string) => void;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  data,
  metricLabel,
  activeFilterValue,
  onSelectCategory,
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const slices = useMemo(() => {
    const positive = data.filter((d) => d.value > 0);
    const total = positive.reduce((sum, d) => sum + d.value, 0);
    const topSlices = positive.slice(0, 7);
    const remainder = positive.slice(7);

    const combined =
      remainder.length > 0
        ? [
            ...topSlices,
            {
              label: `Other (${remainder.length})`,
              value: remainder.reduce((s, d) => s + d.value, 0),
              count: remainder.reduce((s, d) => s + d.count, 0),
            },
          ]
        : topSlices;

    let currentAngle = -Math.PI / 2;
    return {
      total,
      items: combined.map((item, index) => {
        const share = total > 0 ? item.value / total : 0;
        const angle = share * Math.PI * 2;
        const startAngle = currentAngle;
        const endAngle = currentAngle + angle;
        currentAngle = endAngle;
        return {
          ...item,
          share,
          startAngle,
          endAngle,
          color: getSeriesColor(index),
          isOther: item.label.startsWith('Other ('),
        };
      }),
    };
  }, [data]);

  if (slices.items.length === 0 || slices.total <= 0) {
    return (
      <div className="flex items-center justify-center h-64 border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
        Positive numeric values are required for proportion charts.
      </div>
    );
  }

  const cx = 110;
  const cy = 110;
  const outerR = 90;
  const innerR = 58;

  const arcPath = (start: number, end: number, rOuter: number, rInner: number) => {
    const safeEnd = end - start >= Math.PI * 1.999 ? start + Math.PI * 1.999 : end;
    const x1 = cx + rOuter * Math.cos(start);
    const y1 = cy + rOuter * Math.sin(start);
    const x2 = cx + rOuter * Math.cos(safeEnd);
    const y2 = cy + rOuter * Math.sin(safeEnd);
    const x3 = cx + rInner * Math.cos(safeEnd);
    const y3 = cy + rInner * Math.sin(safeEnd);
    const x4 = cx + rInner * Math.cos(start);
    const y4 = cy + rInner * Math.sin(start);
    const largeArc = safeEnd - start > Math.PI ? 1 : 0;
    return [
      `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
      `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
      `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
      'Z',
    ].join(' ');
  };

  const focusedSlice = slices.items.find((s) => s.label === (hoveredLabel ?? activeFilterValue));

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0">
        <svg width={220} height={220} viewBox="0 0 220 220" role="img" aria-label={`Share by ${metricLabel}`}>
          {slices.items.map((slice) => {
            const isHovered = hoveredLabel === slice.label;
            const isDimmed = Boolean(activeFilterValue && activeFilterValue !== slice.label);
            return (
              <path
                key={slice.label}
                d={arcPath(slice.startAngle, slice.endAngle, isHovered ? outerR + 4 : outerR, innerR)}
                fill={slice.color}
                stroke="#FFFFFF"
                strokeWidth={2}
                opacity={isDimmed ? 0.35 : 1}
                className={!slice.isOther && onSelectCategory ? 'cursor-pointer transition-opacity' : ''}
                onMouseEnter={() => setHoveredLabel(slice.label)}
                onMouseLeave={() => setHoveredLabel(null)}
                onClick={() => {
                  if (!slice.isOther && onSelectCategory) onSelectCategory(slice.label);
                }}
              />
            );
          })}
          <text x={cx} y={cy - 6} textAnchor="middle" className="fill-slate-900 text-lg font-bold font-mono tabular-nums">
            {formatCompactNumber(focusedSlice ? focusedSlice.value : slices.total)}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" className="fill-slate-500 text-[11px]">
            {focusedSlice ? `${(focusedSlice.share * 100).toFixed(1)}% share` : 'Total'}
          </text>
        </svg>
      </div>

      <div className="w-full min-w-0 space-y-2">
        {slices.items.map((slice) => {
          const isSelected = activeFilterValue === slice.label;
          return (
            <button
              key={slice.label}
              type="button"
              disabled={slice.isOther || !onSelectCategory}
              onMouseEnter={() => setHoveredLabel(slice.label)}
              onMouseLeave={() => setHoveredLabel(null)}
              onClick={() => {
                if (!slice.isOther && onSelectCategory) onSelectCategory(slice.label);
              }}
              className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-left text-xs transition-colors ${
                isSelected
                  ? 'bg-blue-50 text-blue-900'
                  : 'hover:bg-slate-50 text-slate-700'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: slice.color }} />
                <span className="truncate font-medium">{slice.label}</span>
              </span>
              <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap shrink-0">
                {(slice.share * 100).toFixed(1)}% · {formatExactNumber(slice.value)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
