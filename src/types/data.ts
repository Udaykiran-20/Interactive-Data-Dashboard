export type ColumnType = 'numeric' | 'categorical' | 'date';

export interface ColumnSchema {
  key: string;
  label: string;
  type: ColumnType;
}

export type DataCell = string | number | null;

export type DataRow = Record<string, DataCell>;

export interface Dataset {
  id: string;
  name: string;
  description: string;
  sourceType: 'sample' | 'csv' | 'json' | 'manual';
  updatedAt: string;
  columns: ColumnSchema[];
  rows: DataRow[];
}

export type ChartType = 'bar' | 'grouped-bar' | 'line' | 'area' | 'scatter' | 'donut' | 'heatmap';

export type AggregationMode = 'sum' | 'avg' | 'count' | 'min' | 'max';

export type SortOrder = 'original' | 'value-desc' | 'value-asc' | 'label-asc';

export type DashboardView = 'overview' | 'studio' | 'distribution' | 'table';

export interface ColumnStats {
  key: string;
  label: string;
  count: number;
  missing: number;
  sum: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  stdDev: number;
}

export interface AggregatedDatum {
  label: string;
  value: number;
  count: number;
  seriesValues?: Record<string, number>;
}
