export const CHART_SERIES_COLORS = [
  '#2563EB', // Cobalt
  '#0D9488', // Teal
  '#D97706', // Amber
  '#4F46E5', // Indigo
  '#E11D48', // Crimson
  '#0284C7', // Sky
  '#65A30D', // Olive
  '#475569', // Slate
];

export function getSeriesColor(index: number): string {
  return CHART_SERIES_COLORS[index % CHART_SERIES_COLORS.length];
}

export function computeNiceTicks(minVal: number, maxVal: number, tickCount = 5): {
  min: number;
  max: number;
  ticks: number[];
} {
  const safeMin = Math.min(0, minVal);
  const safeMax = maxVal <= safeMin ? safeMin + 10 : maxVal;
  const range = safeMax - safeMin;
  const roughStep = range / Math.max(1, tickCount - 1);
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const fraction = roughStep / magnitude;

  let niceFraction = 1;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;

  const step = niceFraction * magnitude;
  const niceMin = Math.floor(safeMin / step) * step;
  const niceMax = Math.ceil(safeMax / step) * step;

  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
    ticks.push(Number(v.toPrecision(10)));
  }

  return { min: niceMin, max: niceMax, ticks };
}
