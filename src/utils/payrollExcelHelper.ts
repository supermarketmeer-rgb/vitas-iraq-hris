import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import { isKurdistanLocation } from './iraqPayrollTaxEngine';

/**
 * Save an Excel workbook using the native File System Access API (showSaveFilePicker)
 * to let the user choose the folder and file name via a Windows save dialog,
 * with an automatic fallback to standard browser download.
 * Accepts ExcelJS.Workbook, XLSX.WorkBook, Blob, or Uint8Array.
 */
export async function saveExcelWithSaveDialog(
  workbookOrBuffer: any,
  suggestedFilename: string
): Promise<{ success: boolean; canceled?: boolean; filename?: string; error?: string }> {
  try {
    let blob: Blob;

    if (workbookOrBuffer && typeof workbookOrBuffer.xlsx?.writeBuffer === 'function') {
      // ExcelJS Workbook
      const buffer = await workbookOrBuffer.xlsx.writeBuffer();
      blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    } else if (workbookOrBuffer instanceof Blob) {
      blob = workbookOrBuffer;
    } else if (workbookOrBuffer instanceof Uint8Array || workbookOrBuffer instanceof ArrayBuffer) {
      blob = new Blob([workbookOrBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    } else {
      // SheetJS (XLSX) Workbook
      const wbout = XLSX.write(workbookOrBuffer, { bookType: 'xlsx', type: 'array' });
      blob = new Blob([wbout], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    }

    // Check if File System Access API is supported (Supported in Chromium / Electron / Edge / Chrome)
    if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: suggestedFilename,
          types: [
            {
              description: 'ملف إكسل Excel Spreadsheet (*.xlsx)',
              accept: {
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
              },
            },
          ],
        });

        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return { success: true, filename: handle.name || suggestedFilename };
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          // User clicked Cancel in the save dialog
          return { success: false, canceled: true };
        }
        console.warn('showSaveFilePicker failed or was blocked, falling back to standard download:', err);
      }
    }

    // Fallback: Standard browser download via object URL
    if (typeof document !== 'undefined') {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = suggestedFilename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { success: true, filename: suggestedFilename };
    }

    return { success: true, filename: suggestedFilename };
  } catch (error: any) {
    console.error('Error exporting excel file:', error);
    return { success: false, error: error?.message || 'Failed to export excel' };
  }
}

/**
 * Generate and export full Payroll Excel Spreadsheet matching the UI design 100%
 * (Blue header #0284c7, white bold text, Segoe UI font, alternating rows, formatted currency & deductions, totals row, frozen panes).
 */
function isDateInPayrollMonth(dateStr: any, year: number, month: number): boolean {
  if (!dateStr) return false;
  const raw = String(dateStr).trim().slice(0, 10);
  const parts = raw.includes('-') ? raw.split('-') : raw.includes('/') ? raw.split('/') : [];
  if (parts.length !== 3) return false;
  let y = 0;
  let m = 0;
  if (parts[0].length === 4) {
    y = parseInt(parts[0], 10);
    m = parseInt(parts[1], 10);
  } else if (parts[2].length === 4) {
    y = parseInt(parts[2], 10);
    m = parseInt(parts[1], 10);
  }
  return y === year && m === month;
}

export async function generatePayrollTemplateExcel(
  payrollRows: any[],
  year: number,
  month: number,
  cellComments?: Record<string, { note?: string; author?: string; updatedAt?: string }>
): Promise<{ success: boolean; canceled?: boolean; filename?: string; error?: string }> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Vitas Iraq HRIS';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet(`Payroll ${year}-${String(month).padStart(2, '0')}`, {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 1, activeCell: 'C2' }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  // 1. Column Definitions exactly matching the table on screen (37 columns)
  const columns = [
    { header: 'No.', key: 'no', width: 6, align: 'center' },
    { header: 'Badge No.', key: 'badge_no', width: 14, align: 'center' },
    { header: '10%? (Y/N)', key: 'allowance_deduction_10', width: 12, align: 'center' },
    { header: 'Branch', key: 'branch', width: 16, align: 'left' },
    { header: 'Employee Name_En', key: 'name_en', width: 28, align: 'left' },
    { header: 'Position', key: 'position', width: 32, align: 'left' },
    { header: 'Department', key: 'department', width: 24, align: 'left' },
    { header: 'Start Date', key: 'start_date', width: 14, align: 'center' },
    { header: 'Basic Salary', key: 'basic_salary', width: 16, align: 'right', isMoney: true },
    { header: 'Basic Salary for This Month', key: 'current_month_basic', width: 22, align: 'right', isMoney: true },
    { header: 'Phone Allowance', key: 'phone_allowance', width: 16, align: 'right', isMoney: true },
    { header: 'Fixed Incentives', key: 'fixed_incentives', width: 16, align: 'right', isMoney: true },
    { header: 'Incentives', key: 'incentives', width: 15, align: 'right', isMoney: true },
    { header: 'Fixed Transp.', key: 'fixed_transportation', width: 16, align: 'right', isMoney: true },
    { header: 'Transp.', key: 'transportation', width: 15, align: 'right', isMoney: true },
    { header: 'Fixed Bonus', key: 'fixed_bonus', width: 16, align: 'right', isMoney: true },
    { header: 'Other Benefits or Bonus (EOM, Target,…)', key: 'bonus', width: 28, align: 'right', isMoney: true },
    { header: 'Family Allowance', key: 'family_allowance', width: 16, align: 'right', isMoney: true },
    { header: 'Certificate Allowance', key: 'cert_allowance', width: 18, align: 'right', isMoney: true },
    { header: 'Total Allowances', key: 'allowances_total', width: 18, align: 'right', isMoney: true, isHighlight: true },
    { header: 'Other Addition non taxable', key: 'other_addition_non_taxable', width: 22, align: 'right', isMoney: true },
    { header: 'Gross Salary', key: 'gross_salary', width: 18, align: 'right', isMoney: true, isHighlight: true },
    { header: 'Social Security', key: 'social_security', width: 16, align: 'right', isDeduction: true },
    { header: 'Income Tax', key: 'income_tax', width: 15, align: 'right', isDeduction: true },
    { header: 'Insurance Deduction', key: 'insurance', width: 18, align: 'right', isDeduction: true },
    { header: 'Loan Payment', key: 'loan_payment', width: 15, align: 'right', isDeduction: true },
    { header: 'Absence (Days)', key: 'absence_days', width: 15, align: 'center', isAbsence: true },
    { header: 'Other Deductions', key: 'other_deductions', width: 16, align: 'right', isDeduction: true },
    { header: 'Total Deduction', key: 'total_deductions', width: 18, align: 'right', isDeduction: true, isHighlight: true },
    { header: 'Net Salary', key: 'net_salary', width: 20, align: 'right', isMoney: true, isNet: true },
    { header: 'Employee Name _ar', key: 'name_ar', width: 28, align: 'right' },
    { header: 'No. of Children', key: 'children_count', width: 15, align: 'center' },
    { header: 'DOB Child 1', key: 'child_dob_1', width: 14, align: 'center' },
    { header: 'DOB Child 2', key: 'child_dob_2', width: 14, align: 'center' },
    { header: 'DOB Child 3', key: 'child_dob_3', width: 14, align: 'center' },
    { header: 'DOB Child 4', key: 'child_dob_4', width: 14, align: 'center' },
    { header: 'DOB Child 5', key: 'child_dob_5', width: 14, align: 'center' },
    { header: 'DOB Child 6', key: 'child_dob_6', width: 14, align: 'center' },
    { header: 'Marital Status', key: 'marital_status', width: 15, align: 'center' },
    { header: 'Children Allowance', key: 'children_allowance', width: 18, align: 'right', isMoney: true },
    { header: 'Spouse Allowance', key: 'spouse_allowance', width: 18, align: 'right', isMoney: true },
  ];

  worksheet.columns = columns.map(c => ({
    header: c.header,
    key: c.key,
    width: c.width
  }));

  // 2. Format Header Row exactly matching the web UI header (#0284c7)
  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0284C7' } // Sky-600 ocean blue
    };
    cell.font = {
      name: 'Segoe UI',
      size: 10,
      bold: true,
      color: { argb: 'FFFFFFFF' } // Pure White text
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: false
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0369A1' } },
      bottom: { style: 'medium', color: { argb: 'FF0369A1' } },
      left: { style: 'thin', color: { argb: 'FF38BDF8' } },
      right: { style: 'thin', color: { argb: 'FF38BDF8' } }
    };
  });

  // 3. Ensure Rows are Sorted Ascending: Office/Branch -> Employee Name -> Position (matching UI table 1:1)
  const sortedPayrollRows = [...payrollRows].sort((a, b) => {
    const branchA = (a.branch || a.location_en || a.location_ar || '').trim();
    const branchB = (b.branch || b.location_en || b.location_ar || '').trim();
    const branchComp = branchA.localeCompare(branchB, undefined, { numeric: true, sensitivity: 'base' });
    if (branchComp !== 0) return branchComp;

    const nameA = (a.employee_name_en || a.employee_name_ar || a.name || '').trim();
    const nameB = (b.employee_name_en || b.employee_name_ar || b.name || '').trim();
    const nameComp = nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
    if (nameComp !== 0) return nameComp;

    const posA = (a.position_en || a.position || a.position_ar || '').trim();
    const posB = (b.position_en || b.position || b.position_ar || '').trim();
    return posA.localeCompare(posB, undefined, { numeric: true, sensitivity: 'base' });
  });

  // Enable Excel AutoFilter dropdowns across all header columns (Row 1 to last data row, excluding Totals footer row)
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, sortedPayrollRows.length + 1), column: columns.length }
  };

  // Resolve cell comments map (passed from UI or fallback to localStorage)
  let commentsMap: Record<string, { note?: string; author?: string }> = cellComments || {};
  if (!cellComments && typeof localStorage !== 'undefined') {
    try {
      const rawComments = localStorage.getItem('vitas_payroll_cell_comments');
      if (rawComments) commentsMap = JSON.parse(rawComments);
    } catch { /* ignore */ }
  }

  // Populate Data Rows with formatting matching web table
  sortedPayrollRows.forEach((row, index) => {
    const isEven = index % 2 === 1;
    const isNewHireInMonth = isDateInPayrollMonth(row.original_start_date || row.joinDate, year, month);
    const isResignedInMonth = Boolean(
      (row.has_exit_date || row.exit_date_val || row.exit_date) &&
      isDateInPayrollMonth(row.exit_date_val || row.exit_date, year, month)
    );
    const rowHighlight: { fillArgb: string; fontArgb: string; borderArgb: string } | null =
      isNewHireInMonth && isResignedInMonth
        ? { fillArgb: 'FF6D28D9', fontArgb: 'FFFFFFFF', borderArgb: 'FF5B21B6' } // Purple: Hired & Resigned same month
        : isNewHireInMonth
          ? { fillArgb: 'FF0D9488', fontArgb: 'FFFFFFFF', borderArgb: 'FF0F766E' } // Teal: New Hire in month
          : isResignedInMonth
            ? { fillArgb: 'FFDC2626', fontArgb: 'FFFFFFFF', borderArgb: 'FFB91C1C' } // Red: Resigned in month
            : null;
    const rowValues = {
      no: index + 1,
      badge_no: String(row.badge_no || row.badgeNo || row.employee_id || ''),
      allowance_deduction_10: String(row.allowance_deduction_10 || row.allowanceDeduction10 || 'Y').trim().toUpperCase(),
      branch: row.branch || row.location_en || row.location_ar || '',
      name_en: row.employee_name_en || row.fullNameEn || row.name || '',
      position: row.position_en || row.position || row.jobTitleEn || '',
      department: row.department || '',
      start_date: row.original_start_date ? String(row.original_start_date).substring(0, 10) : '',
      basic_salary: Number(row.basic_salary || 0),
      current_month_basic: Number(row.current_month_basic || 0),
      phone_allowance: Number(row.phone_allowance || 0),
      fixed_incentives: Number(row.fixed_incentives || 0),
      incentives: Number(row.incentives || 0),
      fixed_transportation: Number(row.fixed_transportation || 0),
      transportation: Number(row.transportation || 0),
      fixed_bonus: Number(row.fixed_bonus || 0),
      bonus: Number(row.bonus || 0),
      family_allowance: Number(row.family_allowance || 0),
      cert_allowance: Number(row.cert_allowance || 0),
      allowances_total: Number(row.allowances_total || 0),
      other_addition_non_taxable: Number(row.other_addition_non_taxable || 0),
      gross_salary: Number(row.gross_salary || 0),
      social_security: Number(row.social_security || 0),
      income_tax: Number(row.income_tax || 0),
      insurance: Number(row.insurance || 0),
      loan_payment: Number(row.loan_payment || 0),
      absence_days: Number(row.absence_days || 0),
      other_deductions: Number(row.other_deductions || 0),
      total_deductions: Number(row.total_deductions || 0),
      net_salary: Number(row.net_salary || 0),
      name_ar: row.employee_name_ar || row.fullName || '',
      children_count: Number(row.children_count || 0),
      child_dob_1: row.child_dob_1 || '-',
      child_dob_2: row.child_dob_2 || '-',
      child_dob_3: row.child_dob_3 || '-',
      child_dob_4: row.child_dob_4 || '-',
      child_dob_5: row.child_dob_5 || '-',
      child_dob_6: row.child_dob_6 || '-',
      marital_status: row.marital_status || 'single',
      children_allowance: Number(row.children_allowance || 0),
      spouse_allowance: Number(row.spouse_allowance || 0)
    };

    const addedRow = worksheet.addRow(rowValues);
    addedRow.height = 22;

    addedRow.eachCell((cell, colNumber) => {
      const colDef = columns[colNumber - 1];
      if (!colDef) return;

      // Base font
      cell.font = {
        name: 'Segoe UI',
        size: 10,
        color: { argb: 'FF0F172A' }
      };

      // Alignment
      cell.alignment = {
        vertical: 'middle',
        horizontal: (colDef.align as any) || 'left'
      };

      // Thin borders around every cell
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };

      // Alternating background
      if (isEven) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' } // Slate 50
        };
      }

      // Column-specific formatting
      if (colDef.key === 'badge_no') {
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      }

      if (colDef.isMoney) {
        cell.numFmt = '#,##0';
        if (colDef.isHighlight) {
          // Gross Salary
          cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        } else if (colDef.isNet) {
          // Net Salary
          cell.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
          cell.numFmt = '#,##0" IQD"';
        }
      } else if (colDef.isDeduction) {
        const val = Number(cell.value || 0);
        cell.numFmt = val > 0 ? '(#,##0)' : '0';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: colDef.isHighlight || false,
          color: { argb: val > 0 ? 'FF991B1B' : 'FF64748B' } // Rose 800 if deduction > 0
        };
      } else if (colDef.isAbsence) {
        const val = Number(cell.value || 0);
        cell.numFmt = val > 0 ? '0.0' : '0';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: val > 0,
          color: { argb: val > 0 ? 'FFB45309' : 'FF64748B' } // Amber 700 if days > 0
        };
      }

      // Check if child DOB is over 18 (highlight red)
      if (colDef.key === 'child_dob_1' && row.child_over18_1) {
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFDC2626' } };
      }
      if (colDef.key === 'child_dob_2' && row.child_over18_2) {
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFDC2626' } };
      }
      if (colDef.key === 'child_dob_3' && row.child_over18_3) {
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFDC2626' } };
      }
      if (colDef.key === 'child_dob_4' && row.child_over18_4) {
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFDC2626' } };
      }
      if (colDef.key === 'child_dob_5' && row.child_over18_5) {
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFDC2626' } };
      }
      if (colDef.key === 'child_dob_6' && row.child_over18_6) {
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFDC2626' } };
      }

      // Apply Row Status Highlighting (New Hire = Teal, Resigned = Red, Both Same Month = Purple) with White Font
      if (rowHighlight) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: rowHighlight.fillArgb }
        };
        cell.font = {
          name: 'Segoe UI',
          size: colDef.isNet ? 10.5 : 10,
          bold: Boolean(colDef.key === 'badge_no' || colDef.isHighlight || colDef.isNet || (colDef.isAbsence && Number(cell.value || 0) > 0)),
          color: { argb: rowHighlight.fontArgb }
        };
        cell.border = {
          top: { style: 'thin', color: { argb: rowHighlight.borderArgb } },
          bottom: { style: 'thin', color: { argb: rowHighlight.borderArgb } },
          left: { style: 'thin', color: { argb: rowHighlight.borderArgb } },
          right: { style: 'thin', color: { argb: rowHighlight.borderArgb } }
        };
      }

      // Attach Excel Cell Comment (renders red triangle indicator in Excel)
      const comment =
        commentsMap[`${row.id}_${colDef.key}`] ||
        (row.employee_id ? commentsMap[`${row.employee_id}_${colDef.key}`] : undefined) ||
        (row.badge_no ? commentsMap[`${row.badge_no}_${colDef.key}`] : undefined);
      const bonusExtraNotes = colDef.key === 'bonus'
        ? [row.bonusNote || row.bonus_note, row.overtime_bonus_note].filter(Boolean)
        : [];
      const absenceExtraNote = colDef.key === 'absence_days' ? (row.absence_note || row.absenceNote) : undefined;
      const noteText = [comment?.note, ...bonusExtraNotes, absenceExtraNote].filter(Boolean).join(' | ');
      if (noteText && String(noteText).trim() !== '') {
        cell.note = {
          texts: [
            ...(comment?.author
              ? [{ font: { bold: true, size: 9, name: 'Segoe UI' }, text: `${comment.author}:\n` }]
              : []),
            { font: { size: 9, name: 'Segoe UI' }, text: String(noteText) }
          ],
          margins: { insetmode: 'auto' }
        };
      }
    });
  });

  // 4. Add Summary Totals Row at the bottom (dynamically mapped to column letters)
  const getExcelColLetter = (zeroBasedIdx: number): string => {
    let n = zeroBasedIdx + 1;
    let s = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  };
  const totalRowIndex = payrollRows.length + 2;
  const totalValues: Record<string, any> = {};
  const summableKeys = new Set([
    'basic_salary', 'current_month_basic', 'phone_allowance',
    'fixed_incentives', 'incentives', 'fixed_transportation', 'transportation', 'fixed_bonus', 'bonus',
    'family_allowance', 'cert_allowance', 'allowances_total', 'other_addition_non_taxable', 'gross_salary',
    'social_security', 'income_tax', 'insurance', 'loan_payment', 'absence_days', 'other_deductions',
    'total_deductions', 'net_salary', 'children_count', 'children_allowance', 'spouse_allowance'
  ]);
  columns.forEach((col, colIdx) => {
    if (col.key === 'name_en') {
      totalValues[col.key] = 'Totals / المجموع';
    } else if (summableKeys.has(col.key)) {
      const colLetter = getExcelColLetter(colIdx);
      totalValues[col.key] = { formula: `SUM(${colLetter}2:${colLetter}${totalRowIndex - 1})` };
    } else {
      totalValues[col.key] = '';
    }
  });

  const totalRow = worksheet.addRow(totalValues);
  totalRow.height = 26;

  totalRow.eachCell((cell, colNumber) => {
    const colDef = columns[colNumber - 1];
    cell.font = {
      name: 'Segoe UI',
      size: 10.5,
      bold: true,
      color: { argb: 'FF0F172A' }
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' } // Slate 200
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF94A3B8' } },
      bottom: { style: 'double', color: { argb: 'FF0F172A' } }, // Double accounting underline
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: (colDef?.align as any) || 'right'
    };

    if (colDef?.isMoney) {
      cell.numFmt = colDef.isNet ? '#,##0" IQD"' : '#,##0';
    } else if (colDef?.isDeduction) {
      cell.numFmt = '(#,##0)';
      cell.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: 'FF991B1B' } };
    } else if (colDef?.isAbsence) {
      cell.numFmt = '0.0" يوم"';
      cell.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: 'FFB45309' } };
    }
  });

  const suggestedFilename = `Payroll_Vitas_Iraq_${year}_${String(month).padStart(2, '0')}.xlsx`;
  return await saveExcelWithSaveDialog(workbook, suggestedFilename);
}

/**
 * Parse an uploaded Payroll Excel file containing incentives, transportation, bonus, etc.
 */
export async function parsePayrollExcel(
  file: File,
  existingEmployees: any[]
): Promise<{
  success: boolean;
  totalRows: number;
  matchedCount: number;
  unmatchedRows: any[];
  parsedAdjustments: Record<string, any>;
  summary: {
    totalIncentives: number;
    totalTransportation: number;
    totalBonus: number;
    totalOvertime: number;
    totalEarnedLeave: number;
    totalAbsenceDays: number;
    totalLoanPayments: number;
    totalOtherDeductions: number;
  };
  error?: string;
}> {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        
        // === Priority 1: If the workbook contains "Final Sammary" / "Final Summary" sheet, extract from it directly ===
        // This is the authoritative consolidated sheet for Incentive-SEP2026-Updated.xlsx
        const masterSummarySheetName = workbook.SheetNames.find(
          (n) => /final\s*s[au]mmary/i.test(n) || /خلاصة/i.test(n)
        );

        if (masterSummarySheetName && workbook.Sheets[masterSummarySheetName]) {
          const masterWs = workbook.Sheets[masterSummarySheetName];
          const masterGrid = XLSX.utils.sheet_to_json(masterWs, { header: 1, defval: '' }) as any[][];

          // Find the LO detail table header row (Badge No, Office Name, Employee Name, Position, Incentive...)
          let masterHeaderIdx = -1;
          let mColSys = 0, mColOff = 1, mColNm = 2, mColPos = 3, mColInc = 4, mColTr = 5, mColBon = 6;
          for (let r = 0; r < masterGrid.length; r++) {
            const row = masterGrid[r];
            if (!Array.isArray(row)) continue;
            const rowStr = row.map((c: any) => String(c || '').trim().toLowerCase()).join(' | ');
            if (/badge|system[\s_-]*id|waid/i.test(rowStr) && /employee\s*name|اسم\s*الموظف/i.test(rowStr) && /incentive|حوافز/i.test(rowStr)) {
              masterHeaderIdx = r;
              row.forEach((cell: any, idx: number) => {
                const s = String(cell || '').trim().toLowerCase();
                if (/badge|system[\s_-]*id|waid/i.test(s)) mColSys = idx;
                if (/office|branch/i.test(s)) mColOff = idx;
                if (/employee\s*name|اسم\s*الموظف/i.test(s)) mColNm = idx;
                if (/position/i.test(s)) mColPos = idx;
                if (/incentive|حوافز/i.test(s)) mColInc = idx;
                if (/transport|نقل/i.test(s)) mColTr = idx;
                if (/bonus|مكاف|علاو/i.test(s)) mColBon = idx;
              });
              break;
            }
          }

          if (masterHeaderIdx >= 0) {
            const parsedAdjustments: Record<string, any> = {};
            const unmatchedRows: any[] = [];
            let matchedCount = 0;
            let totalIncentives = 0, totalTransportation = 0, totalBonus = 0;

            for (let r = masterHeaderIdx + 1; r < masterGrid.length; r++) {
              const row = masterGrid[r];
              if (!row) continue;
              const sysId = String(row[mColSys] || '').trim();
              const name = String(row[mColNm] || '').trim();

              // Skip section headers, totals, repeated headers
              if (!sysId || !name) continue;
              if (/badge|system[\s_-]*id|employee\s*name|إجمالي|total|مجموع|خامساً|رابعاً|ثالثاً|ثانياً|أولاً/i.test(sysId)) continue;
              if (/إجمالي|total|مجموع|employee\s*name/i.test(name)) continue;
              if (/#ref!/i.test(sysId) || /#ref!/i.test(name)) continue;

              const inc = parseFloat(String(row[mColInc] || '0').replace(/[$,\s]/g, '')) || 0;
              const trans = parseFloat(String(row[mColTr] || '0').replace(/[$,\s]/g, '')) || 0;
              const bonus = parseFloat(String(row[mColBon] || '0').replace(/[$,\s]/g, '')) || 0;

              // Match to employee by Badge No
              const matchedEmp = existingEmployees.find((emp) => {
                const empBadge = String(emp.badge_no || emp.badgeNo || '').trim();
                const empId = String(emp.employeeId || emp.employee_id || emp.id || '').trim();
                const cleanSysId = sysId.toLowerCase();
                if (empBadge && empBadge.toLowerCase() === cleanSysId) return true;
                if (empId && empId.toLowerCase() === cleanSysId) return true;
                const digits = sysId.replace(/\D/g, '');
                if (digits && empBadge.replace(/\D/g, '') === digits) return true;
                return false;
              });

              if (!matchedEmp) {
                unmatchedRows.push({ rowIndex: r + 1, rawBadge: sysId, rawName: name });
                continue;
              }

              const targetId = String(matchedEmp.id);
              const badgeKey = String(matchedEmp.badge_no || matchedEmp.badgeNo || sysId);

              // All matched employees get their incentives — Badge No is the identifier
              const adjData = {
                incentives: inc,
                transportation: trans,
                bonus: bonus,
                currency: 'IQD',
                badgeNo: badgeKey,
                sourceSheet: masterSummarySheetName,
              };
              parsedAdjustments[targetId] = adjData;
              parsedAdjustments[badgeKey] = adjData;
              if (sysId && sysId !== badgeKey) parsedAdjustments[sysId] = adjData;

              matchedCount++;
              totalIncentives += inc;
              totalTransportation += trans;
              totalBonus += bonus;
            }

            // Persist to localStorage
            const existing: Record<string, any> = (() => {
              try { return JSON.parse(localStorage.getItem('vitas_payroll_manual_adjustments') || '{}'); } catch { return {}; }
            })();
            const merged = { ...existing, ...parsedAdjustments };
            localStorage.setItem('vitas_payroll_manual_adjustments', JSON.stringify(merged));
            window.dispatchEvent(new CustomEvent('vitas_payroll_adjustments_updated', { detail: merged }));

            resolve({
              success: true,
              totalRows: matchedCount + unmatchedRows.length,
              matchedCount,
              unmatchedRows,
              parsedAdjustments,
              summary: {
                totalIncentives,
                totalTransportation,
                totalBonus,
                totalOvertime: 0,
                totalEarnedLeave: 0,
                totalAbsenceDays: 0,
                totalLoanPayments: 0,
                totalOtherDeductions: 0,
              },
            });
            return; // Done — extracted from Final Sammary
          }
        }

        // === Priority 2: Dynamic sheet selection for other workbook types ===
        // Dynamically select the sheet that contains payroll/incentives data
        let targetSheetName = workbook.SheetNames[0];
        for (const sName of workbook.SheetNames) {
          const wsTest = workbook.Sheets[sName];
          if (!wsTest) continue;
          const grid = XLSX.utils.sheet_to_json(wsTest, { header: 1, defval: '' }) as any[][];
          let matched = false;
          for (let r = 0; r <= 8 && r < grid.length; r++) {
            const rowStr = (grid[r] || []).map((c: any) => String(c || '').trim().toLowerCase()).join(' | ');
            if (
              (/system[\s_-]*id|waid|badge|loan[\s_-]*officer|اسم[\s_-]*الموظف|employee|الرقم[\s_-]*الوظيفي/i.test(rowStr)) &&
              (/incentive|حوافز|transport|نقل|salary|راتب|bonus|مكاف/i.test(rowStr))
            ) {
              targetSheetName = sName;
              matched = true;
              break;
            }
          }
          if (matched && (sName === 'LO' || sName.includes('Final') || sName.includes('Payroll'))) {
            break;
          }
        }

        const worksheet = workbook.Sheets[targetSheetName];
        if (!worksheet) {
          throw new Error('تعذر العثور على ورقة بيانات صالحة في الملف');
        }

        // Dynamically detect the header row index (scanning rows 0 to 12)
        const rawGrid = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][];
        let headerRowIdx = 0;
        for (let r = 0; r <= 12 && r < rawGrid.length; r++) {
          const row = rawGrid[r];
          if (!Array.isArray(row)) continue;
          const rowStr = row.map((c: any) => String(c || '').trim().toLowerCase()).join(' | ');
          if (
            (/system[\s_-]*id|waid|badge|loan[\s_-]*officer|اسم[\s_-]*الموظف|employee|الرقم[\s_-]*الوظيفي/i.test(rowStr)) &&
            (/incentive|حوافز|transport|نقل|salary|راتب|bonus|مكاف/i.test(rowStr))
          ) {
            headerRowIdx = r;
            break;
          }
        }

        const rawRows = XLSX.utils.sheet_to_json(worksheet, { range: headerRowIdx }) as any[];

        if (!rawRows || rawRows.length === 0) {
          resolve({
            success: false,
            totalRows: 0,
            matchedCount: 0,
            unmatchedRows: [],
            parsedAdjustments: {},
            summary: {
              totalIncentives: 0,
              totalTransportation: 0,
              totalBonus: 0,
              totalOvertime: 0,
              totalEarnedLeave: 0,
              totalAbsenceDays: 0,
              totalLoanPayments: 0,
              totalOtherDeductions: 0,
            },
            error: 'الملف فارغ أو لا يحتوي على صفوف بيانات صالحة',
          });
          return;
        }

        const parsedAdjustments: Record<string, any> = {};
        const unmatchedRows: any[] = [];
        let matchedCount = 0;

        let totalIncentives = 0;
        let totalTransportation = 0;
        let totalBonus = 0;
        let totalOvertime = 0;
        let totalEarnedLeave = 0;
        let totalAbsenceDays = 0;
        let totalLoanPayments = 0;
        let totalOtherDeductions = 0;

        rawRows.forEach((row, idx) => {
          // 1. Explicitly check for SystemID column (The required link with Incentives WAID)
          const rawSystemId =
            row['SystemID'] ??
            row['System ID'] ??
            row['system_id'] ??
            row['systemid'] ??
            row['Incentives WAID'] ??
            row['Incentives WAID(For Incentives)'] ??
            row['معرف الحوافز (WAID)'] ??
            row['معرف الحوافز / SystemID (WAID)'] ??
            row['معرف الحوافز'] ??
            row['كود الحوافز'] ??
            row['WAID'] ??
            row['waid'] ??
            '';

          // 2. Check for Badge No column (for standard payroll template)
          const rawBadge =
            row['الرقم الوظيفي / Badge No'] ??
            row['الرقم الوظيفي'] ??
            row['badge_no'] ??
            row['badgeNo'] ??
            row['employee_id'] ??
            row['employeeId'] ??
            row['Badge No'] ??
            row['Badge'] ??
            row['id'] ??
            row['ID'] ??
            row['الكود'] ??
            '';

          const rawName =
            row['Loan Officer (Active)'] ??
            row['Loan Officer'] ??
            row['Loan Officer Supervisor'] ??
            row['Credit Coordinator'] ??
            row['اسم الموظف / Employee Name'] ??
            row['اسم الموظف'] ??
            row['الاسم'] ??
            row['Name'] ??
            row['Employee Name'] ??
            row['employee_name'] ??
            row['name'] ??
            '';

          const cleanSystemId = String(rawSystemId).trim();
          const cleanBadge = String(rawBadge).trim();
          const cleanName = String(rawName).trim();

          const hasValidSystemId = Boolean(
            cleanSystemId &&
            cleanSystemId !== '—' &&
            cleanSystemId !== '-' &&
            cleanSystemId !== '0' &&
            cleanSystemId !== 'null' &&
            cleanSystemId !== 'undefined'
          );

          // Skip completely empty or invalid rows
          if (!hasValidSystemId && (!cleanBadge || cleanBadge === '—' || cleanBadge === '-' || cleanBadge === '0' || cleanBadge === 'null' || cleanBadge === 'undefined')) {
            return;
          }
          if (/^total|^grand\s*total|^sum|^المجموع/i.test(cleanName)) return;

          // MATCH BY BADGE NO (primary) — Badge No replaces WAID as the incentive identifier
          let matchedEmp: any = null;

          // Priority 1: Match by Badge No from Excel ↔ badge_no in Employees table
          const lookupId = hasValidSystemId ? cleanSystemId : cleanBadge;
          if (lookupId) {
            matchedEmp = existingEmployees.find((emp) => {
              const empBadge = String(emp.badge_no || emp.badgeNo || '').trim();
              const empCode = String(emp.employeeId || emp.employee_id || emp.id || '').trim();
              if (empBadge && empBadge.toLowerCase() === lookupId.toLowerCase()) return true;
              if (empCode && empCode.toLowerCase() === lookupId.toLowerCase()) return true;
              const lookupDigits = lookupId.replace(/\D/g, '');
              const badgeDigits = empBadge.replace(/\D/g, '');
              return Boolean(lookupDigits && badgeDigits && lookupDigits === badgeDigits);
            });
          }

          // Priority 2: Fallback match by the other identifier
          if (!matchedEmp && cleanBadge && cleanBadge !== lookupId) {
            matchedEmp = existingEmployees.find((emp) => {
              const empBadge = String(emp.badge_no || emp.badgeNo || '').trim();
              const empCode = String(emp.employeeId || emp.employee_id || emp.id || '').trim();
              if (empBadge && empBadge.toLowerCase() === cleanBadge.toLowerCase()) return true;
              if (empCode && empCode.toLowerCase() === cleanBadge.toLowerCase()) return true;
              const cleanDigits = cleanBadge.replace(/\D/g, '');
              const badgeDigits = empBadge.replace(/\D/g, '');
              return Boolean(cleanDigits && badgeDigits && cleanDigits === badgeDigits);
            });
          }

          if (!matchedEmp) {
            unmatchedRows.push({ rowIndex: idx + 2, rawBadge: rawSystemId || rawBadge, rawName });
            return;
          }

          // Extract amounts (handling Incentives, Incentives_1, Proposal Incentive, Transportation, Bonus)
          const rawInc1 = row['Incentives_1'] !== undefined ? parseFloat(String(row['Incentives_1']).replace(/[$,\s]/g, '')) : NaN;
          const rawInc0 = row['Incentives'] !== undefined ? parseFloat(String(row['Incentives']).replace(/[$,\s]/g, '')) : NaN;
          const rawProp = row['Proposal Incentive'] !== undefined ? parseFloat(String(row['Proposal Incentive']).replace(/[$,\s]/g, '')) : NaN;
          const rawStdInc = row['الحوافز / Incentives'] ?? row['الحوافز'] ?? row['حوافز'] ?? row['incentives'] ?? row['incentive'];
          const rawStdNum = rawStdInc !== undefined ? parseFloat(String(rawStdInc).replace(/[$,\s]/g, '')) : NaN;

          let incentives = 0;
          if (!isNaN(rawInc1) && rawInc1 > 0) incentives = rawInc1;
          else if (!isNaN(rawInc0) && rawInc0 > 0) incentives = rawInc0;
          else if (!isNaN(rawProp) && rawProp > 0) incentives = rawProp;
          else if (!isNaN(rawStdNum) && rawStdNum > 0) incentives = rawStdNum;

          // All matched employees get their incentives — Badge No is the identifier (WAID removed)
          // incentives remain as extracted without any WAID restriction

          const transportation = Number(
            parseFloat(String(
              row['Transportation'] ??
              row['بدل النقل / Transportation'] ??
              row['بدل النقل'] ??
              row['النقل'] ??
              row['المواصلات'] ??
              row['transportation'] ??
              row['transport'] ??
              0
            ).replace(/[$,\s]/g, '')) || 0
          );

          const bonus = Number(
            parseFloat(String(
              row['Bonus'] ??
              row['المكافآت / Bonus'] ??
              row['المكافآت'] ??
              row['مكافأة'] ??
              row['مكافآت'] ??
              row['bonus'] ??
              row['bonuses'] ??
              0
            ).replace(/[$,\s]/g, '')) || 0
          );

          const overtimeHours = Number(
            row['ساعات إضافي / Overtime Hours'] ??
            row['ساعات إضافي'] ??
            row['ساعات العمل الاضافي'] ??
            row['overtime_hours'] ??
            row['overtimeHours'] ??
            0
          );

          const overtimeAmount = Number(
            row['مبلغ الإضافي / Overtime Amount'] ??
            row['مبلغ الإضافي'] ??
            row['العمل الاضافي'] ??
            row['إضافي'] ??
            row['overtime'] ??
            row['overtime_amount'] ??
            row['overtimeAmount'] ??
            0
          );

          const earnedLeave = Number(
            row['إجازات مستحقة / Earned Leave'] ??
            row['إجازات مستحقة'] ??
            row['الاجازات المستحقة'] ??
            row['earned_leave'] ??
            row['earnedLeave'] ??
            0
          );

          const absenceDays = Number(
            row['أيام الغياب / Absence Days'] ??
            row['أيام الغياب'] ??
            row['ايام الغياب'] ??
            row['غياب'] ??
            row['absence_days'] ??
            row['absenceDays'] ??
            0
          );

          const loanPayment = Number(
            row['سداد سلف / Loan Payment'] ??
            row['سداد سلف'] ??
            row['سداد القروض'] ??
            row['قروض'] ??
            row['loan_payment'] ??
            row['loanPayment'] ??
            0
          );

          const otherDeductions = Number(
            row['استقطاعات أخرى / Other Deductions'] ??
            row['استقطاعات أخرى'] ??
            row['استقطاعات اخرى'] ??
            row['other_deductions'] ??
            row['otherDeductions'] ??
            0
          );

          parsedAdjustments[matchedEmp.id] = {
            employeeId: matchedEmp.id,
            waid: matchedEmp.waid || matchedEmp.badge_no || matchedEmp.badgeNo || '',
            badgeNo: matchedEmp.badge_no || matchedEmp.badgeNo || '',
            employeeName: matchedEmp.fullNameEn || matchedEmp.fullNameAr || matchedEmp.full_name_ar || matchedEmp.fullName || matchedEmp.name || '',
            incentives: isNaN(incentives) ? 0 : incentives,
            transportation: isNaN(transportation) ? 0 : transportation,
            bonus: isNaN(bonus) ? 0 : bonus,
            overtimeHours: isNaN(overtimeHours) ? 0 : overtimeHours,
            overtimeAmount: isNaN(overtimeAmount) ? 0 : overtimeAmount,
            overtime: isNaN(overtimeAmount) ? 0 : overtimeAmount,
            earnedLeave: isNaN(earnedLeave) ? 0 : earnedLeave,
            absenceDays: isNaN(absenceDays) ? 0 : absenceDays,
            loanPayment: isNaN(loanPayment) ? 0 : loanPayment,
            otherDeductions: isNaN(otherDeductions) ? 0 : otherDeductions,
          };

          totalIncentives += isNaN(incentives) ? 0 : incentives;
          totalTransportation += isNaN(transportation) ? 0 : transportation;
          totalBonus += isNaN(bonus) ? 0 : bonus;
          totalOvertime += isNaN(overtimeAmount) ? 0 : overtimeAmount;
          totalEarnedLeave += isNaN(earnedLeave) ? 0 : earnedLeave;
          totalAbsenceDays += isNaN(absenceDays) ? 0 : absenceDays;
          totalLoanPayments += isNaN(loanPayment) ? 0 : loanPayment;
          totalOtherDeductions += isNaN(otherDeductions) ? 0 : otherDeductions;

          matchedCount++;
        });

        // Reset incentives to 0 only for employees who were NOT in this import
        existingEmployees.forEach((emp) => {
          if (!parsedAdjustments[emp.id]) {
            parsedAdjustments[emp.id] = { incentives: 0 };
          }
        });

        resolve({
          success: true,
          totalRows: rawRows.length,
          matchedCount,
          unmatchedRows,
          parsedAdjustments,
          summary: {
            totalIncentives,
            totalTransportation,
            totalBonus,
            totalOvertime,
            totalEarnedLeave,
            totalAbsenceDays,
            totalLoanPayments,
            totalOtherDeductions,
          },
        });
      } catch (err: any) {
        console.error('Error reading excel file:', err);
        resolve({
          success: false,
          totalRows: 0,
          matchedCount: 0,
          unmatchedRows: [],
          parsedAdjustments: {},
          summary: {
            totalIncentives: 0,
            totalTransportation: 0,
            totalBonus: 0,
            totalOvertime: 0,
            totalEarnedLeave: 0,
            totalAbsenceDays: 0,
            totalLoanPayments: 0,
            totalOtherDeductions: 0,
          },
          error: err?.message || 'فشل في قراءة ومعالجة ملف الإكسل',
        });
      }
    };

    reader.onerror = () => {
      resolve({
        success: false,
        totalRows: 0,
        matchedCount: 0,
        unmatchedRows: [],
        parsedAdjustments: {},
        summary: {
          totalIncentives: 0,
          totalTransportation: 0,
          totalBonus: 0,
          totalOvertime: 0,
          totalEarnedLeave: 0,
          totalAbsenceDays: 0,
          totalLoanPayments: 0,
          totalOtherDeductions: 0,
        },
        error: 'حدث خطأ أثناء فتح الملف',
      });
    };

    reader.readAsArrayBuffer(file);
  });
}

/**
 * Generate and export Social Security Excel Template
 * Generates two dedicated sheets matching company's official Excel models:
 * 1. Sheet "ضمان العراق (الاتحادي)" (Image 4): Capped base at 1.75M IQD rounded up to nearest 1,000, 5% Employee, 12% Employer
 * 2. Sheet "ضمان إقليم كردستان" (Image 5): Basic + Allowances, no cap, 5% Employee, 12% Employer
 */
export async function generateSocialSecurityTemplateExcel(
  employees: any[],
  periodStr: string = '2026-08'
): Promise<{ success: boolean; canceled?: boolean; filename?: string }> {
  const kurdistanEmployees: any[] = [];
  const federalEmployees: any[] = [];

  employees.forEach((emp) => {
    const loc = `${emp.branch || ''} ${emp.location || ''} ${emp.location_ar || ''}`;
    if (isKurdistanLocation(loc, emp.branch)) {
      kurdistanEmployees.push(emp);
    } else {
      federalEmployees.push(emp);
    }
  });

  // 1. Federal Iraq Social Security Sheet (صورة 4)
  const federalRows = federalEmployees.map((emp, idx) => {
    const basicSalary = Number(emp.basicSalary ?? emp.basic_salary ?? emp.salary ?? 1250000);
    const fixedAllowances =
      Number(emp.housing_allowance || 0) +
      Number(emp.transport_allowance || 0) +
      Number(emp.living_allowance || 0);
    const totalWage = basicSalary + fixedAllowances;
    const isExempt = Number(emp.isSsTaxExempt ?? emp.is_ss_tax_exempt ?? 0) === 1;

    // Excel formula: =ROUNDUP(IF(TotalWage>=1750000, 1750000, TotalWage), -3)
    const rawCapped = Math.min(totalWage, 1750000);
    const insuredBase = isExempt ? 0 : Math.ceil(rawCapped / 1000) * 1000;
    const employeeSS = isExempt ? 0 : Math.round(insuredBase * 0.05);
    const employerSS = isExempt ? 0 : Math.round(insuredBase * 0.12);
    const totalSS = employeeSS + employerSS;

    return {
      'No.': idx + 1,
      'Location': emp.branch || emp.location_ar || emp.location || 'Baghdad',
      'ID': emp.badge_no || emp.badgeNo || emp.employee_number || emp.employeeId || emp.id || '',
      'Employee Name': emp.name_ar || emp.name || emp.employee_name || '',
      'Position': emp.job_title || emp.position || '',
      'Start Date': emp.hire_date || emp.start_date || '2020-01-01',
      'الأجر الخاضع للضمان': insuredBase,
      'حصة الموظف 5%': employeeSS,
      'حصة المؤسسة 12%': employerSS,
      'مجموع الاستقطاع 17%': totalSS,
      'معفى من الضمان (1=معفى, 0=خاضع)': isExempt ? 1 : 0,
      'ملاحظات / Notes': isExempt ? 'معفى بموجب اللائحة' : '',
    };
  });

  // 2. Kurdistan Region Social Security Sheet (صورة 5)
  const kurdistanRows = kurdistanEmployees.map((emp, idx) => {
    const basicSalary = Number(emp.basicSalary ?? emp.basic_salary ?? emp.salary ?? 1250000);
    const fixedAllowances =
      Number(emp.housing_allowance || 0) +
      Number(emp.transport_allowance || 0) +
      Number(emp.living_allowance || 0);
    const isExempt = Number(emp.isSsTaxExempt ?? emp.is_ss_tax_exempt ?? 0) === 1;

    const baseForSS = basicSalary + fixedAllowances;
    const employeeSS = isExempt ? 0 : Math.round(baseForSS * 0.05);
    const employerSS = isExempt ? 0 : Math.round(baseForSS * 0.12);
    const totalSS = employeeSS + employerSS;

    return {
      'No': idx + 1,
      'Location': emp.branch || emp.location || 'Suleymaniya',
      'arabicname': emp.name_ar || emp.name || '',
      'Job Title': emp.job_title || emp.position || '',
      'مجموع الاستقطاع': totalSS,
      'حصة المؤسسة 12%': employerSS,
      'حصة الموظف 5%': employeeSS,
      'المخصصات الثابتة': fixedAllowances,
      'الأجر الخاضع للضمان': basicSalary,
      'Start Date': emp.hire_date || emp.start_date || '',
      'Position': emp.job_title || emp.position || '',
      'Employee Name': emp.name_en || emp.name || '',
      'Gender': emp.gender || 'm',
      'Institution': 'Vitas',
      'معفى من الضمان': isExempt ? 1 : 0,
      'ملاحظات': isExempt ? 'معفى' : '',
    };
  });

  const workbook = XLSX.utils.book_new();

  const fedSheet = XLSX.utils.json_to_sheet(
    federalRows.length > 0
      ? federalRows
      : [
          {
            'No.': 1,
            'Location': 'Baghdad',
            'ID': '101',
            'Employee Name': 'احمد علي',
            'Position': 'محاسب',
            'Start Date': '2022-01-01',
            'الأجر الخاضع للضمان': 1500000,
            'حصة الموظف 5%': 75000,
            'حصة المؤسسة 12%': 180000,
            'مجموع الاستقطاع 17%': 255000,
            'معفى من الضمان (1=معفى, 0=خاضع)': 0,
            'ملاحظات / Notes': '',
          },
        ]
  );
  fedSheet['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 12 },
    { wch: 25 },
    { wch: 20 },
    { wch: 14 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
    { wch: 15 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(workbook, fedSheet, 'ضمان العراق (الاتحادي)');

  const kurdSheet = XLSX.utils.json_to_sheet(
    kurdistanRows.length > 0
      ? kurdistanRows
      : [
          {
            'No': 1,
            'Location': 'Suleymaniya',
            'arabicname': 'محمد كرم علي',
            'Job Title': 'امين صندوق',
            'مجموع الاستقطاع': 198135,
            'حصة المؤسسة 12%': 139860,
            'حصة الموظف 5%': 58275,
            'المخصصات الثابتة': 40500,
            'الأجر الخاضع للضمان': 1125000,
            'Start Date': '1/Nov/15',
            'Position': 'Branch Treasury Assistant',
            'Employee Name': 'Muhammed Karam Ali',
            'Gender': 'm',
            'Institution': 'Vitas',
            'معفى من الضمان': 0,
            'ملاحظات': '',
          },
        ]
  );
  kurdSheet['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 25 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
    { wch: 14 },
    { wch: 25 },
    { wch: 25 },
    { wch: 8 },
    { wch: 12 },
    { wch: 15 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(workbook, kurdSheet, 'ضمان إقليم كردستان');

  const suggestedFilename = `vitas_social_security_${periodStr.replace('-', '_')}.xlsx`;
  return await saveExcelWithSaveDialog(workbook, suggestedFilename);
}

/**
 * Parse Social Security Excel file
 * Robustly reads both single-sheet and multi-sheet workbooks conforming to
 * Federal Iraq (Image 4) or Kurdistan Region (Image 5) formats.
 */
export async function parseSocialSecurityExcel(
  file: File,
  existingEmployees: any[]
): Promise<{
  success: boolean;
  totalRows: number;
  matchedCount: number;
  exemptCount: number;
  parsedData: Record<
    string,
    {
      isExempt: boolean;
      customSSBase?: number;
      customEmployeeSS?: number;
      customEmployerSS?: number;
      notes?: string;
    }
  >;
  summary: {
    totalEmployeeSS: number;
    totalEmployerSS: number;
  };
  error?: string;
}> {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });

        const rawRows: any[] = [];
        workbook.SheetNames.forEach((sheetName) => {
          const ws = workbook.Sheets[sheetName];
          if (ws) {
            const rows = XLSX.utils.sheet_to_json(ws) as any[];
            if (rows && rows.length > 0) {
              rawRows.push(...rows);
            }
          }
        });

        if (rawRows.length === 0) {
          resolve({
            success: false,
            totalRows: 0,
            matchedCount: 0,
            exemptCount: 0,
            parsedData: {},
            summary: { totalEmployeeSS: 0, totalEmployerSS: 0 },
            error: 'الملف فارغ أو لا يحتوي على صفوف بيانات صالحة',
          });
          return;
        }

        const parsedData: Record<string, any> = {};
        let matchedCount = 0;
        let exemptCount = 0;
        let totalEmployeeSS = 0;
        let totalEmployerSS = 0;

        rawRows.forEach((row) => {
          const rawBadge =
            row['ID'] ??
            row['id'] ??
            row['الرقم الوظيفي / Badge No'] ??
            row['الرقم الوظيفي'] ??
            row['badge_no'] ??
            row['badgeNo'] ??
            row['employee_number'] ??
            row['employee_id'] ??
            row['No.'] ??
            row['No'] ??
            row['#'] ??
            '';

          const rawName =
            row['Employee Name'] ??
            row['arabicname'] ??
            row['Name of Employee'] ??
            row['اسم الموظف / Employee Name'] ??
            row['اسم الموظف'] ??
            row['الاسم بالعربي'] ??
            row['employee_name'] ??
            row['name'] ??
            '';

          const cleanBadge = String(rawBadge).trim();
          const cleanName = String(rawName).trim();

          // Skip empty rows or subtotal/header rows
          if (!cleanBadge && !cleanName) return;
          if (/^total|^grand\s*total|^sum|^المجموع/i.test(cleanName)) return;

          const matchedEmp = existingEmployees.find((emp) => {
            const empBadge = String(
              emp.badge_no || emp.badgeNo || emp.employee_number || emp.employeeId || emp.id || ''
            ).trim();
            const empNameAr = String(emp.name_ar || emp.name || emp.employee_name || '').trim();
            const empNameEn = String(emp.name_en || '').trim();
            const empId = String(emp.id).trim();

            if (cleanBadge && (empBadge === cleanBadge || empId === cleanBadge)) return true;
            if (cleanName && (empNameAr === cleanName || empNameEn.toLowerCase() === cleanName.toLowerCase()))
              return true;
            return false;
          });

          if (!matchedEmp) return;

          const rawExempt =
            row['معفى من الضمان (1=معفى, 0=خاضع)'] ??
            row['معفى من الضمان (1=معفى, 0=خاضع) / Is Exempt'] ??
            row['معفى من الضمان'] ??
            row['معفى'] ??
            row['is_exempt'] ??
            row['is_ss_exempt'] ??
            0;

          const isExempt =
            String(rawExempt).trim() === '1' ||
            String(rawExempt).trim().toLowerCase() === 'true' ||
            String(rawExempt).trim() === 'نعم' ||
            String(rawExempt).trim() === 'معفى';

          const customSSBase = Number(
            row['الأجر الخاضع للضمان'] ??
              row['الأجر الخاضع للضمان / Insured Salary'] ??
              row['وعاء الضمان المخصص / Custom SS Base'] ??
              row['وعاء الضمان'] ??
              row['custom_ss_base'] ??
              0
          );

          const employeeSS = Number(
            row['حصة الموظف 5%'] ??
              row['حصة الموظف 5% / Employee SS (5%)'] ??
              row['استقطاع الموظف 5% / Employee SS (5%)'] ??
              row['استقطاع الموظف'] ??
              row['حصة الموظف'] ??
              row['employee_ss'] ??
              0
          );

          const employerSS = Number(
            row['حصة المؤسسة 12%'] ??
              row['حصة المؤسسة 12% / Employer SS (12%)'] ??
              row['مساهمة رب العمل 12% / Employer SS (12%)'] ??
              row['مساهمة رب العمل'] ??
              row['حصة المؤسسة'] ??
              row['employer_ss'] ??
              0
          );

          const notes = String(row['ملاحظات / Notes'] ?? row['ملاحظات'] ?? '');

          parsedData[matchedEmp.id] = {
            isExempt,
            customSSBase: isNaN(customSSBase) ? undefined : customSSBase,
            customEmployeeSS: isNaN(employeeSS) ? undefined : employeeSS,
            customEmployerSS: isNaN(employerSS) ? undefined : employerSS,
            notes,
          };

          if (isExempt) exemptCount++;
          totalEmployeeSS += isNaN(employeeSS) ? 0 : employeeSS;
          totalEmployerSS += isNaN(employerSS) ? 0 : employerSS;
          matchedCount++;
        });

        resolve({
          success: true,
          totalRows: rawRows.length,
          matchedCount,
          exemptCount,
          parsedData,
          summary: { totalEmployeeSS, totalEmployerSS },
        });
      } catch (err: any) {
        resolve({
          success: false,
          totalRows: 0,
          matchedCount: 0,
          exemptCount: 0,
          parsedData: {},
          summary: { totalEmployeeSS: 0, totalEmployerSS: 0 },
          error: err?.message || 'فشل في قراءة ملف الضمان الاجتماعي',
        });
      }
    };

    reader.readAsArrayBuffer(file);
  });
}

/**
 * Generate and export Income Tax Excel Template
 * Generates two dedicated sheets matching company's official Excel models:
 * 1. Sheet "ضريبة العراق (الاستقطاع المباشر)" (Image 2): Basic * 70% - SS, 416667 Personal, 333333 Spouse, 33333/child, 4 Tiers (3%, 5%, 10%, 15%)
 * 2. Sheet "ضريبة كردستان العراق" (Image 3): Statutory 1,000,000 IQD exemption + Allowances + SS, Flat 5% Tax
 */
export async function generateIncomeTaxTemplateExcel(
  employees: any[],
  periodStr: string = '2026-08'
): Promise<{ success: boolean; canceled?: boolean; filename?: string }> {
  const kurdistanEmployees: any[] = [];
  const federalEmployees: any[] = [];

  employees.forEach((emp) => {
    const loc = `${emp.branch || ''} ${emp.location || ''} ${emp.location_ar || ''}`;
    if (isKurdistanLocation(loc, emp.branch)) {
      kurdistanEmployees.push(emp);
    } else {
      federalEmployees.push(emp);
    }
  });

  // 1. Federal Iraq Income Tax Sheet (صورة 2: ضريبة العراق الاستقطاع المباشر)
  const federalRows = federalEmployees.map((emp, idx) => {
    const basicSalary = Number(emp.basicSalary ?? emp.basic_salary ?? emp.salary ?? 1250000);
    const isExempt = Number(emp.isSsTaxExempt ?? emp.is_ss_tax_exempt ?? 0) === 1;

    // Social Security 5% (capped at 1,750,000 rounded up to 1,000)
    const rawCapped = Math.min(basicSalary, 1750000);
    const insuredBase = Math.ceil(rawCapped / 1000) * 1000;
    const employeeSS = isExempt ? 0 : Math.round(insuredBase * 0.05);

    // Basic * 0.7 - SS
    const netAfter30PercentAndSS = Math.max(0, basicSalary * 0.7 - employeeSS);

    // Personal Allowance: 416,667 IQD/month
    const personalRelief = 416667;

    // Spouse Allowance: 333,333 IQD/month (if married male & spouse has no income)
    // In Iraqi Law: married female employees do not receive spouse or children tax relief
    const isFemale = String(emp.gender || '').toLowerCase().includes('female') || String(emp.gender || '').includes('أنثى');
    const isMarried = !isFemale && (
      emp.marital_status === 'married' ||
      emp.marital_status === 'MARRIED' ||
      emp.marital_status === 'MARRIED_WITH_DEPENDENTS' ||
      emp.marital_status === 'متزوج'
    );
    const spouseRelief = isMarried ? 333333 : 0;

    // Children Allowance: 33,333 IQD/month per child (max 4)
    const canClaimKids = !isFemale || (!isMarried && emp.marital_status !== 'married');
    const childrenCount = canClaimKids ? Math.min(
      Math.max(0, Number(emp.children_count ?? emp.dependents_count ?? 0)),
      4
    ) : 0;
    const childrenRelief = childrenCount * 33333;

    const totalRelief = personalRelief + spouseRelief + childrenRelief;
    const taxableBase = isExempt ? 0 : Math.max(0, netAfter30PercentAndSS - totalRelief);

    // 4 Monthly Tiers
    let t1 = 0,
      t2 = 0,
      t3 = 0,
      t4 = 0;
    if (taxableBase > 0) {
      t1 = Math.min(taxableBase, 500000) * 0.03;
      if (taxableBase > 500000) {
        t2 = Math.min(taxableBase - 500000, 500000) * 0.05;
      }
      if (taxableBase > 1000000) {
        t3 = Math.min(taxableBase - 1000000, 1000000) * 0.1;
      }
      if (taxableBase > 2000000) {
        t4 = (taxableBase - 2000000) * 0.15;
      }
    }
    const monthlyTax = Math.round(t1 + t2 + t3 + t4);

    return {
      'Location': emp.branch || emp.location_ar || emp.location || 'Baghdad',
      'ID': emp.badge_no || emp.badgeNo || emp.employee_number || emp.employeeId || emp.id || (idx + 1),
      'Name of Employee': emp.name_ar || emp.name || emp.employee_name || '',
      'Job Title': emp.job_title || emp.position || '',
      'ما يعادل الراتب الاسمي لهذا الشهر': basicSalary,
      'السماح الشخصي (416,667)': personalRelief,
      'اسم الزوجة': isMarried ? (emp.spouse_name || 'ربة بيت') : '',
      'الزوجة لا تتقاضى راتبا (333,333)': spouseRelief,
      'عدد الأولاد': childrenCount,
      'سماحات الأولاد (33,333/طفل)': childrenRelief,
      'الضمان الاجتماعي (حصة الموظف 5%)': employeeSS,
      'الراتب الصافي الخاضع للضريبة': Math.round(taxableBase),
      'الضريبة لأول 500,000 دينار (3%)': Math.round(t1),
      'الضريبة لثاني 500,000 دينار (5%)': Math.round(t2),
      'الضريبة لثالث شريحة حتى 2,000,000 دينار (10%)': Math.round(t3),
      'الضريبة لما فوق 2,000,000 دينار (15%)': Math.round(t4),
      'كلي الضريبة الشهرية': monthlyTax,
    };
  });

  // 2. Kurdistan Region Income Tax Sheet (صورة 3: جدول حساب الضريبة كردستان)
  const kurdistanRows = kurdistanEmployees.map((emp, idx) => {
    const basicSalary = Number(emp.basicSalary ?? emp.basic_salary ?? emp.salary ?? 1250000);
    const allowances =
      Number(emp.housing_allowance || 0) +
      Number(emp.transport_allowance || 0) +
      Number(emp.living_allowance || 0);
    const otherBenefits = Number(emp.bonus || 0) + Number(emp.overtime || 0);
    const totalGross = basicSalary + allowances + otherBenefits;

    const isExempt = Number(emp.isSsTaxExempt ?? emp.is_ss_tax_exempt ?? 0) === 1;

    // SS 5% of (Basic + Allowances)
    const empSS = isExempt ? 0 : Math.round((basicSalary + allowances) * 0.05);

    // Kurdistan Deductions: 1,000,000 statutory + SS + Allowances
    const statutoryExemption = 1000000;
    const exemptAllowances = allowances;
    const totalDeductions = statutoryExemption + empSS + exemptAllowances;
    const taxableBase = isExempt ? 0 : Math.max(0, totalGross - totalDeductions);
    const monthlyTax = isExempt ? 0 : Math.round(taxableBase * 0.05);

    return {
      'الرقم / No': idx + 1,
      'اسم الموظف / Employee Name': emp.name_ar || emp.name || emp.name_en || '',
      'الموقع / Location': emp.branch || emp.location || 'Suleymaniya',
      'الراتب الاسمي / Basic Salary': basicSalary,
      'المخصصات / Allowances': allowances,
      'المخصصات الاخرى / Other Benefits': otherBenefits,
      'المجموع الكلي / Total Gross': totalGross,
      'الضمان الاجتماعي 5% / Social Security': empSS,
      'المخصصات المعفاة / Exempt Allowances': exemptAllowances,
      'السماح القانوني (1,000,000) / Statutory Relief': statutoryExemption,
      'مجموع التنزيلات / Total Deductions': totalDeductions,
      'الراتب الخاضع للضريبة / Taxable Base': taxableBase,
      'نسبة الضريبة 5% / Tax Rate': '5%',
      'مبلغ الضريبة الشهرية / Monthly Tax': monthlyTax,
    };
  });

  const workbook = XLSX.utils.book_new();

  const fedSheet = XLSX.utils.json_to_sheet(
    federalRows.length > 0
      ? federalRows
      : [
          {
            'Location': 'Baghdad',
            'ID': '1',
            'Name of Employee': 'احمد علي',
            'Job Title': 'محاسب',
            'ما يعادل الراتب الاسمي لهذا الشهر': 2000000,
            'السماح الشخصي (416,667)': 416667,
            'اسم الزوجة': 'زينب',
            'الزوجة لا تتقاضى راتبا (333,333)': 333333,
            'عدد الأولاد': 2,
            'سماحات الأولاد (33,333/طفل)': 66666,
            'الضمان الاجتماعي (حصة الموظف 5%)': 87500,
            'الراتب الصافي الخاضع للضريبة': 495834,
            'الضريبة لأول 500,000 دينار (3%)': 14875,
            'الضريبة لثاني 500,000 دينار (5%)': 0,
            'الضريبة لثالث شريحة حتى 2,000,000 دينار (10%)': 0,
            'الضريبة لما فوق 2,000,000 دينار (15%)': 0,
            'كلي الضريبة الشهرية': 14875,
          },
        ]
  );
  fedSheet['!cols'] = [
    { wch: 15 },
    { wch: 10 },
    { wch: 25 },
    { wch: 20 },
    { wch: 22 },
    { wch: 18 },
    { wch: 15 },
    { wch: 22 },
    { wch: 12 },
    { wch: 20 },
    { wch: 22 },
    { wch: 22 },
    { wch: 20 },
    { wch: 20 },
    { wch: 22 },
    { wch: 22 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(workbook, fedSheet, 'ضريبة العراق (الاستقطاع المباشر)');

  const kurdSheet = XLSX.utils.json_to_sheet(
    kurdistanRows.length > 0
      ? kurdistanRows
      : [
          {
            'الرقم / No': 1,
            'اسم الموظف / Employee Name': 'محمد كرم علي',
            'الموقع / Location': 'Suleymaniya',
            'الراتب الاسمي / Basic Salary': 1125000,
            'المخصصات / Allowances': 40500,
            'المخصصات الاخرى / Other Benefits': 0,
            'المجموع الكلي / Total Gross': 1165500,
            'الضمان الاجتماعي 5% / Social Security': 58275,
            'المخصصات المعفاة / Exempt Allowances': 40500,
            'السماح القانوني (1,000,000) / Statutory Relief': 1000000,
            'مجموع التنزيلات / Total Deductions': 1098775,
            'الراتب الخاضع للضريبة / Taxable Base': 66725,
            'نسبة الضريبة 5% / Tax Rate': '5%',
            'مبلغ الضريبة الشهرية / Monthly Tax': 3336,
          },
        ]
  );
  kurdSheet['!cols'] = [
    { wch: 8 },
    { wch: 25 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 22 },
    { wch: 22 },
    { wch: 24 },
    { wch: 20 },
    { wch: 22 },
    { wch: 15 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(workbook, kurdSheet, 'ضريبة كردستان العراق');

  const suggestedFilename = `vitas_income_tax_${periodStr.replace('-', '_')}.xlsx`;
  return await saveExcelWithSaveDialog(workbook, suggestedFilename);
}

/**
 * Parse Income Tax Excel file
 * Robustly reads both single-sheet and multi-sheet workbooks conforming to
 * Federal Iraq (Image 2) or Kurdistan Region (Image 3) formats.
 */
export async function parseIncomeTaxExcel(
  file: File,
  existingEmployees: any[]
): Promise<{
  success: boolean;
  totalRows: number;
  matchedCount: number;
  exemptCount: number;
  parsedData: Record<
    string,
    {
      isExempt: boolean;
      customTaxRelief?: number;
      customTaxDeduction?: number;
      notes?: string;
    }
  >;
  summary: {
    totalTaxDeductions: number;
  };
  error?: string;
}> {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });

        const rawRows: any[] = [];
        workbook.SheetNames.forEach((sheetName) => {
          const ws = workbook.Sheets[sheetName];
          if (ws) {
            const rows = XLSX.utils.sheet_to_json(ws) as any[];
            if (rows && rows.length > 0) {
              rawRows.push(...rows);
            }
          }
        });

        if (rawRows.length === 0) {
          resolve({
            success: false,
            totalRows: 0,
            matchedCount: 0,
            exemptCount: 0,
            parsedData: {},
            summary: { totalTaxDeductions: 0 },
            error: 'الملف فارغ أو لا يحتوي على صفوف بيانات صالحة',
          });
          return;
        }

        const parsedData: Record<string, any> = {};
        let matchedCount = 0;
        let exemptCount = 0;
        let totalTaxDeductions = 0;

        rawRows.forEach((row) => {
          const rawBadge =
            row['ID'] ??
            row['id'] ??
            row['الرقم الوظيفي / Badge No'] ??
            row['الرقم الوظيفي'] ??
            row['badge_no'] ??
            row['badgeNo'] ??
            row['employee_number'] ??
            row['employee_id'] ??
            row['الرقم / No'] ??
            row['الرقم'] ??
            row['No.'] ??
            row['No'] ??
            row['#'] ??
            '';

          const rawName =
            row['Name of Employee'] ??
            row['Employee Name'] ??
            row['اسم الموظف / Employee Name'] ??
            row['اسم الموظف'] ??
            row['arabicname'] ??
            row['الاسم بالعربي'] ??
            row['employee_name'] ??
            row['name'] ??
            '';

          const cleanBadge = String(rawBadge).trim();
          const cleanName = String(rawName).trim();

          // Skip empty rows or subtotal/header rows
          if (!cleanBadge && !cleanName) return;
          if (/^total|^grand\s*total|^sum|^المجموع/i.test(cleanName)) return;

          const matchedEmp = existingEmployees.find((emp) => {
            const empBadge = String(
              emp.badge_no || emp.badgeNo || emp.employee_number || emp.employeeId || emp.id || ''
            ).trim();
            const empNameAr = String(emp.name_ar || emp.name || emp.employee_name || '').trim();
            const empNameEn = String(emp.name_en || '').trim();
            const empId = String(emp.id).trim();

            if (cleanBadge && (empBadge === cleanBadge || empId === cleanBadge)) return true;
            if (cleanName && (empNameAr === cleanName || empNameEn.toLowerCase() === cleanName.toLowerCase()))
              return true;
            return false;
          });

          if (!matchedEmp) return;

          const rawExempt =
            row['معفى من الضريبة (1=معفى, 0=خاضع)'] ??
            row['معفى من الضريبة (1=معفى, 0=خاضع) / Is Exempt'] ??
            row['معفى من الضريبة'] ??
            row['معفى'] ??
            row['is_exempt'] ??
            row['is_tax_exempt'] ??
            0;

          const isExempt =
            String(rawExempt).trim() === '1' ||
            String(rawExempt).trim().toLowerCase() === 'true' ||
            String(rawExempt).trim() === 'نعم' ||
            String(rawExempt).trim() === 'معفى';

          const customTaxRelief = Number(
            row['مجموع التنزيلات / Total Deductions'] ??
              row['الراتب الصافي الخاضع للضريبة'] ??
              row['الراتب الخاضع للضريبة / Taxable Base'] ??
              row['إعفاء سنوي/شهري مخصص / Custom Tax Relief'] ??
              row['إعفاء مخصص'] ??
              row['custom_tax_relief'] ??
              0
          );

          const taxDeduction = Number(
            row['كلي الضريبة الشهرية'] ??
              row['مبلغ الضريبة الشهرية / Monthly Tax'] ??
              row['مبلغ استقطاع الضريبة / Tax Deduction Amount'] ??
              row['مبلغ استقطاع الضريبة'] ??
              row['الضريبة'] ??
              row['tax_deduction'] ??
              0
          );

          const notes = String(row['ملاحظات / Notes'] ?? row['ملاحظات'] ?? '');

          parsedData[matchedEmp.id] = {
            isExempt,
            customTaxRelief: isNaN(customTaxRelief) ? undefined : customTaxRelief,
            customTaxDeduction: isNaN(taxDeduction) ? undefined : taxDeduction,
            notes,
          };

          if (isExempt) exemptCount++;
          totalTaxDeductions += isNaN(taxDeduction) ? 0 : taxDeduction;
          matchedCount++;
        });

        resolve({
          success: true,
          totalRows: rawRows.length,
          matchedCount,
          exemptCount,
          parsedData,
          summary: { totalTaxDeductions },
        });
      } catch (err: any) {
        resolve({
          success: false,
          totalRows: 0,
          matchedCount: 0,
          exemptCount: 0,
          parsedData: {},
          summary: { totalTaxDeductions: 0 },
          error: err?.message || 'فشل في قراءة ملف ضريبة الدخل',
        });
      }
    };

    reader.readAsArrayBuffer(file);
  });
}
