// Export utilities for Excel (XLSX) and PDF
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatCurrency } from './helpers';

// Excel Export
export const exportToExcel = (
  data: any[],
  filename: string,
  sheetName: string = 'Sheet1'
): void => {
  if (!data || data.length === 0) {
    console.warn('No data to export');
    return;
  }

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  // Auto-width columns
  const maxWidth = 50;
  const colWidths = Object.keys(data[0]).map((key) => {
    const maxLen = Math.max(
      key.length,
      ...data.map((row) => String(row[key] || '').length)
    );
    return { wch: Math.min(maxLen + 2, maxWidth) };
  });
  worksheet['!cols'] = colWidths;

  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

// PDF Export
export const exportToPDF = (
  data: any[],
  filename: string,
  title: string,
  columns?: { header: string; dataKey: string }[]
): void => {
  if (!data || data.length === 0) {
    console.warn('No data to export');
    return;
  }

  const doc = new jsPDF();

  // Add title
  doc.setFontSize(18);
  doc.text(title, 14, 22);
  doc.setFontSize(10);
  doc.text(`Generated on: ${formatDate(new Date().toISOString())}`, 14, 30);

  // Prepare columns and rows
  const cols = columns || Object.keys(data[0]).map((key) => ({
    header: key.replace(/([A-Z])/g, ' $1').trim(),
    dataKey: key,
  }));

  const rows = data.map((row) => {
    const rowData: any = {};
    cols.forEach((col) => {
      let value = row[col.dataKey];
      // Format special values
      if (typeof value === 'number' && col.dataKey.toLowerCase().includes('amount')) {
        value = formatCurrency(value);
      } else if (value instanceof Date) {
        value = formatDate(value.toISOString());
      }
      rowData[col.dataKey] = value ?? '-';
    });
    return rowData;
  });

  autoTable(doc, {
    startY: 38,
    head: [cols.map((c) => c.header)],
    body: rows.map((row) => cols.map((c) => row[c.dataKey])),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [59, 130, 246], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { top: 38 },
  });

  doc.save(`${filename}.pdf`);
};

// Helper to format data for export (removes internal fields)
export const prepareExportData = (
  data: any[],
  fieldMap: { [key: string]: string },
  excludeFields: string[] = ['id', 'createdAt', 'updatedAt', 'isDeleted']
): any[] => {
  return data.map((item) => {
    const row: any = {};
    Object.entries(fieldMap).forEach(([exportKey, dataKey]) => {
      if (!excludeFields.includes(dataKey)) {
        row[exportKey] = item[dataKey];
      }
    });
    return row;
  });
};
