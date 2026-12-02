import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ExcelSheet } from './exportToExcel';

const PAGE_MARGIN = 40;
const PAGE_BREAK_Y = 720;

export interface ChartAttachment {
  sectionTitle: string;
  dataUrl: string;
  width: number;
  height: number;
}

export function formatPdfCell(val: unknown): { text: string; isNumeric: boolean } {
  if (val === null || val === undefined || val === '') {
    return { text: '', isNumeric: false };
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    const rounded = Math.round(val * 100) / 100;
    const isInt = Number.isInteger(rounded);
    return {
      text: rounded.toLocaleString('en-IN', {
        minimumFractionDigits: isInt ? 0 : 2,
        maximumFractionDigits: 2,
      }),
      isNumeric: true,
    };
  }
  return { text: String(val), isNumeric: false };
}

export function drawPdfHeaderBanner(doc: jsPDF, title: string, description: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const y = 36;

  doc.setFillColor(15, 23, 42); // deep slate/navy
  doc.roundedRect(PAGE_MARGIN, y, contentWidth, 58, 6, 6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(16, 185, 129); // emerald accent
  doc.text('KASHMAP FINANCIAL INTELLIGENCE', PAGE_MARGIN + 16, y + 18);

  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text(title, PAGE_MARGIN + 16, y + 36);

  if (description) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(description, PAGE_MARGIN + 16, y + 49);
  }

  return y + 76;
}

export function drawPdfPageFooters(doc: jsPDF): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(PAGE_MARGIN, pageHeight - 28, pageWidth - PAGE_MARGIN, pageHeight - 28);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('KashMap • Confidential Executive Financial Report', PAGE_MARGIN, pageHeight - 16);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - PAGE_MARGIN, pageHeight - 16, { align: 'right' });
  }
}

/**
 * Builds a PDF directly from tabular data — the same data that drives Excel export —
 * with an executive cover banner, high-resolution aspect-preserving charts (where available),
 * modern table styling, clean Indian number formatting, and running page footers.
 */
export function exportReportToPdf(
  title: string,
  description: string,
  sheets: ExcelSheet[],
  filename: string,
  charts?: ChartAttachment[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  let y = drawPdfHeaderBanner(doc, title, description);

  // Map charts by section title for quick lookup
  const chartsBySection = new Map<string, ChartAttachment>();
  if (charts) {
    for (const c of charts) {
      chartsBySection.set(c.sectionTitle.toLowerCase(), c);
    }
  }

  for (const sheet of sheets) {
    if (sheet.rows.length === 0) continue;

    const baseTitle = sheet.name.split(' — ')[0]?.trim().toLowerCase() ?? '';
    const exactChart = chartsBySection.get(sheet.name.toLowerCase());
    const chart = exactChart || chartsBySection.get(baseTitle);

    let renderW = 0;
    let renderH = 0;
    if (chart && chart.width > 0 && chart.height > 0) {
      const maxH = 200;
      const aspect = chart.width / chart.height;
      renderW = contentWidth;
      renderH = renderW / aspect;
      if (renderH > maxH) {
        renderH = maxH;
        renderW = renderH * aspect;
      }
    }

    const estimatedHeight = 30 + (renderH > 0 ? renderH + 15 : 0) + Math.min(sheet.rows.length * 15, 100);

    if (y + estimatedHeight > PAGE_BREAK_Y) {
      doc.addPage();
      y = 45;
    }

    // Section Pill & Title
    doc.setFillColor(16, 185, 129);
    doc.roundedRect(PAGE_MARGIN, y + 2, 4, 12, 2, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(sheet.name, PAGE_MARGIN + 10, y + 12);
    y += 18;

    // Render chart preserving exact aspect ratio, centered horizontally
    if (chart && renderW > 0 && renderH > 0) {
      try {
        const renderX = PAGE_MARGIN + (contentWidth - renderW) / 2;
        doc.addImage(chart.dataUrl, 'PNG', renderX, y, renderW, renderH);
        y += renderH + 12;
        if (exactChart) {
          chartsBySection.delete(sheet.name.toLowerCase());
        } else {
          chartsBySection.delete(baseTitle);
        }
      } catch {
        // Fallback gracefully without the chart image
      }
    }

    const columns = Object.keys(sheet.rows[0]!);
    const numericCols = new Set<number>();
    const body = sheet.rows.map((row) =>
      columns.map((c, idx) => {
        const formatted = formatPdfCell(row[c]);
        if (formatted.isNumeric) numericCols.add(idx);
        return formatted.text;
      })
    );

    const columnStyles: Record<number, { halign: 'right' }> = {};
    for (const idx of numericCols) {
      columnStyles[idx] = { halign: 'right' };
    }

    autoTable(doc, {
      startY: y,
      head: [columns],
      body,
      columnStyles,
      styles: {
        fontSize: 8,
        cellPadding: 4.5,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
    });

    const table = doc as unknown as { lastAutoTable?: { finalY: number } };
    y = (table.lastAutoTable?.finalY ?? y) + 22;
  }

  drawPdfPageFooters(doc);

  doc.save(`${filename}.pdf`);
}
