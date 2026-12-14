import React, { useMemo, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { Dataset } from '../types/data';
import { createDatasetFromParse, parseDatasetAuto } from '../utils/dataParser';

interface DataImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (dataset: Dataset) => void;
}

const EXAMPLE_CSV = `Month,Category,Region,Revenue,Units,Margin
Jan,Hardware,North,18400,62,41.5
Jan,Software,North,24100,145,78.2
Feb,Hardware,South,15900,54,39.8
Feb,Software,South,26800,162,79.4
Mar,Hardware,West,21200,74,42.1
Mar,Software,West,31500,190,80.1`;

export const DataImportModal: React.FC<DataImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rawText, setRawText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewResult = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseDatasetAuto(rawText);
  }, [rawText]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!name.trim()) {
      setName(file.name.replace(/\.(csv|tsv|json|txt)$/i, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsText(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseDatasetAuto(rawText);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }

    const trimmed = rawText.trim();
    const sourceType: Dataset['sourceType'] =
      trimmed.startsWith('[') || trimmed.startsWith('{') ? 'json' : 'csv';

    const dataset = createDatasetFromParse(
      name.trim() || 'Imported Dataset',
      description.trim(),
      sourceType,
      parsed.columns,
      parsed.rows
    );

    onImport(dataset);
    setName('');
    setDescription('');
    setRawText('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-dialog-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="import-dialog-title" className="text-lg font-semibold text-slate-900">
              Import Custom Dataset
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Paste CSV, TSV, or JSON records, or upload a file to visualize immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dataset-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Dataset Name
              </label>
              <input
                id="dataset-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Regional Sales Q4"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="dataset-desc" className="block text-xs font-medium text-slate-700 mb-1.5">
                Notes (optional)
              </label>
              <input
                id="dataset-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief context about the fields"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label htmlFor="dataset-raw-input" className="text-xs font-medium text-slate-700">
                Data Input (CSV, TSV, or JSON Array)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRawText(EXAMPLE_CSV);
                    if (!name.trim()) setName('Sales & Margin Sample');
                    setErrorMsg(null);
                  }}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                >
                  Insert sample CSV
                </button>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload file
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.json,.txt"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>

            <textarea
              id="dataset-raw-input"
              rows={7}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setErrorMsg(null);
              }}
              placeholder={'Month,Category,Value\nJan,Alpha,1200\nFeb,Beta,1850'}
              className="w-full rounded-lg border border-slate-200 p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
              {errorMsg}
            </div>
          )}

          {previewResult && !previewResult.ok && !errorMsg && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {previewResult.error}
            </div>
          )}

          {previewResult && previewResult.ok && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-medium text-slate-800">Detected Schema Preview</span>
                <span className="font-mono tabular-nums">
                  {previewResult.rows.length} rows · {previewResult.columns.length} columns
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      {previewResult.columns.map((col) => (
                        <th key={col.key} className="px-3 py-2 font-medium text-slate-700 whitespace-nowrap">
                          {col.label}{' '}
                          <span className="font-normal text-slate-400">({col.type})</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewResult.rows.slice(0, 4).map((row, idx) => (
                      <tr key={idx}>
                        {previewResult.columns.map((col) => (
                          <td
                            key={col.key}
                            className={`px-3 py-1.5 whitespace-nowrap ${
                              col.type === 'numeric' ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'
                            }`}
                          >
                            {row[col.key] === null ? '—' : String(row[col.key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              Load Dataset
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
