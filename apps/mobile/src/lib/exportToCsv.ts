import Papa from "papaparse";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";

export interface ExcelSheet {
  name: string;
  rows: Record<string, string | number>[];
}

/**
 * Mobile's report export writes CSV via `papaparse` instead of a real workbook (`xlsx` pulled
 * in ~1.5MB of bundled ICU/codepage tables mobile doesn't otherwise need — web keeps the real
 * Excel export via `exceljs`, see RULES.md §17). A report with multiple named sheets is
 * flattened into one CSV with a `# <sheet name>` marker row between each, rather than one file
 * per sheet, so the share sheet still hands the user a single file.
 */
export async function exportReportToCsv(filename: string, sheets: ExcelSheet[]) {
  const sections: string[] = [];

  for (const sheet of sheets) {
    if (sheet.rows.length === 0) continue;
    sections.push(`# ${sheet.name}`);
    sections.push(Papa.unparse(sheet.rows));
  }

  const csv = sections.join("\n\n");
  const uri = `${FileSystem.cacheDirectory}${filename}.csv`;
  await FileSystem.writeAsStringAsync(uri, csv, { encoding: "utf8" as FileSystem.EncodingType });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing isn't available on this device.");
  }
  await Sharing.shareAsync(uri, {
    mimeType: "text/csv",
    dialogTitle: filename,
    UTI: "public.comma-separated-values-text",
  });
}
