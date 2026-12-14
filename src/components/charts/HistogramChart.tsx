import React, { useState } from 'react';
import { formatCompactNumber, type HistogramBin } from '../../utils/dataParser';

interface HistogramChartProps {
  bins: HistogramBin[];
  metricLabel: string;
}

export const HistogramChart: React.FC<HistogramChartProps> = ({ bins, metricLabel }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (bins.length === 0) {
    return (
      <div className="flex items-center justify-center h-56 border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
        No numeric values available for distribution histogram.
      </div>
    );
  }

  const maxCount = Math.max(1, ...bins.map((b) => b.count));

  return (
    <div className="space-y-2.5">
      <div className="flex items-end gap-2 h-48 pt-6 border-b border-slate-200">
        {bins.map((bin, idx) => {
          const pct = (bin.count / maxCount) * 100;
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={bin.rangeLabel}
              className="flex-1 flex flex-col items-center justify-end h-full group"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <span className="text-[11px] font-mono tabular-nums text-slate-600 mb-1">
                {bin.count}
              </span>
              <div
                className={`w-full rounded-t-sm transition-colors ${
                  isHovered ? 'bg-[#0F766E]' : 'bg-[#0D9488]'
                }`}
                style={{ height: `${Math.max(4, pct)}%` }}
                title={`${metricLabel} ${bin.rangeLabel}: ${bin.count} records`}
              />
            </div>
          );
        })}
      </div>
      <div className="flex items-start justify-between gap-2 text-[10px] leading-tight font-mono tabular-nums text-slate-500">
        {bins.map((bin) => (
          <div key={bin.rangeLabel} className="flex-1 text-center">
            <div>{formatCompactNumber(bin.start)}</div>
            <div className="text-slate-400">to {formatCompactNumber(bin.end)}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
