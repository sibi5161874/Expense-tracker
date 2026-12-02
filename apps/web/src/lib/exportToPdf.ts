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

/**
 * Builds a PDF directly from tabular data — the same data that drives Excel export —
 * with an executive cover banner, high-resolution vector charts (where available),
 * modern table styling, and running page footers.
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
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  let y = 36;

  // Header Banner on Page 1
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

  y += 76;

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
    const chart = chartsBySection.get(sheet.name.toLowerCase()) || chartsBySection.get(baseTitle);

    const chartHeight = chart && chart.width > 0 ? Math.min((chart.height / chart.width) * contentWidth, 220) : 0;
    const estimatedHeight = 30 + (chart ? chartHeight + 15 : 0) + Math.min(sheet.rows.length * 15, 100);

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

    // If chart exists and haven't already rendered it for this base title on this export
    if (chart && chartHeight > 0) {
      try {
        doc.addImage(chart.dataUrl, 'PNG', PAGE_MARGIN, y, contentWidth, chartHeight);
        y += chartHeight + 10;
        // Delete from map so subsequent sheets under same title don't repeat the exact same chart
        chartsBySection.delete(sheet.name.toLowerCase());
        chartsBySection.delete(baseTitle);
      } catch {
        // Fallback gracefully without the chart image
      }
    }

    const columns = Object.keys(sheet.rows[0]!);

    autoTable(doc, {
      startY: y,
      head: [columns],
      body: sheet.rows.map((row) => columns.map((c) => String(row[c] ?? ''))),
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

  // Draw Page Footers on all pages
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

  doc.save(`${filename}.pdf`);
}
