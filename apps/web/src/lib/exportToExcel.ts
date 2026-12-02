import ExcelJS from 'exceljs';

export interface ExcelSheet {
  name: string;
  rows: Record<string, string | number>[];
}

function sanitizeCell(val: string | number): string | number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.round(val * 100) / 100;
  }
  if (typeof val === 'string' && /^[=+\-@\t\r]/.test(val)) {
    return `'${val}`;
  }
  return val;
}

/** Writes one or more styled tabular sheets to a .xlsx file and triggers a browser download. */
export async function exportToExcel(filename: string, sheets: ExcelSheet[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'KashMap';
  workbook.created = new Date();

  for (const sheet of sheets) {
    const safeName = sheet.name.replace(/[\\/?*[\]:]/g, '-').slice(0, 31) || 'Sheet';
    const worksheet = workbook.addWorksheet(safeName, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    const firstRow = sheet.rows[0];
    if (!firstRow) continue;

    const keys = Object.keys(firstRow);
    const sanitizedRows = sheet.rows.map((row) => {
      const clean: Record<string, string | number> = {};
      for (const k of keys) {
        clean[k] = sanitizeCell(row[k] ?? '');
      }
      return clean;
    });

    // Compute auto-fitted column widths
    worksheet.columns = keys.map((key) => {
      const maxCellLen = sanitizedRows.reduce((max, r) => {
        const len = String(r[key] ?? '').length;
        return len > max ? len : max;
      }, key.length);
      return {
        header: key,
        key,
        width: Math.min(Math.max(maxCellLen + 4, 12), 48),
      };
    });

    worksheet.addRows(sanitizedRows);

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F172A' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    });

    // Style data rows (zebra striping, numeric alignment & clean decimal formatting)
    for (let r = 2; r <= sanitizedRows.length + 1; r++) {
      const row = worksheet.getRow(r);
      row.height = 20;
      const isEven = r % 2 === 0;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { size: 10, color: { argb: 'FF1E293B' } };
        if (isEven) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' },
          };
        }
        cell.border = {
          bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
        };
        if (typeof cell.value === 'number') {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = Number.isInteger(cell.value) ? '#,##0' : '#,##0.00';
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        }
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
