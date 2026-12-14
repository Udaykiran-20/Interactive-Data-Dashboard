import React, { useMemo, useState } from 'react';
import type { DataRow } from '../../types/data';
import { formatCompactNumber, formatExactNumber, tryParseNumeric } from '../../utils/dataParser';
import { computeNiceTicks, getSeriesColor } from './palette';

interface ScatterChartProps {
  rows: DataRow[];
  xKey: string;
  yKey: string;
  groupByKey?: string;
  labelKey?: string;
  height?: number;
}

interface ScatterPoint {
  x: number;
  y: number;
  label: string;
  group: string;
  color: string;
}

export const ScatterChart: React.FC<ScatterChartProps> = ({
  rows,
  xKey,
  yKey,
  groupByKey,
  labelKey,
  height = 290,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { points, groups } = useMemo(() => {
    const groupMap = new Map<string, string>();
    const pts: ScatterPoint[] = [];

    rows.forEach((row, idx) => {
      const xVal = tryParseNumeric(row[xKey]);
      const yVal = tryParseNumeric(row[yKey]);
      if (xVal === null || yVal === null) return;

      const group =
        groupByKey && groupByKey !== 'none' && row[groupByKey] !== null && row[groupByKey] !== undefined
          ? String(row[groupByKey])
          : 'All Records';
      if (!groupMap.has(group)) {
        groupMap.set(group, getSeriesColor(groupMap.size));
      }

      const label =
        labelKey && row[labelKey] !== null && row[labelKey] !== undefined
          ? String(row[labelKey])
          : `Row ${idx + 1}`;

      pts.push({
        x: xVal,
        y: yVal,
        label,
        group,
        color: groupMap.get(group)!,
      });
    });

    return {
      points: pts,
      groups: Array.from(groupMap.entries()).map(([name, color]) => ({ name, color })),
    };
  }, [rows, xKey, yKey, groupByKey, labelKey]);

  const xBounds = useMemo(() => {
    if (points.length === 0) return computeNiceTicks(0, 10, 5);
    const min = Math.min(...points.map((p) => p.x));
    const max = Math.max(...points.map((p) => p.x));
    return computeNiceTicks(min * 0.9, max * 1.05, 5);
  }, [points]);

  const yBounds = useMemo(() => {
    if (points.length === 0) return computeNiceTicks(0, 10, 5);
    const min = Math.min(...points.map((p) => p.y));
    const max = Math.max(...points.map((p) => p.y));
    return computeNiceTicks(min * 0.9, max * 1.05, 5);
  }, [points]);

  if (points.length === 0) {
    return (
      <div
        className="flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500"
        style={{ height }}
      >
        Select two numeric columns to view correlation scatter points.
      </div>
    );
  }

  const svgWidth = 720;
  const svgHeight = height;
  const margin = { top: 16, right: 20, bottom: 40, left: 60 };
  const plotW = svgWidth - margin.left - margin.right;
  const plotH = svgHeight - margin.top - margin.bottom;

  const xToPx = (v: number) =>
    margin.left + ((v - xBounds.min) / Math.max(1e-9, xBounds.max - xBounds.min)) * plotW;
  const yToPx = (v: number) =>
    margin.top + plotH - ((v - yBounds.min) / Math.max(1e-9, yBounds.max - yBounds.min)) * plotH;

  const meanX = points.reduce((s, p) => s + p.x, 0) / points.length;
  const meanY = points.reduce((s, p) => s + p.y, 0) / points.length;
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      {groups.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 mb-2 text-xs text-slate-600">
          {groups.map((g) => (
            <span key={g.name} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color }} />
              <span>{g.name}</span>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto overflow-visible" role="img" aria-label={`Scatter plot of ${xKey} vs ${yKey}`}>
          {yBounds.ticks.map((t) => {
            const y = yToPx(t);
            return (
              <g key={`y-${t}`}>
                <line x1={margin.left} x2={svgWidth - margin.right} y1={y} y2={y} stroke="#F1F5F9" />
                <text x={margin.left - 8} y={y + 4} textAnchor="end" className="fill-slate-500 text-[11px] font-mono tabular-nums">
                  {formatCompactNumber(t)}
                </text>
              </g>
            );
          })}
          {xBounds.ticks.map((t) => {
            const x = xToPx(t);
            return (
              <g key={`x-${t}`}>
                <line x1={x} x2={x} y1={margin.top} y2={margin.top + plotH} stroke="#F1F5F9" />
                <text x={x} y={margin.top + plotH + 16} textAnchor="middle" className="fill-slate-500 text-[11px] font-mono tabular-nums">
                  {formatCompactNumber(t)}
                </text>
              </g>
            );
          })}

          {/* Mean quadrant guides */}
          <line
            x1={xToPx(meanX)}
            x2={xToPx(meanX)}
            y1={margin.top}
            y2={margin.top + plotH}
            stroke="#CBD5E1"
            strokeDasharray="4 4"
          />
          <line
            x1={margin.left}
            x2={svgWidth - margin.right}
            y1={yToPx(meanY)}
            y2={yToPx(meanY)}
            stroke="#CBD5E1"
            strokeDasharray="4 4"
          />

          {/* Points */}
          {points.map((pt, i) => (
            <circle
              key={i}
              cx={xToPx(pt.x)}
              cy={yToPx(pt.y)}
              r={hoveredIdx === i ? 7 : 5}
              fill={pt.color}
              fillOpacity={0.85}
              stroke="#FFFFFF"
              strokeWidth={1.5}
              className="cursor-pointer transition-transform"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          ))}

          {/* X Axis caption */}
          <text
            x={margin.left + plotW / 2}
            y={svgHeight - 4}
            textAnchor="middle"
            className="fill-slate-500 text-[11px] font-medium"
          >
            {xKey}
          </text>
        </svg>

        {hovered && (
          <div className="pointer-events-none absolute top-2 right-3 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm text-xs">
            <div className="font-semibold text-slate-900 mb-1">
              {hovered.label} · {hovered.group}
            </div>
            <div className="text-slate-600 font-mono tabular-nums">
              {xKey}: {formatExactNumber(hovered.x)}
            </div>
            <div className="text-slate-600 font-mono tabular-nums">
              {yKey}: {formatExactNumber(hovered.y)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
