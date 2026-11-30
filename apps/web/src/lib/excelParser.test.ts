import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { parseExcelToCsv, parseExcelWorkbook } from './excelParser';

describe('parseExcelToCsv', () => {
  it('converts an Excel workbook into clean CSV text', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Trades');
    ws.addRow(['Date', 'Symbol', 'Type', 'Quantity', 'Price']);
    ws.addRow(['2026-03-05', 'RELIANCE', 'BUY', 10, 2900]);
    ws.addRow(['2026-03-06', 'TCS', 'SELL', 5, 3800]);

    const buffer = await wb.xlsx.writeBuffer();
    const csv = await parseExcelToCsv(buffer as ArrayBuffer);

    expect(csv).toContain('Date,Symbol,Type,Quantity,Price');
    expect(csv).toContain('2026-03-05,RELIANCE,BUY,10,2900');
    expect(csv).toContain('2026-03-06,TCS,SELL,5,3800');
  });

  it('skips leading metadata rows and starts from real header row', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Statement');
    ws.addRow(['HDFC BANK STATEMENT']);
    ws.addRow(['Account Number: 123456789']);
    ws.addRow(['Txn Date', 'Description', 'Debit', 'Credit', 'Balance']);
    ws.addRow(['2026-01-01', 'Salary Credited', '', 150000, 250000]);

    const buffer = await wb.xlsx.writeBuffer();
    const csv = await parseExcelToCsv(buffer as ArrayBuffer);

    const lines = csv.split('\n');
    expect(lines[0]).toBe('Txn Date,Description,Debit,Credit,Balance');
    expect(lines[1]).toContain('Salary Credited');
  });

  it('handles quotes, commas and date objects properly', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Data');
    ws.addRow(['Date', 'Narration', 'Amount']);
    ws.addRow([new Date('2026-04-10T00:00:00.000Z'), 'Payment to ABC, Ltd', 4500]);

    const buffer = await wb.xlsx.writeBuffer();
    const csv = await parseExcelToCsv(buffer as ArrayBuffer);

    expect(csv).toContain('"Payment to ABC, Ltd"');
    expect(csv).toContain('2026-04-10');
  });

  it('parses multiple sheets into a record of 2D string arrays', async () => {
    const wb = new ExcelJS.Workbook();
    const ws1 = wb.addWorksheet('Tradewise Exits');
    ws1.addRow(['Symbol', 'Qty']);
    ws1.addRow(['INFY', 10]);

    const ws2 = wb.addWorksheet('Other Debits and Credits');
    ws2.addRow(['Particulars', 'Debit']);
    ws2.addRow(['DP Charges', 15.93]);

    const buffer = await wb.xlsx.writeBuffer();
    const sheets = await parseExcelWorkbook(buffer as ArrayBuffer);

    expect(sheets['Tradewise Exits']).toBeDefined();
    expect(sheets['Tradewise Exits']![0]).toEqual(['Symbol', 'Qty']);
    expect(sheets['Tradewise Exits']![1]).toEqual(['INFY', '10']);

    expect(sheets['Other Debits and Credits']).toBeDefined();
    expect(sheets['Other Debits and Credits']![1]).toEqual(['DP Charges', '15.93']);
  });
});
