import React, { useState } from 'react';
import { formatCompactNumber, formatExactNumber, type HeatmapMatrix } from '../../utils/dataParser';

interface HeatmapChartProps {
  matrix: HeatmapMatrix;
  valueLabel: string;
  onSelectCell?: (rowLabel: string) => void;
}

export const HeatmapChart: React.FC<HeatmapChartProps> = ({
  matrix,
  valueLabel,
  onSelectCell,
}) => {
  const [hovered, setHovered] = useState<{ row: string; col: string; value: number; count: number } | null>(
    null
  );

  if (matrix.rowLabels.length === 0 || matrix.colLabels.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
        Need two categorical or date dimensions to render a matrix heatmap.
      </div>
    );
  }

  const getCellStyle = (value: number, count: number) => {
    if (count === 0) {
      return { backgroundColor: '#F8FAFC', color: '#94A3B8' };
    }
    const span = Math.max(1e-9, matrix.max - matrix.min);
    const ratio = Math.max(0, Math.min(1, (value - matrix.min) / span));
    // Interpolate from light ice blue (#EFF6FF) to deep cobalt (#1D4ED8)
    const r = Math.round(239 - ratio * (239 - 29));
    const g = Math.round(246 - ratio * (246 - 78));
    const b = Math.round(255 - ratio * (255 - 216));
    return {
      backgroundColor: `rgb(${r}, ${g}, ${b})`,
      color: ratio > 0.56 ? '#FFFFFF' : '#0F172A',
    };
  };

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="p-2 text-left font-medium text-slate-500 border-b border-slate-200">
                Dimension Matrix
              </th>
              {matrix.colLabels.map((col) => (
                <th
                  key={col}
                  className="p-2 text-center font-medium text-slate-700 border-b border-slate-200 whitespace-nowrap"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.rowLabels.map((row) => (
              <tr key={row} className="border-b border-slate-100 last:border-b-0">
                <td className="p-2 font-medium text-slate-700 whitespace-nowrap bg-white">
                  {row}
                </td>
                {matrix.colLabels.map((col) => {
                  const cell = matrix.cells[row]?.[col] ?? { value: 0, count: 0 };
                  const style = getCellStyle(cell.value, cell.count);
                  return (
                    <td key={col} className="p-1">
                      <button
                        type="button"
                        onClick={() => onSelectCell?.(row)}
                        onMouseEnter={() =>
                          setHovered({ row, col, value: cell.value, count: cell.count })
                        }
                        onMouseLeave={() => setHovered(null)}
                        style={style}
                        className="w-full h-11 rounded-md font-mono tabular-nums font-medium transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-blue-600"
                        title={`${row} × ${col}: ${formatExactNumber(cell.value)} (${cell.count} rows)`}
                      >
                        {cell.count === 0 ? '—' : formatCompactNumber(cell.value)}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 pt-1">
        <div className="flex items-center gap-2">
          <span>Low ({formatCompactNumber(matrix.min)})</span>
          <div className="flex h-2.5 w-28 rounded-sm overflow-hidden border border-slate-200">
            <span className="flex-1 bg-[#EFF6FF]" />
            <span className="flex-1 bg-[#BFDBFE]" />
            <span className="flex-1 bg-[#60A5FA]" />
            <span className="flex-1 bg-[#2563EB]" />
            <span className="flex-1 bg-[#1D4ED8]" />
          </div>
          <span>High ({formatCompactNumber(matrix.max)})</span>
        </div>

        <div className="font-mono tabular-nums text-slate-700">
          {hovered
            ? `${hovered.row} × ${hovered.col}: ${formatExactNumber(hovered.value)} ${valueLabel} (${hovered.count} rows)`
            : 'Hover a cell to inspect exact values'}
        </div>
      </div>
    </div>
  );
};
