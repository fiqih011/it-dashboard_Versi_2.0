import * as XLSX from "xlsx";

export type ExportColumn<T> = {
  key: keyof T;
  label: string;
  format?: (value: T[keyof T], row: T) => string | number;
};

export function exportToExcel<T extends object>(
  data: T[],
  columns: ExportColumn<T>[],
  filename: string
): void {
  if (data.length === 0) return;

  const header = columns.map((col) => col.label);

  const rows = data.map((row) =>
    columns.map((col) => {
      const value = row[col.key];

      if (col.format) {
        return col.format(value, row);
      }

      if (value === null || value === undefined) {
        return "";
      }

      // Pastikan number tetap number supaya Excel baca numeric
      if (typeof value === "number") {
        return value;
      }

      return String(value);
    })
  );

  const worksheet = XLSX.utils.aoa_to_sheet([header, ...rows]);

  // Auto column widths
  const colWidths = columns.map((col, i) => {
    const maxLen = Math.max(
      col.label.length,
      ...rows.map((row) => String(row[i] ?? "").length)
    );

    return {
      wch: Math.min(maxLen + 2, 50),
    };
  });

  worksheet["!cols"] = colWidths;

  // Header style
  const range = XLSX.utils.decode_range(worksheet["!ref"] || "A1");

  for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = XLSX.utils.encode_cell({ r: 0, c });

    if (worksheet[cell]) {
      worksheet[cell].s = {
        font: {
          bold: true,
        },
        fill: {
          fgColor: {
            rgb: "EEF2FF",
          },
        },
        alignment: {
          horizontal: "center",
        },
      };
    }
  }

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, "Data");

  const date = new Date().toISOString().slice(0, 10);

  XLSX.writeFile(workbook, `${filename}_${date}.xlsx`);
}

// ─────────────────────────────────────────
// COLUMN DEFINITIONS
// ─────────────────────────────────────────

import type { BudgetPlanRow } from "@/components/table/BudgetPlanTable";
import type { BudgetPlanCapexRow } from "@/components/table/BudgetPlanCapexTable";
import type { TransactionRow } from "@/components/table/TransactionTable";
import type { TransactionCapexRow } from "@/components/table/TransactionCapexTable";

/**
 * Export numeric value TANPA:
 * - Rp
 * - titik ribuan
 * - format currency
 *
 * Supaya Excel baca sebagai pure number.
 */
function formatNumber(value: unknown): number | string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "number") {
    return value;
  }

  const parsed = Number(value);

  if (Number.isNaN(parsed)) {
    return String(value);
  }

  return parsed;
}

//
// BUDGET PLAN OPEX
//
export const BUDGET_PLAN_OPEX_COLUMNS: ExportColumn<BudgetPlanRow>[] = [
  { key: "displayId", label: "Budget ID" },
  { key: "coa", label: "COA" },
  { key: "category", label: "Category" },
  { key: "component", label: "Component" },

  { key: "totalBudget", label: "Total Budget", format: (v) => formatNumber(v) },
  { key: "totalRealisasi", label: "Realization", format: (v) => formatNumber(v) },
  { key: "remaining", label: "Remaining", format: (v) => formatNumber(v) },
];

//
// BUDGET PLAN CAPEX
//
export const BUDGET_PLAN_CAPEX_COLUMNS: ExportColumn<BudgetPlanCapexRow>[] = [
  { key: "budgetId", label: "Budget ID" },
  { key: "itemCode", label: "Item Code" },
  { key: "itemDescription", label: "Item Description" },
  { key: "noCapex", label: "No CAPEX" },
  { key: "itemRemark", label: "Item Remark" },

  { key: "totalBudget", label: "Total Budget", format: (v) => formatNumber(v) },
  { key: "totalRealisasi", label: "Realization", format: (v) => formatNumber(v) },
  { key: "remaining", label: "Remaining", format: (v) => formatNumber(v) },
];

//
// TRANSACTION OPEX
//
export const TRANSACTION_OPEX_COLUMNS: ExportColumn<TransactionRow>[] = [
  { key: "displayId", label: "Transaction ID" },
  { key: "budgetPlanDisplayId", label: "Budget ID" },

  { key: "component", label: "Component" },

  { key: "vendor", label: "Vendor" },
  { key: "requester", label: "Requester" },
  { key: "prNumber", label: "PR Number" },
  { key: "poType", label: "PO Type" },
  { key: "poNumber", label: "PO Number" },
  { key: "grNumber", label: "GR Number" },
  { key: "description", label: "Description" },
  { key: "qty", label: "QTY" },

  // FIXED
  { key: "amount", label: "Amount", format: (v) => formatNumber(v) },

  { key: "submissionDate", label: "Submit Date" },
  { key: "approvedDate", label: "Approve Date" },
  { key: "deliveryDate", label: "Delivery Date" },
  { key: "oc", label: "O / C" },
  { key: "ccLob", label: "CC / LOB" },
  { key: "coa", label: "COA" },
  { key: "status", label: "Status" },
  { key: "notes", label: "Notes" },
];

//
// TRANSACTION CAPEX
//
export const TRANSACTION_CAPEX_COLUMNS: ExportColumn<TransactionCapexRow>[] = [
  { key: "transactionDisplayId", label: "Transaction ID" },

  { key: "budgetPlanCapexId", label: "Budget ID" },
  { key: "noCapex", label: "No CAPEX" },

  { key: "vendor", label: "Vendor" },
  { key: "requester", label: "Requester" },
  { key: "projectCode", label: "Project Code" },
  { key: "noUi", label: "No UI" },
  { key: "prNumber", label: "PR Number" },
  { key: "poType", label: "PO Type" },
  { key: "poNumber", label: "PO Number" },
  { key: "documentGr", label: "GR Document" },
  { key: "description", label: "Description" },
  { key: "qty", label: "QTY" },

  // FIXED
  { key: "amount", label: "Amount", format: (v) => formatNumber(v) },

  { key: "assetNumber", label: "Asset No" },
  { key: "submissionDate", label: "Submit Date" },
  { key: "approvedDate", label: "Approve Date" },
  { key: "deliveryStatus", label: "Delivery Status" },
  { key: "oc", label: "O / C" },
  { key: "ccLob", label: "CC / LOB" },
  { key: "status", label: "Status" },
  { key: "notes", label: "Notes" },
];