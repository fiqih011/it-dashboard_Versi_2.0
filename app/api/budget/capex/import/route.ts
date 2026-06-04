import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

interface ImportRow {
  itemCode: string;
  itemDescription: string;
  noCapex: string;
  itemRemark: string;
  totalBudget: number;
}

interface ImportPayload {
  year: string;
  rows: ImportRow[];
}

interface ImportRowResult {
  rowNumber: number;
  budgetDisplayId: string;
  itemCode: string;
  itemDescription: string;
  noCapex: string;
  itemRemark: string;
  totalBudget: number;
  status: "success" | "error";
  message?: string;
}

// ─────────────────────────────────────────────────────────────
// HELPER — Generate next Display IDs
// Format: CA-{2-digit-year}{4-digit-seq}
// Contoh: CA-260003
// ─────────────────────────────────────────────────────────────

async function generateNextDisplayIds(
  year: string,
  count: number
): Promise<string[]> {
  const yearSuffix = year.slice(-2); // "2026" → "26"
  const prefix = `CA-${yearSuffix}`;

  const last = await prisma.budgetPlanCapex.findFirst({
    where: {
      budgetDisplayId: { startsWith: prefix },
    },
    orderBy: { budgetDisplayId: "desc" },
    select: { budgetDisplayId: true },
  });

  let lastSeq = 0;
  if (last) {
    const seq = parseInt(last.budgetDisplayId.replace(prefix, ""), 10);
    if (!isNaN(seq)) lastSeq = seq;
  }

  return Array.from({ length: count }, (_, i) => {
    const next = lastSeq + i + 1;
    return `${prefix}${String(next).padStart(4, "0")}`;
  });
}

// ─────────────────────────────────────────────────────────────
// POST /api/budget/capex/import
// ─────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    // ── Validate payload shape ──
    if (
      typeof body !== "object" ||
      body === null ||
      !("year" in body) ||
      !("rows" in body)
    ) {
      return NextResponse.json(
        { error: "Payload tidak valid: butuh year dan rows" },
        { status: 400 }
      );
    }

    const payload = body as ImportPayload;

    if (typeof payload.year !== "string" || payload.year.trim() === "") {
      return NextResponse.json(
        { error: "Field year wajib diisi" },
        { status: 400 }
      );
    }

    if (!Array.isArray(payload.rows) || payload.rows.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data baris yang dikirim" },
        { status: 400 }
      );
    }

    const { year, rows } = payload;
    const yearNum = parseInt(year, 10);

    if (isNaN(yearNum)) {
      return NextResponse.json(
        { error: "Format year tidak valid" },
        { status: 400 }
      );
    }

    // ── Validate each row ──
    const validRows: { index: number; row: ImportRow }[] = [];
    const errorResults: ImportRowResult[] = [];

    rows.forEach((row, index) => {
      const rowNum = index + 1;

      if (typeof row.itemCode !== "string" || row.itemCode.trim() === "") {
        errorResults.push({
          rowNumber: rowNum,
          budgetDisplayId: "-",
          itemCode: row.itemCode ?? "",
          itemDescription: row.itemDescription ?? "",
          noCapex: row.noCapex ?? "",
          itemRemark: row.itemRemark ?? "",
          totalBudget: 0,
          status: "error",
          message: "Item Code tidak boleh kosong",
        });
        return;
      }

      if (
        typeof row.itemDescription !== "string" ||
        row.itemDescription.trim() === ""
      ) {
        errorResults.push({
          rowNumber: rowNum,
          budgetDisplayId: "-",
          itemCode: row.itemCode,
          itemDescription: row.itemDescription ?? "",
          noCapex: row.noCapex ?? "",
          itemRemark: row.itemRemark ?? "",
          totalBudget: 0,
          status: "error",
          message: "Item Description tidak boleh kosong",
        });
        return;
      }

      if (typeof row.noCapex !== "string" || row.noCapex.trim() === "") {
        errorResults.push({
          rowNumber: rowNum,
          budgetDisplayId: "-",
          itemCode: row.itemCode,
          itemDescription: row.itemDescription,
          noCapex: row.noCapex ?? "",
          itemRemark: row.itemRemark ?? "",
          totalBudget: 0,
          status: "error",
          message: "No. CAPEX tidak boleh kosong",
        });
        return;
      }

      const budget = Number(row.totalBudget);
      if (isNaN(budget) || budget < 0) {
        errorResults.push({
          rowNumber: rowNum,
          budgetDisplayId: "-",
          itemCode: row.itemCode,
          itemDescription: row.itemDescription,
          noCapex: row.noCapex,
          itemRemark: row.itemRemark ?? "",
          totalBudget: 0,
          status: "error",
          message: "Total Budget harus berupa angka positif",
        });
        return;
      }

      validRows.push({
        index,
        row: { ...row, totalBudget: budget },
      });
    });

    // Jika semua row error
    if (validRows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          totalRows: rows.length,
          successCount: 0,
          errorCount: errorResults.length,
          results: errorResults,
        },
        { status: 422 }
      );
    }

    // ── Generate Display IDs untuk valid rows ──
    const displayIds = await generateNextDisplayIds(year, validRows.length);

    // ── Insert ke DB ──
    const successResults: ImportRowResult[] = [];

    for (let i = 0; i < validRows.length; i++) {
      const { index, row } = validRows[i];
      const budgetDisplayId = displayIds[i];
      const rowNum = index + 1;

      try {
        await prisma.budgetPlanCapex.create({
          data: {
            budgetDisplayId,
            year: yearNum,
            itemCode: row.itemCode.trim(),
            itemDescription: row.itemDescription.trim(),
            noCapex: row.noCapex.trim(),
            itemRemark: row.itemRemark?.trim() || null,
            budgetPlanAmount: BigInt(row.totalBudget),
            budgetRealisasiAmount: BigInt(0),
            budgetRemainingAmount: BigInt(row.totalBudget),
          },
        });

        successResults.push({
          rowNumber: rowNum,
          budgetDisplayId,
          itemCode: row.itemCode.trim(),
          itemDescription: row.itemDescription.trim(),
          noCapex: row.noCapex.trim(),
          itemRemark: row.itemRemark?.trim() ?? "",
          totalBudget: row.totalBudget,
          status: "success",
        });
      } catch (dbErr) {
        console.error(`Import CAPEX row ${rowNum} DB error:`, dbErr);
        errorResults.push({
          rowNumber: rowNum,
          budgetDisplayId: "-",
          itemCode: row.itemCode,
          itemDescription: row.itemDescription,
          noCapex: row.noCapex,
          itemRemark: row.itemRemark ?? "",
          totalBudget: row.totalBudget,
          status: "error",
          message: "Gagal menyimpan ke database",
        });
      }
    }

    const allResults: ImportRowResult[] = [
      ...successResults,
      ...errorResults,
    ].sort((a, b) => a.rowNumber - b.rowNumber);

    return NextResponse.json({
      success: true,
      totalRows: rows.length,
      successCount: successResults.length,
      errorCount: errorResults.length,
      results: allResults,
    });
  } catch (error) {
    console.error("IMPORT CAPEX ERROR:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses import" },
      { status: 500 }
    );
  }
}