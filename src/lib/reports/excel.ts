import "server-only";
import ExcelJS from "exceljs";

/**
 * Prevents CSV/formula injection: Excel (and other spreadsheet apps) treat
 * a leading =, +, -, @, tab, or carriage return as the start of a formula.
 * Values sourced from user input (names, notes, addresses, etc.) are
 * prefixed with a straight quote so they are always read back as text.
 */
export function sanitizeCell(value: unknown): unknown {
  if (typeof value !== "string") return value;
  if (/^[=+\-@\t\r]/.test(value)) return `'${value}`;
  return value;
}

export interface ReportColumn {
  header: string;
  key: string;
  width?: number;
}

export async function buildWorkbook(sheetName: string, columns: ReportColumn[], rows: Record<string, unknown>[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "PayMaster";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
  sheet.getRow(1).font = { bold: true };

  for (const row of rows) {
    const sanitized: Record<string, unknown> = {};
    for (const col of columns) {
      sanitized[col.key] = sanitizeCell(row[col.key]);
    }
    sheet.addRow(sanitized);
  }

  return workbook;
}

export async function workbookResponse(workbook: ExcelJS.Workbook, filename: string): Promise<Response> {
  const buffer = await workbook.xlsx.writeBuffer();
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
