import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Plus, Search } from 'lucide-react';
import type { ColumnSchema, DataCell, DataRow } from '../types/data';
import { formatExactNumber, serializeDatasetToCsv, tryParseNumeric } from '../utils/dataParser';

interface DataTableViewProps {
  datasetName: string;
  columns: ColumnSchema[];
  rows: DataRow[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onAddRow: (row: DataRow) => void;
}

export const DataTableView: React.FC<DataTableViewProps> = ({
  datasetName,
  columns,
  rows,
  searchQuery,
  onSearchChange,
  onAddRow,
}) => {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [isAdding, setIsAdding] = useState(false);
  const [draftRow, setDraftRow] = useState<Record<string, string>>({});

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      const numA = tryParseNumeric(av);
      const numB = tryParseNumeric(bv);
      if (numA !== null && numB !== null) {
        return sortDir === 'asc' ? numA - numB : numB - numA;
      }
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleExportCsv = () => {
    const csv = serializeDatasetToCsv(columns, sortedRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveRow = (e: React.FormEvent) => {
    e.preventDefault();
    const newRow: DataRow = {};
    for (const col of columns) {
      const raw = (draftRow[col.key] ?? '').trim();
      if (!raw) {
        newRow[col.key] = null;
      } else if (col.type === 'numeric') {
        const num = tryParseNumeric(raw);
        newRow[col.key] = num !== null ? num : raw;
      } else {
        newRow[col.key] = raw;
      }
    }
    onAddRow(newRow);
    setDraftRow({});
    setIsAdding(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter table rows..."
            aria-label="Filter table rows"
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAdding((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {isAdding ? 'Close Row Editor' : 'Add Record'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {isAdding && (
        <form
          onSubmit={handleSaveRow}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <div className="text-xs font-semibold text-slate-900">Append New Record</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {columns.map((col) => (
              <div key={col.key}>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  {col.label}
                </label>
                <input
                  type={col.type === 'numeric' ? 'number' : 'text'}
                  step="any"
                  value={draftRow[col.key] ?? ''}
                  onChange={(e) =>
                    setDraftRow((prev) => ({ ...prev, [col.key]: e.target.value }))
                  }
                  placeholder={col.type === 'numeric' ? '0' : 'Value'}
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-md bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              Save Record
            </button>
          </div>
        </form>
      )}

      {sortedRows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-900">No matching rows found</p>
          <p className="text-xs text-slate-500 mt-1">
            Adjust your search filter or add a new record to populate this table.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-medium text-slate-400 w-10">#</th>
                  {columns.map((col) => {
                    const isSorted = sortKey === col.key;
                    return (
                      <th key={col.key} className="px-4 py-2.5 font-medium text-slate-700 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className={`inline-flex items-center gap-1 hover:text-slate-900 ${
                            col.type === 'numeric' ? 'ml-auto flex-row-reverse' : ''
                          }`}
                        >
                          <span>{col.label}</span>
                          {isSorted &&
                            (sortDir === 'asc' ? (
                              <ArrowUp className="w-3 h-3 text-blue-600" />
                            ) : (
                              <ArrowDown className="w-3 h-3 text-blue-600" />
                            ))}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedRows.map((row, idx) => (
                  <tr key={idx} className="h-10 hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2 font-mono tabular-nums text-slate-400">
                      {idx + 1}
                    </td>
                    {columns.map((col) => {
                      const val: DataCell = row[col.key];
                      const isNumeric = col.type === 'numeric' && typeof val === 'number';
                      return (
                        <td
                          key={col.key}
                          className={`px-4 py-2 whitespace-nowrap ${
                            isNumeric
                              ? 'text-right font-mono tabular-nums text-slate-900'
                              : 'text-left text-slate-700'
                          }`}
                        >
                          {val === null || val === undefined
                            ? '—'
                            : isNumeric
                              ? formatExactNumber(val as number)
                              : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-500">
            <span>Showing {sortedRows.length} records</span>
            <span className="font-mono tabular-nums">{columns.length} columns</span>
          </div>
        </div>
      )}
    </div>
  );
};
