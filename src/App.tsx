import React, { useEffect, useMemo, useState } from 'react';
import { Menu, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { DataImportModal } from './components/DataImportModal';
import { DataTableView } from './components/DataTableView';
import { DistributionView } from './components/DistributionView';
import { OverviewView } from './components/OverviewView';
import { StudioView } from './components/StudioView';
import { SAMPLE_DATASETS } from './data/sampleDatasets';
import type {
  AggregationMode,
  DashboardView,
  DataRow,
  Dataset,
  SortOrder,
} from './types/data';

const STORAGE_CUSTOM_DATASETS = 'lattice_custom_datasets_v1';
const STORAGE_ACTIVE_DATASET_ID = 'lattice_active_dataset_id_v1';

function loadStoredCustomDatasets(): Dataset[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_DATASETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [customDatasets, setCustomDatasets] = useState<Dataset[]>(loadStoredCustomDatasets);
  const [sampleOverrides, setSampleOverrides] = useState<Record<string, DataRow[]>>({});
  const [activeDatasetId, setActiveDatasetId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_ACTIVE_DATASET_ID) ?? SAMPLE_DATASETS[0].id;
    } catch {
      return SAMPLE_DATASETS[0].id;
    }
  });

  const [activeView, setActiveView] = useState<DashboardView>('overview');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Persist custom datasets and active selection
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_DATASETS, JSON.stringify(customDatasets));
    } catch {
      // Ignore storage quota issues
    }
  }, [customDatasets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_DATASET_ID, activeDatasetId);
    } catch {
      // Ignore storage quota issues
    }
  }, [activeDatasetId]);

  const allDatasets = useMemo(() => {
    const hydratedSamples = SAMPLE_DATASETS.map((ds) =>
      sampleOverrides[ds.id] ? { ...ds, rows: sampleOverrides[ds.id] } : ds
    );
    return [...customDatasets, ...hydratedSamples];
  }, [customDatasets, sampleOverrides]);

  const activeDataset = useMemo(
    () => allDatasets.find((d) => d.id === activeDatasetId) ?? allDatasets[0],
    [allDatasets, activeDatasetId]
  );

  // Field mapping state (auto-resets cleanly when switching datasets)
  const [xKey, setXKey] = useState<string>('');
  const [yKey, setYKey] = useState<string>('');
  const [groupByKey, setGroupByKey] = useState<string>('none');
  const [aggregation, setAggregation] = useState<AggregationMode>('sum');
  const [sortOrder, setSortOrder] = useState<SortOrder>('original');

  // Interactive filter state
  const [filterColKey, setFilterColKey] = useState<string>('');
  const [filterValue, setFilterValue] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Sync default dimensions when activeDataset changes
  useEffect(() => {
    const cols = activeDataset.columns;
    const firstDim = cols.find((c) => c.type === 'date') ?? cols.find((c) => c.type === 'categorical') ?? cols[0];
    const firstNum = cols.find((c) => c.type === 'numeric') ?? cols[cols.length - 1];
    const secondDim = cols.find((c) => c.type === 'categorical' && c.key !== firstDim?.key);

    setXKey(firstDim?.key ?? '');
    setYKey(firstNum?.key ?? '');
    setGroupByKey(secondDim?.key ?? 'none');
    setFilterColKey(firstDim?.key ?? '');
    setFilterValue(null);
    setSearchQuery('');
  }, [activeDataset.id, activeDataset.columns]);

  const safeXKey = activeDataset.columns.some((c) => c.key === xKey)
    ? xKey
    : activeDataset.columns[0]?.key ?? '';
  const safeYKey = activeDataset.columns.some((c) => c.key === yKey)
    ? yKey
    : activeDataset.columns.find((c) => c.type === 'numeric')?.key ?? activeDataset.columns[0]?.key ?? '';
  const safeFilterCol = activeDataset.columns.some((c) => c.key === filterColKey)
    ? filterColKey
    : safeXKey;

  const filterValues = useMemo(() => {
    const seen = new Set<string>();
    for (const row of activeDataset.rows) {
      const val = row[safeFilterCol];
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        seen.add(String(val));
      }
      if (seen.size >= 16) break;
    }
    return Array.from(seen);
  }, [activeDataset.rows, safeFilterCol]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeDataset.rows.filter((row) => {
      if (filterValue !== null) {
        const target = filterColKey === safeXKey ? row[safeXKey] : row[safeFilterCol];
        if (String(target ?? '') !== filterValue) return false;
      }
      if (q) {
        const matches = activeDataset.columns.some((c) =>
          String(row[c.key] ?? '')
            .toLowerCase()
            .includes(q)
        );
        if (!matches) return false;
      }
      return true;
    });
  }, [activeDataset, filterValue, filterColKey, safeFilterCol, safeXKey, searchQuery]);

  const handleImportDataset = (dataset: Dataset) => {
    setCustomDatasets((prev) => [dataset, ...prev]);
    setActiveDatasetId(dataset.id);
    setActiveView('overview');
  };

  const handleDeleteCustomDataset = (id: string) => {
    setCustomDatasets((prev) => prev.filter((d) => d.id !== id));
    if (activeDatasetId === id) {
      setActiveDatasetId(SAMPLE_DATASETS[0].id);
    }
  };

  const handleAddRow = (newRow: DataRow) => {
    if (activeDataset.sourceType === 'sample') {
      setSampleOverrides((prev) => ({
        ...prev,
        [activeDataset.id]: [...activeDataset.rows, newRow],
      }));
    } else {
      setCustomDatasets((prev) =>
        prev.map((d) =>
          d.id === activeDataset.id ? { ...d, rows: [...d.rows, newRow] } : d
        )
      );
    }
  };

  const handleCrossFilterFromChart = (columnKey: string, label: string | null) => {
    if (label === null) {
      setFilterValue(null);
      return;
    }
    setFilterColKey(columnKey);
    setFilterValue((prev) =>
      filterColKey === columnKey && prev === label ? null : label
    );
  };

  const hasActiveFilters = filterValue !== null || searchQuery.trim() !== '';

  const sidebarContent = (
    <div className="flex flex-col h-full p-4 space-y-6 overflow-y-auto">
      {/* Dataset Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-900">Datasets</span>
          <button
            type="button"
            onClick={() => {
              setIsImportOpen(true);
              setIsMobileSidebarOpen(false);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        <div className="space-y-1">
          {allDatasets.map((ds) => {
            const isActive = ds.id === activeDataset.id;
            return (
              <div key={ds.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveDatasetId(ds.id);
                    setIsMobileSidebarOpen(false);
                  }}
                  className={`flex-1 text-left px-3 py-2 rounded-lg text-xs transition-colors min-w-0 ${
                    isActive
                      ? 'bg-slate-900 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="truncate">{ds.name}</div>
                  <div
                    className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                      isActive ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {ds.rows.length} rows · {ds.columns.length} cols
                  </div>
                </button>
                {ds.sourceType !== 'sample' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomDataset(ds.id)}
                    aria-label={`Delete ${ds.name}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Field Mapping */}
      <div className="space-y-3 pt-4 border-t border-slate-200">
        <div className="text-xs font-semibold text-slate-900">Field Mapping</div>

        <div>
          <label htmlFor="sidebar-x-axis" className="block text-[11px] font-medium text-slate-500 mb-1">
            X Dimension
          </label>
          <select
            id="sidebar-x-axis"
            value={safeXKey}
            onChange={(e) => {
              setXKey(e.target.value);
              setFilterValue(null);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          >
            {activeDataset.columns.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="sidebar-y-metric" className="block text-[11px] font-medium text-slate-500 mb-1">
            Y Metric
          </label>
          <select
            id="sidebar-y-metric"
            value={safeYKey}
            onChange={(e) => setYKey(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          >
            {activeDataset.columns
              .filter((c) => c.type === 'numeric')
              .map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label htmlFor="sidebar-group-by" className="block text-[11px] font-medium text-slate-500 mb-1">
            Group Series
          </label>
          <select
            id="sidebar-group-by"
            value={groupByKey}
            onChange={(e) => setGroupByKey(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          >
            <option value="none">None</option>
            {activeDataset.columns
              .filter((c) => c.key !== safeXKey)
              .map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="sidebar-agg" className="block text-[11px] font-medium text-slate-500 mb-1">
              Aggregate
            </label>
            <select
              id="sidebar-agg"
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value as AggregationMode)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
            >
              <option value="sum">Sum</option>
              <option value="avg">Average</option>
              <option value="count">Count</option>
              <option value="min">Min</option>
              <option value="max">Max</option>
            </select>
          </div>
          <div>
            <label htmlFor="sidebar-sort" className="block text-[11px] font-medium text-slate-500 mb-1">
              Order
            </label>
            <select
              id="sidebar-sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
            >
              <option value="original">Default</option>
              <option value="value-desc">Desc</option>
              <option value="value-asc">Asc</option>
              <option value="label-asc">A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Interactive Slice Filter */}
      <div className="space-y-2.5 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-900">Segment Filter</span>
          {filterValue && (
            <button
              type="button"
              onClick={() => setFilterValue(null)}
              className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
            >
              Reset
            </button>
          )}
        </div>

        <select
          aria-label="Filter dimension column"
          value={safeFilterCol}
          onChange={(e) => {
            setFilterColKey(e.target.value);
            setFilterValue(null);
          }}
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
        >
          {activeDataset.columns
            .filter((c) => c.type !== 'numeric')
            .map((c) => (
              <option key={c.key} value={c.key}>
                Filter by {c.label}
              </option>
            ))}
        </select>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {filterValues.map((val) => {
            const isSelected = filterValue === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => setFilterValue(isSelected ? null : val)}
                className={`px-2.5 py-1 rounded-md text-xs transition-colors truncate max-w-full ${
                  isSelected
                    ? 'bg-[#2563EB] text-white font-medium'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {val}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const navItems: Array<{ id: DashboardView; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'studio', label: 'Studio' },
    { id: 'distribution', label: 'Distribution' },
    { id: 'table', label: 'Table' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen((v) => !v)}
            aria-label="Toggle workspace controls"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            {isMobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('overview');
            }}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Lattice Analytics
          </a>
        </div>

        <nav aria-label="Dashboard views" className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#2563EB] text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
          >
            Import Data
          </button>
        </div>
      </header>

      {/* Mobile View Switcher */}
      <div className="md:hidden flex items-center gap-1 px-4 py-2 bg-white border-b border-slate-200 overflow-x-auto">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Workspace Split */}
      <div className="flex-1 flex min-w-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {isMobileSidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/30"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-white border-r border-slate-200 h-full z-10">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Context Header & Active Filters */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {activeDataset.name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{activeDataset.description}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {filteredRows.length} of {activeDataset.rows.length} rows
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeDataset.columns.length} columns
                  </span>
                </div>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterValue(null);
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear filter{filterValue ? `: ${filterValue}` : ''}
                </button>
              )}
            </div>

            {activeView === 'overview' && (
              <OverviewView
                columns={activeDataset.columns}
                rows={filteredRows}
                xKey={safeXKey}
                yKey={safeYKey}
                groupByKey={groupByKey}
                aggregation={aggregation}
                sortOrder={sortOrder}
                activeFilterColumn={safeFilterCol}
                activeCrossFilter={filterValue}
                onSelectCrossFilter={handleCrossFilterFromChart}
              />
            )}

            {activeView === 'studio' && (
              <StudioView
                columns={activeDataset.columns}
                rows={filteredRows}
                xKey={safeXKey}
                yKey={safeYKey}
                groupByKey={groupByKey}
                aggregation={aggregation}
                sortOrder={sortOrder}
                onChangeXKey={setXKey}
                onChangeYKey={setYKey}
                onChangeGroupByKey={setGroupByKey}
                onChangeAggregation={setAggregation}
                onChangeSortOrder={setSortOrder}
              />
            )}

            {activeView === 'distribution' && (
              <DistributionView
                columns={activeDataset.columns}
                rows={filteredRows}
                yKey={safeYKey}
                aggregation={aggregation}
              />
            )}

            {activeView === 'table' && (
              <DataTableView
                datasetName={activeDataset.name}
                columns={activeDataset.columns}
                rows={filteredRows}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onAddRow={handleAddRow}
              />
            )}
          </div>
        </main>
      </div>

      <DataImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleImportDataset}
      />
    </div>
  );
}
