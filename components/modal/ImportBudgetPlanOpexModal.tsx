"use client";

import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  Loader2,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

interface PreviewRow {
  rowNumber: number;
  coa: string;
  category: string;
  component: string;
  totalBudget: number;
  hasError: boolean;
  errorMessage: string;
}

interface ImportResultRow {
  rowNumber: number;
  displayId: string;
  coa: string;
  category: string;
  component: string;
  totalBudget: number;
  status: "success" | "error";
  message?: string;
}

interface ImportApiResponse {
  success: boolean;
  totalRows: number;
  successCount: number;
  errorCount: number;
  results: ImportResultRow[];
  error?: string;
}

type ImportStep = "idle" | "preview" | "result";

interface Props {
  open: boolean;
  year: string;
  onClose: () => void;
  onSuccess: () => void;
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

function fmt(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(n);
}

function normalizeHeader(raw: unknown): string {
  return String(raw ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Kolom yang wajib ada di file Excel (case-insensitive)
const EXPECTED_HEADERS: Record<string, string> = {
  coa: "coa",
  category: "category",
  component: "component",
  "total budget": "totalBudget",
};

// ─────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────

export default function ImportBudgetPlanOpexModal({
  open,
  year,
  onClose,
  onSuccess,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<ImportStep>("idle");
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [importResults, setImportResults] = useState<ImportResultRow[]>([]);
  const [importSummary, setImportSummary] = useState({
    totalRows: 0,
    successCount: 0,
    errorCount: 0,
  });
  const [isImporting, setIsImporting] = useState(false);

  // ── Reset semua state ──
  function handleReset() {
    setStep("idle");
    setFileName("");
    setParseError("");
    setPreviewRows([]);
    setImportResults([]);
    setImportSummary({ totalRows: 0, successCount: 0, errorCount: 0 });
    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleClose() {
    handleReset();
    onClose();
  }

  // ── Parse Excel file ──
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setParseError("");
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        if (!data) throw new Error("File tidak bisa dibaca");

        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) throw new Error("File Excel tidak memiliki sheet");

        const sheet = workbook.Sheets[sheetName];
        const rawRows: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: "",
        });

        if (rawRows.length < 2) {
          throw new Error("File tidak memiliki data (minimal 1 baris data + header)");
        }

        // Baca header row (row pertama)
        const headerRow = rawRows[0] as unknown[];
        const normalizedHeaders = headerRow.map(normalizeHeader);

        // Cek header wajib
        const missingHeaders: string[] = [];
        const colIndexMap: Record<string, number> = {};

        for (const [expected, fieldKey] of Object.entries(EXPECTED_HEADERS)) {
          const idx = normalizedHeaders.indexOf(expected);
          if (idx === -1) {
            missingHeaders.push(expected.toUpperCase());
          } else {
            colIndexMap[fieldKey] = idx;
          }
        }

        if (missingHeaders.length > 0) {
          throw new Error(
            `Kolom tidak ditemukan: ${missingHeaders.join(", ")}. Pastikan menggunakan template yang benar.`
          );
        }

        // Parse data rows
        const parsed: PreviewRow[] = [];

        for (let i = 1; i < rawRows.length; i++) {
          const row = rawRows[i] as unknown[];
          const rowNum = i; // 1-based (row 1 = header, row 2 = data pertama)

          const coa = String(row[colIndexMap["coa"]] ?? "").trim();
          const category = String(row[colIndexMap["category"]] ?? "").trim();
          const component = String(row[colIndexMap["component"]] ?? "").trim();
          const rawBudget = row[colIndexMap["totalBudget"]];
          const totalBudget = Number(rawBudget);

          // Skip baris kosong (semua kolom penting kosong)
          if (!coa && !category && !component && !rawBudget) continue;

          let hasError = false;
          const errorParts: string[] = [];

          if (!coa) { hasError = true; errorParts.push("COA kosong"); }
          if (!category) { hasError = true; errorParts.push("Category kosong"); }
          if (!component) { hasError = true; errorParts.push("Component kosong"); }
          if (isNaN(totalBudget) || totalBudget < 0) {
            hasError = true;
            errorParts.push("Total Budget tidak valid");
          }

          parsed.push({
            rowNumber: rowNum,
            coa,
            category,
            component,
            totalBudget: isNaN(totalBudget) ? 0 : totalBudget,
            hasError,
            errorMessage: errorParts.join(", "),
          });
        }

        if (parsed.length === 0) {
          throw new Error("Tidak ada data yang valid di file Excel");
        }

        setPreviewRows(parsed);
        setStep("preview");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Gagal membaca file Excel";
        setParseError(msg);
        setStep("idle");
      }
    };

    reader.readAsArrayBuffer(file);
  }

  // ── Submit import ──
  async function handleImport() {
    const validRows = previewRows
      .filter((r) => !r.hasError)
      .map((r) => ({
        coa: r.coa,
        category: r.category,
        component: r.component,
        totalBudget: r.totalBudget,
      }));

    if (validRows.length === 0) {
      setParseError("Tidak ada baris yang valid untuk diimport");
      return;
    }

    setIsImporting(true);

    try {
      const res = await fetch("/api/budget/opex/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, rows: validRows }),
      });

      const json: ImportApiResponse = await res.json();

      if (!res.ok) {
        throw new Error(json.error ?? "Gagal melakukan import");
      }

      setImportResults(json.results);
      setImportSummary({
        totalRows: json.totalRows,
        successCount: json.successCount,
        errorCount: json.errorCount,
      });
      setStep("result");

      if (json.successCount > 0) {
        onSuccess();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setParseError(msg);
    } finally {
      setIsImporting(false);
    }
  }

  // ── Download template ──
  function handleDownloadTemplate() {
    const wb = XLSX.utils.book_new();
    const wsData = [
      ["Budget ID", "COA", "Category", "Component", "Total Budget", "Realization", "Remaining"],
      ["(auto-generated)", "0101", "Contoh Category", "Contoh Component", 5000000, "", ""],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Set column widths
    ws["!cols"] = [
      { wch: 18 },
      { wch: 10 },
      { wch: 20 },
      { wch: 25 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Data");
    XLSX.writeFile(wb, `Template_Import_Budget_Plan_OPEX_${year}.xlsx`);
  }

  if (!open) return null;

  const validCount = previewRows.filter((r) => !r.hasError).length;
  const errorCount = previewRows.filter((r) => r.hasError).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center">
              <Upload className="w-4.5 h-4.5 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-800">
                Import Budget Plan OPEX
              </h2>
              <p className="text-xs text-gray-400">
                Tahun {year} — Budget ID akan di-generate otomatis
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* ── STEP: IDLE ── */}
          {step === "idle" && (
            <>
              {/* Upload area */}
              <div
                className="border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/30 transition-all group"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 group-hover:bg-indigo-100 flex items-center justify-center transition-colors">
                  <FileSpreadsheet className="w-7 h-7 text-indigo-500" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold text-gray-700">
                    Klik untuk memilih file Excel
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Format: .xlsx atau .xls — Maksimal 5MB
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              {/* Error parse */}
              {parseError && (
                <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-100 rounded-xl">
                  <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-red-600">{parseError}</p>
                </div>
              )}

              {/* Info template */}
              <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl space-y-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  <p className="text-xs font-semibold text-amber-700">
                    Panduan Import
                  </p>
                </div>
                <ul className="text-xs text-amber-700 space-y-1 pl-6 list-disc">
                  <li>Gunakan template yang disediakan atau hasil export existing</li>
                  <li>
                    Kolom wajib:{" "}
                    <span className="font-semibold">COA, Category, Component, Total Budget</span>
                  </li>
                  <li>
                    Kolom <span className="font-semibold">Budget ID, Realization, Remaining</span>{" "}
                    diabaikan (otomatis)
                  </li>
                  <li>Baris kosong akan dilewati secara otomatis</li>
                  <li>
                    Budget ID akan di-generate otomatis mengikuti format{" "}
                    <span className="font-mono font-semibold">OP-{year.slice(-2)}XXXX</span>
                  </li>
                </ul>
              </div>
            </>
          )}

          {/* ── STEP: PREVIEW ── */}
          {step === "preview" && (
            <>
              {/* File info + summary */}
              <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-100">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-indigo-500" />
                  <div>
                    <p className="text-xs font-semibold text-gray-700">{fileName}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {previewRows.length} baris ditemukan
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {validCount} valid
                  </span>
                  {errorCount > 0 && (
                    <span className="flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 border border-red-100 px-2.5 py-1 rounded-lg">
                      <XCircle className="w-3.5 h-3.5" />
                      {errorCount} error
                    </span>
                  )}
                </div>
              </div>

              {parseError && (
                <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-100 rounded-xl">
                  <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-red-600">{parseError}</p>
                </div>
              )}

              {/* Preview table */}
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500 w-14">
                          Row
                        </th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">COA</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Category</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Component</th>
                        <th className="px-3 py-2.5 text-right font-semibold text-gray-500">
                          Total Budget
                        </th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {previewRows.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={row.hasError ? "bg-red-50" : "bg-white hover:bg-gray-50"}
                        >
                          <td className="px-3 py-2 text-gray-400">{row.rowNumber}</td>
                          <td className="px-3 py-2 text-gray-700 font-mono">{row.coa || <span className="text-red-400 italic">kosong</span>}</td>
                          <td className="px-3 py-2 text-gray-700">{row.category || <span className="text-red-400 italic">kosong</span>}</td>
                          <td className="px-3 py-2 text-gray-700">{row.component || <span className="text-red-400 italic">kosong</span>}</td>
                          <td className="px-3 py-2 text-right text-gray-700 font-mono">
                            {row.totalBudget > 0 ? fmt(row.totalBudget) : <span className="text-red-400">0</span>}
                          </td>
                          <td className="px-3 py-2">
                            {row.hasError ? (
                              <span className="flex items-center gap-1 text-red-600">
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-40">{row.errorMessage}</span>
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-emerald-600">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Valid
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {errorCount > 0 && validCount > 0 && (
                <div className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-100 rounded-xl">
                  <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-700">
                    Baris yang error akan{" "}
                    <span className="font-semibold">dilewati</span>. Hanya{" "}
                    <span className="font-semibold">{validCount} baris valid</span> yang akan
                    diimport.
                  </p>
                </div>
              )}

              {validCount === 0 && (
                <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-100 rounded-xl">
                  <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-red-600 font-medium">
                    Tidak ada baris yang valid. Perbaiki file Excel terlebih dahulu.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ── STEP: RESULT ── */}
          {step === "result" && (
            <>
              {/* Summary cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 text-center">
                  <p className="text-2xl font-bold text-gray-800">
                    {importSummary.totalRows}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Total Baris</p>
                </div>
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100 text-center">
                  <p className="text-2xl font-bold text-emerald-600">
                    {importSummary.successCount}
                  </p>
                  <p className="text-xs text-emerald-500 mt-1">Berhasil</p>
                </div>
                <div
                  className={`p-4 rounded-xl border text-center ${
                    importSummary.errorCount > 0
                      ? "bg-red-50 border-red-100"
                      : "bg-gray-50 border-gray-100"
                  }`}
                >
                  <p
                    className={`text-2xl font-bold ${
                      importSummary.errorCount > 0 ? "text-red-600" : "text-gray-400"
                    }`}
                  >
                    {importSummary.errorCount}
                  </p>
                  <p
                    className={`text-xs mt-1 ${
                      importSummary.errorCount > 0 ? "text-red-400" : "text-gray-400"
                    }`}
                  >
                    Gagal
                  </p>
                </div>
              </div>

              {/* Result table */}
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500 w-14">Row</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Budget ID</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">COA</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Category</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Component</th>
                        <th className="px-3 py-2.5 text-right font-semibold text-gray-500">Total Budget</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {importResults.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={row.status === "success" ? "bg-white hover:bg-gray-50" : "bg-red-50"}
                        >
                          <td className="px-3 py-2 text-gray-400">{row.rowNumber}</td>
                          <td className="px-3 py-2 font-mono font-semibold text-indigo-600">
                            {row.status === "success" ? row.displayId : "-"}
                          </td>
                          <td className="px-3 py-2 text-gray-700 font-mono">{row.coa}</td>
                          <td className="px-3 py-2 text-gray-700">{row.category}</td>
                          <td className="px-3 py-2 text-gray-700">{row.component}</td>
                          <td className="px-3 py-2 text-right font-mono text-gray-700">
                            {fmt(row.totalBudget)}
                          </td>
                          <td className="px-3 py-2">
                            {row.status === "success" ? (
                              <span className="flex items-center gap-1 text-emerald-600 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Berhasil
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-red-600">
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-36">{row.message}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/50 rounded-b-2xl">
          {/* Kiri: download template */}
          <button
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download Template
          </button>

          {/* Kanan: action buttons */}
          <div className="flex items-center gap-2.5">
            {step === "idle" && (
              <button
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
              >
                Batal
              </button>
            )}

            {step === "preview" && (
              <>
                <button
                  onClick={handleReset}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
                  disabled={isImporting}
                >
                  Ganti File
                </button>
                <button
                  onClick={handleImport}
                  disabled={isImporting || validCount === 0}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Mengimport...
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      Import {validCount} Baris
                    </>
                  )}
                </button>
              </>
            )}

            {step === "result" && (
              <>
                {importSummary.errorCount > 0 && (
                  <button
                    onClick={handleReset}
                    className="px-4 py-2 text-xs font-semibold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
                  >
                    Import Lagi
                  </button>
                )}
                <button
                  onClick={handleClose}
                  className="px-5 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
                >
                  Selesai
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}