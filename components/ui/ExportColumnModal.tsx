"use client";

import { useState, useEffect } from "react";
import { X, Download, CheckSquare, Square, FileSpreadsheet } from "lucide-react";
import type { ExportColumn } from "@/lib/exportExcel";

type Props<T extends object> = {
  isOpen: boolean;
  onClose: () => void;
  onExport: (selectedKeys: (keyof T)[]) => void;
  columns: ExportColumn<T>[];
  defaultSelected?: (keyof T)[];
  title?: string;
  rowCount: number;
};

export default function ExportColumnModal<T extends object>({
  isOpen,
  onClose,
  onExport,
  columns,
  defaultSelected,
  title = "Export to Excel",
  rowCount,
}: Props<T>) {
  const [selected, setSelected] = useState<Set<keyof T>>(
    new Set(defaultSelected ?? columns.map((c) => c.key))
  );

  useEffect(() => {
    if (isOpen) {
      setSelected(new Set(defaultSelected ?? columns.map((c) => c.key)));
    }
  }, [isOpen, columns, defaultSelected]);

  if (!isOpen) return null;

  const toggleAll = () => {
    if (selected.size === columns.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(columns.map((c) => c.key)));
    }
  };

  const toggle = (key: keyof T) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleExport = () => {
    // Keep original column order
    const orderedKeys = columns
      .filter((c) => selected.has(c.key))
      .map((c) => c.key as keyof T);
    onExport(orderedKeys);
    onClose();
  };

  const allChecked = selected.size === columns.length;
  const someChecked = selected.size > 0 && selected.size < columns.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">{title}</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {rowCount} row{rowCount !== 1 ? "s" : ""} · {selected.size} column{selected.size !== 1 ? "s" : ""} selected
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Select all toggle */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-100">
          <button
            onClick={toggleAll}
            className="flex items-center gap-2 text-xs font-semibold text-gray-600 hover:text-indigo-600 transition-colors"
          >
            {allChecked ? (
              <CheckSquare className="w-4 h-4 text-indigo-500" />
            ) : someChecked ? (
              <CheckSquare className="w-4 h-4 text-indigo-300" />
            ) : (
              <Square className="w-4 h-4" />
            )}
            {allChecked ? "Deselect All" : "Select All"}
          </button>
        </div>

        {/* Column list */}
        <div className="px-6 py-4 max-h-72 overflow-y-auto space-y-1">
          {columns.map((col) => {
            const checked = selected.has(col.key);
            return (
              <button
                key={String(col.key)}
                onClick={() => toggle(col.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                  checked
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {checked ? (
                  <CheckSquare className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-gray-300 flex-shrink-0" />
                )}
                <span className="text-xs font-medium">{col.label}</span>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={selected.size === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>
    </div>
  );
}