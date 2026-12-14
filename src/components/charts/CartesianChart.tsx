import React, { useMemo, useState } from 'react';
import type { AggregatedDatum } from '../../types/data';
import { formatCompactNumber, formatExactNumber } from '../../utils/dataParser';
import { computeNiceTicks, getSeriesColor } from './palette';

interface CartesianChartProps {
  mode: 'bar' | 'grouped-bar' | 'line' | 'area';
  data: AggregatedDatum[];
  seriesKeys: string[];
  yLabel: string;
  activeFilterValue?: string | null;
  onSelectCategory?: (label: string) => void;
  height?: number;
}

export const CartesianChart: React.FC<CartesianChartProps> = ({
  mode,
  data,
  seriesKeys,
  yLabel,
  activeFilterValue,
  onSelectCategory,
  height = 300,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(new Set());

  const visibleSeries = useMemo(
    () => seriesKeys.filter((k) => !hiddenSeries.has(k)),
    [seriesKeys, hiddenSeries]
  );

  const hasMultiSeries =
    visibleSeries.length > 0 && (mode === 'grouped-bar' || mode === 'line' || mode === 'area');

  const maxDataValue = useMemo(() => {
    if (data.length === 0) return 10;
    let peak = 0;
    for (const d of data) {
      if (hasMultiSeries && d.seriesValues) {
        for (const s of visibleSeries) {
          peak = Math.max(peak, d.seriesValues[s] ?? 0);
        }
      } else {
        peak = Math.max(peak, d.value);
      }
    }
    return peak;
  }, [data, hasMultiSeries, visibleSeries]);

  const { min: yMin, max: yMax, ticks } = useMemo(
    () => computeNiceTicks(0, maxDataValue, 5),
    [maxDataValue]
  );

  const svgWidth = 960;
  const svgHeight = height;
  const margin = { top: 18, right: 20, bottom: data.length > 8 ? 56 : 38, left: 60 };
  const plotW = svgWidth - margin.left - margin.right;
  const plotH = svgHeight - margin.top - margin.bottom;

  const yToPx = (val: number) => {
    const ratio = (val - yMin) / Math.max(1e-9, yMax - yMin);
    return margin.top + plotH - ratio * plotH;
  };

  const toggleSeries = (key: string) => {
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (visibleSeries.length > 1) next.add(key);
      return next;
    });
  };

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500"
        style={{ height }}
      >
        No matching records to plot. Clear filters or select another metric.
      </div>
    );
  }

  const slotW = plotW / data.length;
  const hoveredItem = hoveredIdx !== null ? data[hoveredIdx] : null;

  const buildPath = (points: Array<{ x: number; y: number }>) => {
    if (points.length === 0) return '';
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  };

  const buildAreaPath = (points: Array<{ x: number; y: number }>) => {
    if (points.length === 0) return '';
    const baseY = yToPx(0);
    const linePart = buildPath(points);
    const last = points[points.length - 1];
    const first = points[0];
    return `${linePart} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
  };

  return (
    <div className="relative w-full">
      {seriesKeys.length > 0 && (mode === 'grouped-bar' || mode === 'line' || mode === 'area') && (
        <div className="flex flex-wrap items-center gap-3 mb-3">
          {seriesKeys.map((sKey, idx) => {
            const isHidden = hiddenSeries.has(sKey);
            return (
              <button
                key={sKey}
                type="button"
                onClick={() => toggleSeries(sKey)}
                className={`inline-flex items-center gap-2 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  isHidden
                    ? 'border-slate-200 bg-slate-50 text-slate-400'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: isHidden ? '#CBD5E1' : getSeriesColor(idx) }}
                />
                <span>{sKey}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="relative">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto max-h-[380px] overflow-visible select-none"
          role="img"
          aria-label={`${mode} chart showing ${yLabel}`}
        >
          {/* Horizontal gridlines + Y ticks */}
          {ticks.map((t) => {
            const y = yToPx(t);
            return (
              <g key={t}>
                <line
                  x1={margin.left}
                  x2={svgWidth - margin.right}
                  y1={y}
                  y2={y}
                  stroke={t === 0 ? '#CBD5E1' : '#F1F5F9'}
                  strokeWidth={1}
                />
                <text
                  x={margin.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {formatCompactNumber(t)}
                </text>
              </g>
            );
          })}

          {/* Hover vertical band */}
          {hoveredIdx !== null && (
            <rect
              x={margin.left + hoveredIdx * slotW}
              y={margin.top}
              width={slotW}
              height={plotH}
              fill="#F1F5F9"
              opacity={0.7}
            />
          )}

          {/* Bars */}
          {(mode === 'bar' || mode === 'grouped-bar') &&
            data.map((d, idx) => {
              const slotX = margin.left + idx * slotW;
              const isDimmed = Boolean(activeFilterValue && activeFilterValue !== d.label);

              if (mode === 'grouped-bar' && hasMultiSeries && d.seriesValues) {
                const groupPad = Math.min(14, slotW * 0.18);
                const innerW = Math.max(8, slotW - groupPad * 2);
                const barW = Math.max(4, (innerW - (visibleSeries.length - 1) * 3) / visibleSeries.length);

                return (
                  <g
                    key={d.label}
                    opacity={isDimmed ? 0.35 : 1}
                    className={onSelectCategory ? 'cursor-pointer' : ''}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onSelectCategory?.(d.label)}
                  >
                    {visibleSeries.map((sKey, sIdx) => {
                      const val = d.seriesValues?.[sKey] ?? 0;
                      const topY = yToPx(val);
                      const baseY = yToPx(0);
                      const barH = Math.max(1, baseY - topY);
                      const originalIdx = seriesKeys.indexOf(sKey);
                      return (
                        <rect
                          key={sKey}
                          x={slotX + groupPad + sIdx * (barW + 3)}
                          y={topY}
                          width={barW}
                          height={barH}
                          rx={2}
                          fill={getSeriesColor(originalIdx >= 0 ? originalIdx : sIdx)}
                        />
                      );
                    })}
                  </g>
                );
              }

              const barW = Math.min(44, Math.max(8, slotW * 0.62));
              const barX = slotX + (slotW - barW) / 2;
              const topY = yToPx(d.value);
              const baseY = yToPx(0);
              const barH = Math.max(2, baseY - topY);

              return (
                <g
                  key={d.label}
                  opacity={isDimmed ? 0.35 : 1}
                  className={onSelectCategory ? 'cursor-pointer' : ''}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onSelectCategory?.(d.label)}
                >
                  <rect
                    x={barX}
                    y={topY}
                    width={barW}
                    height={barH}
                    rx={3}
                    fill={
                      activeFilterValue === d.label
                        ? '#1D4ED8'
                        : hoveredIdx === idx
                          ? '#1D4ED8'
                          : '#2563EB'
                    }
                  />
                </g>
              );
            })}

          {/* Line / Area */}
          {(mode === 'line' || mode === 'area') && (
            <>
              {hasMultiSeries ? (
                visibleSeries.map((sKey, sIdx) => {
                  const originalIdx = seriesKeys.indexOf(sKey);
                  const color = getSeriesColor(originalIdx >= 0 ? originalIdx : sIdx);
                  const pts = data.map((d, i) => ({
                    x: margin.left + i * slotW + slotW / 2,
                    y: yToPx(d.seriesValues?.[sKey] ?? 0),
                  }));
                  return (
                    <g key={sKey}>
                      {mode === 'area' && (
                        <path d={buildAreaPath(pts)} fill={color} opacity={0.12} />
                      )}
                      <path
                        d={buildPath(pts)}
                        fill="none"
                        stroke={color}
                        strokeWidth={2.25}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {pts.map((pt, i) => (
                        <circle
                          key={i}
                          cx={pt.x}
                          cy={pt.y}
                          r={hoveredIdx === i ? 5 : 3.2}
                          fill="#FFFFFF"
                          stroke={color}
                          strokeWidth={2}
                        />
                      ))}
                    </g>
                  );
                })
              ) : (
                <>
                  {(() => {
                    const pts = data.map((d, i) => ({
                      x: margin.left + i * slotW + slotW / 2,
                      y: yToPx(d.value),
                    }));
                    return (
                      <g>
                        {mode === 'area' && (
                          <path d={buildAreaPath(pts)} fill="#2563EB" opacity={0.14} />
                        )}
                        <path
                          d={buildPath(pts)}
                          fill="none"
                          stroke="#2563EB"
                          strokeWidth={2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {pts.map((pt, i) => (
                          <circle
                            key={i}
                            cx={pt.x}
                            cy={pt.y}
                            r={hoveredIdx === i ? 5.5 : 3.5}
                            fill="#FFFFFF"
                            stroke="#2563EB"
                            strokeWidth={2.2}
                          />
                        ))}
                      </g>
                    );
                  })()}
                </>
              )}

              {/* Invisible hit zones for smooth line/area hovering & clicking */}
              {data.map((d, idx) => (
                <rect
                  key={d.label}
                  x={margin.left + idx * slotW}
                  y={margin.top}
                  width={slotW}
                  height={plotH}
                  fill="transparent"
                  className={onSelectCategory ? 'cursor-pointer' : ''}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onSelectCategory?.(d.label)}
                />
              ))}
            </>
          )}

          {/* X Axis Labels */}
          {data.map((d, idx) => {
            const x = margin.left + idx * slotW + slotW / 2;
            const y = margin.top + plotH + 18;
            const rotate = data.length > 8;
            const truncated = d.label.length > 14 ? `${d.label.slice(0, 12)}…` : d.label;
            return (
              <text
                key={d.label}
                x={x}
                y={y}
                textAnchor={rotate ? 'end' : 'middle'}
                transform={rotate ? `rotate(-28 ${x} ${y})` : undefined}
                className={`text-[11px] ${
                  activeFilterValue === d.label ? 'fill-[#2563EB] font-semibold' : 'fill-slate-600'
                }`}
              >
                {truncated}
              </text>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hoveredItem && hoveredIdx !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm text-xs"
            style={{
              left: hoveredIdx > data.length / 2 ? '16px' : undefined,
              right: hoveredIdx <= data.length / 2 ? '16px' : undefined,
            }}
          >
            <div className="font-semibold text-slate-900 mb-1">
              {hoveredItem.label} · {hoveredItem.count} rows
            </div>
            {hasMultiSeries && hoveredItem.seriesValues ? (
              <div className="space-y-1">
                {visibleSeries.map((sKey) => {
                  const sIdx = seriesKeys.indexOf(sKey);
                  return (
                    <div key={sKey} className="flex items-center justify-between gap-4">
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <span
                          className="w-2 h-2 rounded-xs"
                          style={{ backgroundColor: getSeriesColor(sIdx >= 0 ? sIdx : 0) }}
                        />
                        {sKey}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatExactNumber(hoveredItem.seriesValues?.[sKey] ?? 0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-600">{yLabel}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatExactNumber(hoveredItem.value)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
