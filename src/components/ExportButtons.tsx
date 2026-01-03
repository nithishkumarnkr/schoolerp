// Reusable Export Buttons Component
import React from 'react';
import { FileSpreadsheet, FileText, Download } from 'lucide-react';
import { exportToExcel, exportToPDF } from '@/utils/exportUtils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

interface ExportButtonsProps {
  data: any[];
  filename: string;
  title: string;
  columns?: { header: string; dataKey: string }[];
  disabled?: boolean;
}

const ExportButtons: React.FC<ExportButtonsProps> = ({
  data,
  filename,
  title,
  columns,
  disabled = false,
}) => {
  const handleExcelExport = () => {
    if (columns) {
      const mappedData = data.map((row) => {
        const newRow: any = {};
        columns.forEach((col) => {
          newRow[col.header] = row[col.dataKey] ?? '-';
        });
        return newRow;
      });
      exportToExcel(mappedData, filename);
    } else {
      exportToExcel(data, filename);
    }
  };

  const handlePDFExport = () => {
    exportToPDF(data, filename, title, columns);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled || data.length === 0}>
          <Download className="w-4 h-4 mr-2" />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-background border border-border shadow-lg z-50">
        <DropdownMenuItem onClick={handleExcelExport} className="cursor-pointer">
          <FileSpreadsheet className="w-4 h-4 mr-2 text-green-600" />
          Export to Excel
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handlePDFExport} className="cursor-pointer">
          <FileText className="w-4 h-4 mr-2 text-red-600" />
          Export to PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ExportButtons;
