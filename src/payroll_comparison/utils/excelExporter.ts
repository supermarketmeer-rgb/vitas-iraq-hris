import ExcelJS from 'exceljs';
import type {
  CellComparison,
  ComparisonResult,
  Language,
  NormalizedCellValue,
} from '../types/payroll';

const INVALID_SHEET_CHARS = /[\\/?*[\]:]/g;

/** Produce a unique Excel-safe sheet name (max 31 characters). */
function makeUniqueSheetName(baseName: string, usedNames: Set<string>): string {
  const cleaned = baseName
    .replace(INVALID_SHEET_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Sheet';

  let candidate = cleaned.slice(0, 31).trim();
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = cleaned.slice(0, Math.max(1, 31 - suffix.length)).trim() + suffix;
    counter++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function getDiffNote(cmp: CellComparison, lang: Language): string {
  switch (cmp.status) {
    case 'blank_vs_zero':
      return lang === 'ar' ? 'صفر مقابل خانة فارغة' : 'Zero vs Blank';
    case 'blank_vs_value':
      return lang === 'ar' ? 'خانة فارغة مقابل قيمة' : 'Blank vs Value';
    case 'date_diff':
      return lang === 'ar' ? 'اختلاف في التاريخ' : 'Date Mismatch';
    case 'text_diff':
      return lang === 'ar' ? 'اختلاف نصي' : 'Text Mismatch';
    case 'type_mismatch':
      return lang === 'ar' ? 'اختلاف نوع البيانات' : 'Type Mismatch';
    case 'numeric_diff':
      return lang === 'ar' ? 'اختلاف مالي / رقمي' : 'Numeric Variance';
    default:
      return lang === 'ar' ? 'متطابق' : 'Matched';
  }
}

function toExcelValue(val: NormalizedCellValue, lang: Language): string | number {
  if (val.isBlank) {
    return lang === 'ar' ? '(فارغ)' : '(Blank)';
  }
  if (val.kind === 'number' && val.numberValue !== null) {
    return val.numberValue;
  }
  if (val.kind === 'date' && val.dateISO) {
    return val.dateISO;
  }
  return val.textValue;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
};

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF0284C7' }, // Matches HRIS Payroll Sky-600 ocean blue header
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF1F5F9' },
};

const DIFF_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFEE2E2' },
};

const WARN_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFEF3C7' },
};

const MATCH_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFD9F2D0' }, // Matches HRIS Payroll green highlight
};

function styleHeaderRow(row: ExcelJS.Row, ws?: ExcelJS.Worksheet): void {
  row.height = 28;
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { name: 'Segoe UI', bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: false };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0369A1' } },
      bottom: { style: 'medium', color: { argb: 'FF0369A1' } },
      left: { style: 'thin', color: { argb: 'FF38BDF8' } },
      right: { style: 'thin', color: { argb: 'FF38BDF8' } },
    };
  });
  if (ws && row.number === 1 && row.cellCount > 0) {
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: row.cellCount },
    };
  }
}

function autoFitColumns(ws: ExcelJS.Worksheet, minWidth = 12, maxWidth = 38): void {
  ws.columns.forEach((column) => {
    let maxLen = minWidth;
    column.eachCell?.({ includeEmpty: false }, (cell) => {
      const val = cell.value;
      const text =
        val === null || val === undefined
          ? ''
          : typeof val === 'object' && 'text' in val
            ? String(val.text)
            : String(val);
      maxLen = Math.max(maxLen, Math.min(maxWidth, text.length + 4));
    });
    column.width = maxLen;
  });
}

/** Generate an ExcelJS workbook buffer containing all comparison sheets. */
export async function buildComparisonWorkbookBuffer(
  result: ComparisonResult,
  lang: Language = 'en',
): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Payroll Comparison System';
  wb.created = result.comparedAt;

  const isRtl = lang === 'ar';
  const usedSheetNames = new Set<string>();
  const numFormat = result.mappingConfig.ignoreDecimals ? '#,##0' : '#,##0.##';

  // ---------------------------------------------------------------------------
  // 1. Summary Sheet
  // ---------------------------------------------------------------------------
  const summaryName = makeUniqueSheetName('Summary', usedSheetNames);
  const wsSummary = wb.addWorksheet(summaryName, {
    views: [{ rightToLeft: isRtl, showGridLines: true }],
  });

  const titleRow = wsSummary.addRow([
    isRtl ? 'تقرير مقارنة كشوف الرواتب الشامل' : 'Payroll Comparison Summary Report',
  ]);
  titleRow.height = 30;
  titleRow.getCell(1).font = { bold: true, size: 15, color: { argb: 'FF0F3A66' } };
  wsSummary.mergeCells(1, 1, 1, 6);

  wsSummary.addRow([
    isRtl ? 'تاريخ ووقت المقارنة' : 'Comparison Date & Time',
    result.comparedAt.toLocaleString(isRtl ? 'ar-EG' : 'en-GB'),
    '',
    '',
    '',
    '',
  ]);
  wsSummary.addRow([
    isRtl ? 'ملف الرواتب اليدوي' : 'Manual Payroll File',
    `${result.manualFileName} (${result.manualSheetName})`,
  ]);
  wsSummary.addRow([
    isRtl ? 'ملف نظام الموارد البشرية' : 'HR System Payroll File',
    `${result.hrFileName} (${result.hrSheetName})`,
  ]);
  wsSummary.addRow([]);

  const kpiHeader = wsSummary.addRow([
    isRtl ? 'المؤشر' : 'Metric',
    isRtl ? 'القيمة' : 'Count',
  ]);
  styleHeaderRow(kpiHeader);

  const s = result.summary;
  const kpiRows: [string, number][] = [
    [isRtl ? 'إجمالي الموظفين في الملف اليدوي' : 'Total Employees (Manual File)', s.totalManualEmployees],
    [isRtl ? 'إجمالي الموظفين في ملف HR' : 'Total Employees (HR System)', s.totalHrEmployees],
    [isRtl ? 'عدد الموظفين المتطابقين' : 'Matched Employees', s.matchedEmployeesCount],
    [isRtl ? 'موظفون لديهم اختلاف واحد أو أكثر' : 'Employees with 1+ Differences', s.employeesWithDiffsCount],
    [isRtl ? 'موظفون لديهم اختلافات متعددة (2+)' : 'Employees with Multiple Diffs (2+)', s.employeesMultiDiffCount],
    [isRtl ? 'موظفون في الملف اليدوي فقط' : 'Employees in Manual File Only', s.onlyInManualCount],
    [isRtl ? 'موظفون في ملف HR فقط' : 'Employees in HR System Only', s.onlyInHrCount],
    [isRtl ? 'إجمالي عدد الاختلافات' : 'Total Differences', s.totalDifferencesCount],
    [isRtl ? 'عدد الأعمدة التي تحتوي على اختلافات' : 'Columns Containing Differences', s.columnsWithDiffsCount],
    [isRtl ? 'تحذيرات الأرقام الوظيفية المكررة' : 'Duplicate Employee ID Warnings', s.duplicateWarningsCount],
  ];

  for (const [label, val] of kpiRows) {
    const row = wsSummary.addRow([label, val]);
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      if (colNumber === 2) {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'center' };
        cell.font = { bold: true };
      }
    });
  }

  wsSummary.addRow([]);
  const breakdownTitle = wsSummary.addRow([
    isRtl ? 'ملخص الاختلافات حسب الأعمدة' : 'Column Variance Breakdown',
  ]);
  breakdownTitle.getCell(1).font = { bold: true, size: 12, color: { argb: 'FF0F3A66' } };

  const colHdr = wsSummary.addRow([
    isRtl ? 'العمود' : 'Column',
    isRtl ? 'متطابقون' : 'Matched',
    isRtl ? 'مختلفون' : 'Different',
    isRtl ? 'إجمالي اليدوي' : 'Manual Total',
    isRtl ? 'إجمالي HR' : 'HR Total',
    isRtl ? 'صافي الفرق' : 'Net Difference',
  ]);
  styleHeaderRow(colHdr);

  for (const rep of result.columnReports) {
    const row = wsSummary.addRow([
      rep.label,
      rep.matchedCount,
      rep.diffCount,
      rep.manualTotal ?? '—',
      rep.hrTotal ?? '—',
      rep.totalDiff ?? '—',
    ]);
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      if (colNumber >= 2 && typeof cell.value === 'number') {
        cell.numFmt = colNumber >= 4 ? numFormat : '#,##0';
        cell.alignment = { horizontal: 'right' };
      }
      if (colNumber === 3 && rep.diffCount > 0) {
        cell.fill = DIFF_FILL;
        cell.font = { bold: true, color: { argb: 'FFB91C1C' } };
      }
      if (colNumber === 6 && typeof rep.totalDiff === 'number' && Math.abs(rep.totalDiff) > 0) {
        cell.fill = WARN_FILL;
        cell.font = { bold: true, color: { argb: 'FF92400E' } };
      }
    });
  }

  if (s.unmappedManualColumns.length > 0 || s.unmappedHrColumns.length > 0) {
    wsSummary.addRow([]);
    wsSummary.addRow([
      isRtl ? 'أعمدة غير مطابقة (الملف اليدوي)' : 'Unmapped Columns (Manual)',
      s.unmappedManualColumns.map((c) => c.header).join(', ') || '—',
    ]);
    wsSummary.addRow([
      isRtl ? 'أعمدة غير مطابقة (ملف HR)' : 'Unmapped Columns (HR)',
      s.unmappedHrColumns.map((c) => c.header).join(', ') || '—',
    ]);
  }

  autoFitColumns(wsSummary, 16, 44);

  // ---------------------------------------------------------------------------
  // 2. All Differences Sheet
  // ---------------------------------------------------------------------------
  const allDiffSheetName = makeUniqueSheetName('All Differences', usedSheetNames);
  const wsAllDiff = wb.addWorksheet(allDiffSheetName, {
    views: [{ state: 'frozen', ySplit: 1, rightToLeft: isRtl }],
  });

  const allDiffHeaders = isRtl
    ? ['رقم الموظف', 'اسم الموظف', 'العمود', 'قيمة اليدوي', 'قيمة HR', 'الفرق (يدوي - HR)', 'ملاحظة']
    : ['Employee ID', 'Employee Name', 'Column', 'Manual Value', 'HR System Value', 'Difference', 'Note'];
  styleHeaderRow(wsAllDiff.addRow(allDiffHeaders));

  let allDiffCount = 0;
  for (const rep of result.columnReports) {
    for (const item of rep.differences) {
      allDiffCount++;
      const cmp = item.comparison;
      const diffVal = cmp.numericDiff !== null ? cmp.numericDiff : '—';

      const row = wsAllDiff.addRow([
        item.displayId,
        item.employeeName,
        rep.label,
        toExcelValue(cmp.manual, lang),
        toExcelValue(cmp.hr, lang),
        diffVal,
        getDiffNote(cmp, lang),
      ]);

      row.eachCell((cell, colNumber) => {
        cell.border = THIN_BORDER;
        if ((colNumber === 4 || colNumber === 5 || colNumber === 6) && typeof cell.value === 'number') {
          cell.numFmt = numFormat;
          cell.alignment = { horizontal: 'right' };
        }
        if (colNumber === 6) {
          cell.fill = cmp.status === 'blank_vs_zero' ? WARN_FILL : DIFF_FILL;
          cell.font = { bold: true };
        }
      });
    }
  }

  if (allDiffCount > 0) {
    wsAllDiff.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: allDiffCount + 1, column: allDiffHeaders.length },
    };
  }
  autoFitColumns(wsAllDiff);

  // ---------------------------------------------------------------------------
  // 3..N. Dynamic Per-Column Difference Sheets (one per column with diffs!)
  // ---------------------------------------------------------------------------
  for (const rep of result.columnReports) {
    if (rep.differences.length === 0) continue;

    const rawSheetLabel = `${rep.label} Differences`;
    const sheetName = makeUniqueSheetName(rawSheetLabel, usedSheetNames);
    const ws = wb.addWorksheet(sheetName, {
      views: [{ state: 'frozen', ySplit: 1, rightToLeft: isRtl }],
    });

    const headers = isRtl
      ? ['رقم الموظف', 'اسم الموظف', 'قيمة اليدوي', 'قيمة HR', 'الفرق (يدوي - HR)', 'ملاحظة']
      : ['Employee ID', 'Employee Name', 'Manual Value', 'HR System Value', 'Difference', 'Note'];
    styleHeaderRow(ws.addRow(headers));

    let manualDiffSum = 0;
    let hrDiffSum = 0;
    let netDiffSum = 0;
    let hasNumericSums = false;

    for (const item of rep.differences) {
      const cmp = item.comparison;
      const diffVal = cmp.numericDiff !== null ? cmp.numericDiff : '—';

      if (rep.dataType === 'number') {
        if (cmp.manual.numberValue !== null) {
          manualDiffSum += cmp.manual.numberValue;
          hasNumericSums = true;
        }
        if (cmp.hr.numberValue !== null) {
          hrDiffSum += cmp.hr.numberValue;
          hasNumericSums = true;
        }
        if (cmp.numericDiff !== null && cmp.status !== 'blank_vs_zero') {
          netDiffSum += cmp.numericDiff;
        }
      }

      const row = ws.addRow([
        item.displayId,
        item.employeeName,
        toExcelValue(cmp.manual, lang),
        toExcelValue(cmp.hr, lang),
        diffVal,
        getDiffNote(cmp, lang),
      ]);

      row.eachCell((cell, colNumber) => {
        cell.border = THIN_BORDER;
        if ((colNumber === 3 || colNumber === 4 || colNumber === 5) && typeof cell.value === 'number') {
          cell.numFmt = numFormat;
          cell.alignment = { horizontal: 'right' };
        }
        if (colNumber === 5) {
          cell.fill = cmp.status === 'blank_vs_zero' ? WARN_FILL : DIFF_FILL;
          cell.font = { bold: true };
        }
      });
    }

    if (hasNumericSums) {
      const totalRow = ws.addRow([
        isRtl ? 'الإجمالي' : 'Total',
        `${rep.differences.length} ${isRtl ? 'موظف مختلف' : 'diff rows'}`,
        manualDiffSum,
        hrDiffSum,
        netDiffSum,
        '',
      ]);
      totalRow.eachCell((cell, colNumber) => {
        cell.fill = SUBHEADER_FILL;
        cell.font = { bold: true };
        cell.border = THIN_BORDER;
        if (colNumber >= 3 && colNumber <= 5 && typeof cell.value === 'number') {
          cell.numFmt = numFormat;
          cell.alignment = { horizontal: 'right' };
        }
      });
    }

    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: rep.differences.length + 1, column: headers.length },
    };
    autoFitColumns(ws);
  }

  // ---------------------------------------------------------------------------
  // Missing Employees Sheet
  // ---------------------------------------------------------------------------
  const missingSheetName = makeUniqueSheetName('Missing Employees', usedSheetNames);
  const wsMissing = wb.addWorksheet(missingSheetName, {
    views: [{ state: 'frozen', ySplit: 1, rightToLeft: isRtl }],
  });

  const missingHeaders = [
    isRtl ? 'المصدر' : 'Source',
    isRtl ? 'رقم الموظف' : 'Employee ID',
    isRtl ? 'اسم الموظف' : 'Employee Name',
    isRtl ? 'رقم الصف' : 'Row #',
    ...result.activeMappings.map((m) => m.label),
  ];
  styleHeaderRow(wsMissing.addRow(missingHeaders));

  const missingRows = [
    ...result.onlyInManual.map((emp) => ({
      source: isRtl ? 'الملف اليدوي فقط' : 'Manual Only',
      emp,
      isManual: true,
    })),
    ...result.onlyInHr.map((emp) => ({
      source: isRtl ? 'ملف HR فقط' : 'HR System Only',
      emp,
      isManual: false,
    })),
  ];

  for (const { source, emp, isManual } of missingRows) {
    const vals = result.activeMappings.map((m) => {
      const cmp = emp.cells[m.id];
      if (!cmp) return '';
      return toExcelValue(isManual ? cmp.manual : cmp.hr, lang);
    });
    const row = wsMissing.addRow([
      source,
      emp.displayId,
      emp.employeeName,
      (isManual ? emp.manualRowNumber : emp.hrRowNumber) ?? '',
      ...vals,
    ]);
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      if (colNumber === 1) {
        cell.fill = WARN_FILL;
        cell.font = { bold: true };
      }
      if (colNumber > 4 && typeof cell.value === 'number') {
        cell.numFmt = numFormat;
        cell.alignment = { horizontal: 'right' };
      }
    });
  }

  if (missingRows.length > 0) {
    wsMissing.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: missingRows.length + 1, column: missingHeaders.length },
    };
  }
  autoFitColumns(wsMissing);

  // ---------------------------------------------------------------------------
  // Matched Employees Sheet
  // ---------------------------------------------------------------------------
  const matchedSheetName = makeUniqueSheetName('Matched Employees', usedSheetNames);
  const wsMatched = wb.addWorksheet(matchedSheetName, {
    views: [{ state: 'frozen', ySplit: 1, rightToLeft: isRtl }],
  });

  const matchedHeaders = [
    isRtl ? 'رقم الموظف' : 'Employee ID',
    isRtl ? 'اسم الموظف' : 'Employee Name',
    ...result.activeMappings.map((m) => m.label),
  ];
  styleHeaderRow(wsMatched.addRow(matchedHeaders));

  for (const emp of result.matchedEmployees) {
    const vals = result.activeMappings.map((m) => {
      const cmp = emp.cells[m.id];
      return cmp ? toExcelValue(cmp.manual, lang) : '';
    });
    const row = wsMatched.addRow([emp.displayId, emp.employeeName, ...vals]);
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      if (colNumber === 1) {
        cell.fill = MATCH_FILL;
      }
      if (colNumber > 2 && typeof cell.value === 'number') {
        cell.numFmt = numFormat;
        cell.alignment = { horizontal: 'right' };
      }
    });
  }

  if (result.matchedEmployees.length > 0) {
    wsMatched.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: result.matchedEmployees.length + 1, column: matchedHeaders.length },
    };
  }
  autoFitColumns(wsMatched);

  // ---------------------------------------------------------------------------
  // Optional Duplicates Warning Sheet
  // ---------------------------------------------------------------------------
  if (result.duplicateWarnings.length > 0) {
    const dupSheetName = makeUniqueSheetName('Duplicate IDs', usedSheetNames);
    const wsDup = wb.addWorksheet(dupSheetName, {
      views: [{ state: 'frozen', ySplit: 1, rightToLeft: isRtl }],
    });
    const dupHeaders = isRtl
      ? ['المصدر', 'رقم الموظف', 'عدد التكرارات', 'أرقام الصفوف', 'الأسماء']
      : ['Source', 'Employee ID', 'Occurrences', 'Excel Rows', 'Names'];
    styleHeaderRow(wsDup.addRow(dupHeaders));

    for (const d of result.duplicateWarnings) {
      const row = wsDup.addRow([
        d.source === 'manual'
          ? (isRtl ? 'الملف اليدوي' : 'Manual Payroll')
          : (isRtl ? 'ملف HR' : 'HR System'),
        d.canonicalId,
        d.excelRows.length,
        d.excelRows.join(', '),
        d.names.filter(Boolean).join(' | '),
      ]);
      row.eachCell((cell) => {
        cell.border = THIN_BORDER;
        cell.fill = WARN_FILL;
      });
    }
    autoFitColumns(wsDup);
  }

  const out = await wb.xlsx.writeBuffer();
  return out as ArrayBuffer;
}

/** Trigger browser download of the comparison Excel report. */
export async function downloadComparisonExcel(
  result: ComparisonResult,
  lang: Language,
): Promise<void> {
  const buffer = await buildComparisonWorkbookBuffer(result, lang);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const pad = (n: number) => String(n).padStart(2, '0');
  const d = result.comparedAt;
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
  const fileName = `Payroll_Comparison_Report_${stamp}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
