import type {
  AggregatedDatum,
  AggregationMode,
  ColumnSchema,
  ColumnStats,
  ColumnType,
  DataCell,
  DataRow,
  Dataset,
  SortOrder,
} from '../types/data';

export interface ParseResult {
  ok: true;
  columns: ColumnSchema[];
  rows: DataRow[];
}

export interface ParseError {
  ok: false;
  error: string;
}

const DATE_PATTERN =
  /^(\d{4}-\d{2}(-\d{2})?|\d{1,2}\/\d{1,2}\/\d{2,4}|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4}|Q[1-4]\s+\d{4}|\d{4}\s+Q[1-4])$/i;

export function tryParseNumeric(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Strip common numeric formatting: $, €, £, %, commas
  const normalized = trimmed.replace(/^[$€£]\s*/, '').replace(/%$/, '').replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function inferColumnType(values: unknown[]): ColumnType {
  const nonEmpty = values.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
  if (nonEmpty.length === 0) return 'categorical';

  let numericHits = 0;
  let dateHits = 0;

  for (const val of nonEmpty) {
    if (tryParseNumeric(val) !== null) {
      numericHits++;
    } else if (typeof val === 'string' && DATE_PATTERN.test(val.trim())) {
      dateHits++;
    }
  }

  if (numericHits / nonEmpty.length >= 0.85) return 'numeric';
  if (dateHits / nonEmpty.length >= 0.8) return 'date';
  return 'categorical';
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectDelimiter(headerLine: string): string {
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const tabCount = (headerLine.match(/\t/g) ?? []).length;
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  if (tabCount > commaCount && tabCount >= semiCount) return '\t';
  if (semiCount > commaCount && semiCount > tabCount) return ';';
  return ',';
}

export function normalizeTable(
  headers: string[],
  rawRecords: Record<string, unknown>[]
): ParseResult | ParseError {
  const cleanHeaders = headers.map((h, idx) => h.trim() || `Column ${idx + 1}`);
  const uniqueKeys: string[] = [];
  const seen = new Set<string>();

  for (const h of cleanHeaders) {
    let key = h;
    let suffix = 2;
    while (seen.has(key)) {
      key = `${h} (${suffix++})`;
    }
    seen.add(key);
    uniqueKeys.push(key);
  }

  if (uniqueKeys.length === 0 || rawRecords.length === 0) {
    return {
      ok: false,
      error: 'Dataset must include at least one column header and one data row.',
    };
  }

  const columns: ColumnSchema[] = uniqueKeys.map((key) => {
    const values = rawRecords.map((rec) => rec[key]);
    const type = inferColumnType(values);
    return {
      key,
      label: key,
      type,
    };
  });

  const rows: DataRow[] = rawRecords.map((rec) => {
    const row: DataRow = {};
    for (const col of columns) {
      const rawVal = rec[col.key];
      if (rawVal === null || rawVal === undefined || String(rawVal).trim() === '') {
        row[col.key] = null;
      } else if (col.type === 'numeric') {
        const num = tryParseNumeric(rawVal);
        row[col.key] = num !== null ? num : String(rawVal).trim();
      } else {
        row[col.key] = String(rawVal).trim();
      }
    }
    return row;
  });

  return { ok: true, columns, rows };
}

export function parseDelimitedText(input: string): ParseResult | ParseError {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste CSV, TSV, or JSON data before importing.' };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    return {
      ok: false,
      error: 'Delimited input needs a header row and at least one data row.',
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const rawHeaders = splitDelimitedLine(lines[0], delimiter);
  if (rawHeaders.length < 2) {
    return {
      ok: false,
      error: 'Expected at least 2 columns separated by commas, tabs, or semicolons.',
    };
  }

  const dedupedHeaders: string[] = [];
  const used = new Set<string>();
  for (let i = 0; i < rawHeaders.length; i++) {
    const base = rawHeaders[i].trim() || `Column ${i + 1}`;
    let candidate = base;
    let n = 2;
    while (used.has(candidate)) {
      candidate = `${base} (${n++})`;
    }
    used.add(candidate);
    dedupedHeaders.push(candidate);
  }

  const records: Record<string, unknown>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitDelimitedLine(lines[i], delimiter);
    const rec: Record<string, unknown> = {};
    for (let c = 0; c < dedupedHeaders.length; c++) {
      rec[dedupedHeaders[c]] = cells[c] ?? '';
    }
    records.push(rec);
  }

  return normalizeTable(dedupedHeaders, records);
}

export function parseJsonInput(input: string): ParseResult | ParseError {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste valid JSON array data before importing.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Provide an array of row objects such as [{"month":"Jan","sales":120}].',
    };
  }

  let arr: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    arr = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.data)) arr = obj.data;
    else if (Array.isArray(obj.rows)) arr = obj.rows;
    else if (Array.isArray(obj.records)) arr = obj.records;
  }

  if (!arr || arr.length === 0) {
    return {
      ok: false,
      error: 'JSON input must be a non-empty array of objects.',
    };
  }

  const objectRows = arr.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === 'object' && !Array.isArray(item)
  );

  if (objectRows.length === 0) {
    return {
      ok: false,
      error: 'Every JSON entry must be a key-value object.',
    };
  }

  const headers: string[] = [];
  const seen = new Set<string>();
  for (const row of objectRows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }

  return normalizeTable(headers, objectRows);
}

export function parseDatasetAuto(input: string): ParseResult | ParseError {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste CSV, TSV, or JSON data before importing.' };
  }
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    return parseJsonInput(trimmed);
  }
  return parseDelimitedText(trimmed);
}

export function applyAggregation(values: number[], mode: AggregationMode, totalRows: number): number {
  if (mode === 'count') return totalRows;
  if (values.length === 0) return 0;
  switch (mode) {
    case 'sum':
      return values.reduce((acc, v) => acc + v, 0);
    case 'avg':
      return values.reduce((acc, v) => acc + v, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
  }
}

export function aggregateData(
  rows: DataRow[],
  xKey: string,
  yKey: string,
  aggregation: AggregationMode,
  groupByKey?: string,
  sortOrder: SortOrder = 'original'
): { data: AggregatedDatum[]; seriesKeys: string[] } {
  const bucketMap = new Map<
    string,
    {
      values: number[];
      rowCount: number;
      series: Map<string, { values: number[]; rowCount: number }>;
    }
  >();

  const seriesSet = new Set<string>();

  for (const row of rows) {
    const rawX = row[xKey];
    const xLabel = rawX === null || rawX === undefined || rawX === '' ? '(Empty)' : String(rawX);

    if (!bucketMap.has(xLabel)) {
      bucketMap.set(xLabel, { values: [], rowCount: 0, series: new Map() });
    }
    const bucket = bucketMap.get(xLabel)!;
    bucket.rowCount += 1;

    const yVal = tryParseNumeric(row[yKey]);
    if (yVal !== null) {
      bucket.values.push(yVal);
    }

    if (groupByKey && groupByKey !== 'none') {
      const rawGroup = row[groupByKey];
      const groupLabel =
        rawGroup === null || rawGroup === undefined || rawGroup === '' ? '(Empty)' : String(rawGroup);
      seriesSet.add(groupLabel);
      if (!bucket.series.has(groupLabel)) {
        bucket.series.set(groupLabel, { values: [], rowCount: 0 });
      }
      const sBucket = bucket.series.get(groupLabel)!;
      sBucket.rowCount += 1;
      if (yVal !== null) {
        sBucket.values.push(yVal);
      }
    }
  }

  const seriesKeys = Array.from(seriesSet);
  const data: AggregatedDatum[] = [];

  for (const [label, bucket] of bucketMap.entries()) {
    const value = applyAggregation(bucket.values, aggregation, bucket.rowCount);
    const seriesValues: Record<string, number> = {};

    if (seriesKeys.length > 0) {
      for (const sKey of seriesKeys) {
        const sBucket = bucket.series.get(sKey);
        seriesValues[sKey] = sBucket
          ? applyAggregation(sBucket.values, aggregation, sBucket.rowCount)
          : 0;
      }
    }

    data.push({
      label,
      value,
      count: bucket.rowCount,
      seriesValues: seriesKeys.length > 0 ? seriesValues : undefined,
    });
  }

  if (sortOrder === 'value-desc') {
    data.sort((a, b) => b.value - a.value);
  } else if (sortOrder === 'value-asc') {
    data.sort((a, b) => a.value - b.value);
  } else if (sortOrder === 'label-asc') {
    data.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  }

  return { data, seriesKeys };
}

export interface HeatmapMatrix {
  rowLabels: string[];
  colLabels: string[];
  cells: Record<string, Record<string, { value: number; count: number }>>;
  min: number;
  max: number;
}

export function computeHeatmapMatrix(
  rows: DataRow[],
  rowKey: string,
  colKey: string,
  valueKey: string,
  aggregation: AggregationMode
): HeatmapMatrix {
  const rowOrder: string[] = [];
  const colOrder: string[] = [];
  const rowSet = new Set<string>();
  const colSet = new Set<string>();
  const buckets = new Map<string, { values: number[]; count: number }>();

  for (const row of rows) {
    const rLabel =
      row[rowKey] === null || row[rowKey] === undefined || row[rowKey] === ''
        ? '(Empty)'
        : String(row[rowKey]);
    const cLabel =
      row[colKey] === null || row[colKey] === undefined || row[colKey] === ''
        ? '(Empty)'
        : String(row[colKey]);

    if (!rowSet.has(rLabel)) {
      rowSet.add(rLabel);
      rowOrder.push(rLabel);
    }
    if (!colSet.has(cLabel)) {
      colSet.add(cLabel);
      colOrder.push(cLabel);
    }

    const key = `${rLabel}\u0000${cLabel}`;
    if (!buckets.has(key)) {
      buckets.set(key, { values: [], count: 0 });
    }
    const b = buckets.get(key)!;
    b.count += 1;
    const num = tryParseNumeric(row[valueKey]);
    if (num !== null) b.values.push(num);
  }

  const cells: Record<string, Record<string, { value: number; count: number }>> = {};
  let min = Infinity;
  let max = -Infinity;

  for (const r of rowOrder) {
    cells[r] = {};
    for (const c of colOrder) {
      const b = buckets.get(`${r}\u0000${c}`);
      const val = b ? applyAggregation(b.values, aggregation, b.count) : 0;
      const count = b ? b.count : 0;
      cells[r][c] = { value: val, count };
      if (count > 0) {
        if (val < min) min = val;
        if (val > max) max = val;
      }
    }
  }

  if (min === Infinity) min = 0;
  if (max === -Infinity) max = 0;

  return {
    rowLabels: rowOrder,
    colLabels: colOrder,
    cells,
    min,
    max,
  };
}

export function computeColumnStats(rows: DataRow[], columns: ColumnSchema[]): ColumnStats[] {
  return columns
    .filter((c) => c.type === 'numeric')
    .map((col) => {
      const nums: number[] = [];
      let missing = 0;
      for (const row of rows) {
        const val = tryParseNumeric(row[col.key]);
        if (val === null) missing++;
        else nums.push(val);
      }

      if (nums.length === 0) {
        return {
          key: col.key,
          label: col.label,
          count: 0,
          missing,
          sum: 0,
          mean: 0,
          median: 0,
          min: 0,
          max: 0,
          stdDev: 0,
        };
      }

      const sorted = [...nums].sort((a, b) => a - b);
      const sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / nums.length;
      const mid = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const variance =
        nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / nums.length;

      return {
        key: col.key,
        label: col.label,
        count: nums.length,
        missing,
        sum,
        mean,
        median,
        min: sorted[0],
        max: sorted[sorted.length - 1],
        stdDev: Math.sqrt(variance),
      };
    });
}

export interface HistogramBin {
  rangeLabel: string;
  start: number;
  end: number;
  count: number;
}

export function computeHistogram(
  rows: DataRow[],
  numericKey: string,
  binCount = 8
): HistogramBin[] {
  const vals = rows
    .map((r) => tryParseNumeric(r[numericKey]))
    .filter((v): v is number => v !== null);

  if (vals.length === 0) return [];
  const min = Math.min(...vals);
  const max = Math.max(...vals);

  if (min === max) {
    return [
      {
        rangeLabel: formatCompactNumber(min),
        start: min,
        end: max,
        count: vals.length,
      },
    ];
  }

  const safeBins = Math.max(2, Math.min(binCount, vals.length));
  const step = (max - min) / safeBins;
  const bins: HistogramBin[] = Array.from({ length: safeBins }, (_, i) => {
    const start = min + i * step;
    const end = i === safeBins - 1 ? max : min + (i + 1) * step;
    return {
      rangeLabel: `${formatCompactNumber(start)}–${formatCompactNumber(end)}`,
      start,
      end,
      count: 0,
    };
  });

  for (const val of vals) {
    const idx = Math.min(safeBins - 1, Math.floor((val - min) / step));
    bins[idx].count += 1;
  }

  return bins;
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 10_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  if (Number.isInteger(value)) return value.toLocaleString('en-US');
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function formatExactNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Number.isInteger(value)) return value.toLocaleString('en-US');
  return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function serializeDatasetToCsv(columns: ColumnSchema[], rows: DataRow[]): string {
  const escapeCell = (cell: DataCell): string => {
    if (cell === null || cell === undefined) return '';
    const str = String(cell);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escapeCell(c.label)).join(',');
  const bodyLines = rows.map((row) => columns.map((c) => escapeCell(row[c.key])).join(','));
  return [headerLine, ...bodyLines].join('\n');
}

export function createDatasetFromParse(
  name: string,
  description: string,
  sourceType: Dataset['sourceType'],
  columns: ColumnSchema[],
  rows: DataRow[]
): Dataset {
  return {
    id: `ds_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || 'Custom Dataset',
    description: description.trim() || `${rows.length} records across ${columns.length} fields`,
    sourceType,
    updatedAt: new Date().toISOString().slice(0, 10),
    columns,
    rows,
  };
}
