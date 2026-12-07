import ExcelJS from 'exceljs';
import { IncentiveReportData, IncentiveRow } from '../types/incentives';
import { AppLang, TRANSLATIONS } from './i18n';

const FONT_NAME = 'Calibri';

const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

function applyBorder(
  row: ExcelJS.Row,
  startCol: number,
  endCol: number,
  border: Partial<ExcelJS.Borders> = BORDER_THIN
): void {
  for (let c = startCol; c <= endCol; c++) {
    row.getCell(c).border = border;
  }
}

function styleBannerRow(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  text: string,
  fillArgb: string,
  textArgb = 'FFFFFFFF',
  fontSize = 12,
  height = 24,
  italic = false
): ExcelJS.Row {
  ws.mergeCells(rowIdx, 1, rowIdx, 8);
  const row = ws.getRow(rowIdx);
  row.height = height;
  const cell = row.getCell(1);
  cell.value = text;
  cell.font = {
    name: FONT_NAME,
    size: fontSize,
    bold: !italic,
    italic,
    color: { argb: textArgb },
  };
  cell.alignment = {
    vertical: 'middle',
    horizontal: 'center',
    wrapText: true,
  };
  for (let c = 1; c <= 8; c++) {
    const colCell = row.getCell(c);
    colCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: fillArgb },
    };
    colCell.border = {
      top: { style: 'thin', color: { argb: fillArgb } },
      bottom: { style: 'thin', color: { argb: fillArgb } },
      left: { style: 'thin', color: { argb: fillArgb } },
      right: { style: 'thin', color: { argb: fillArgb } },
    };
  }
  return row;
}

function styleTableHeaderRow(
  row: ExcelJS.Row,
  fillArgb: string,
  textArgb: string,
  borderArgb: string,
  colCount = 8,
  height = 24
): void {
  row.height = height;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: fillArgb },
    };
    cell.font = {
      name: FONT_NAME,
      size: 10,
      bold: true,
      color: { argb: textArgb },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: borderArgb } },
      bottom: { style: 'medium', color: { argb: borderArgb } },
      left: { style: 'thin', color: { argb: borderArgb } },
      right: { style: 'thin', color: { argb: borderArgb } },
    };
  }
}

function styleTotalRow(
  row: ExcelJS.Row,
  fillArgb: string,
  textArgb: string,
  borderArgb: string,
  colCount = 8,
  isGrandDark = false
): void {
  row.height = isGrandDark ? 23 : 21;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: fillArgb },
    };
    cell.font = {
      name: FONT_NAME,
      size: 10,
      bold: true,
      color: { argb: textArgb },
    };
    cell.border = {
      top: { style: 'thin', color: { argb: borderArgb } },
      bottom: { style: isGrandDark ? 'medium' : 'double', color: { argb: borderArgb } },
      left: { style: 'thin', color: { argb: borderArgb } },
      right: { style: 'thin', color: { argb: borderArgb } },
    };
  }
}

export async function exportIncentiveWorkbook(
  rows: IncentiveRow[],
  report: IncentiveReportData,
  lang: AppLang = 'ar'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Incentive&Loan Payments';
  wb.created = new Date();

  const t = TRANSLATIONS[lang].report;
  const isRtl = lang === 'ar';

  // ============================================================================
  // Sheet 1: Incentive (Styled identically to the reference Incentive layout)
  // ============================================================================
  const ws = wb.addWorksheet('Incentive', {
    views: [{ rightToLeft: isRtl, showGridLines: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  ws.columns = [
    { width: 13 }, // A: Badge No (part 1 of merged label in Sec 1-3)
    { width: 20 }, // B: Office Name (part 2 of merged label in Sec 1-3)
    { width: 32 }, // C: Employee Name / Count
    { width: 26 }, // D: Position / Incentives / Threshold
    { width: 19 }, // E: Incentive (IQD) / Transport / Incentive>0
    { width: 20 }, // F: Transportation (IQD) / Bonus / Bonus>0
    { width: 18 }, // G: Bonus (IQD) / Total / Target Status
    { width: 18 }, // H: Total (IQD) / Share % / Achievement %
  ];

  let r = 1;

  // Main Banner & Subtitle Banner
  styleBannerRow(ws, r++, t.title, 'FF1F3864', 'FFFFFFFF', 13, 30, false);
  styleBannerRow(ws, r++, t.subtitle, 'FFD9E1F2', 'FF1F3864', 10, 20, true);
  r++; // Blank spacer row

  // Top 5 KPI Summary Strip (mapped across A..H exactly like reference sheet)
  const kpiLabelRowIdx = r++;
  const kpiValueRowIdx = r++;
  ws.mergeCells(kpiLabelRowIdx, 1, kpiLabelRowIdx, 2);
  ws.mergeCells(kpiValueRowIdx, 1, kpiValueRowIdx, 2);
  ws.mergeCells(kpiLabelRowIdx, 3, kpiLabelRowIdx, 4);
  ws.mergeCells(kpiValueRowIdx, 3, kpiValueRowIdx, 4);
  ws.mergeCells(kpiLabelRowIdx, 7, kpiLabelRowIdx, 8);
  ws.mergeCells(kpiValueRowIdx, 7, kpiValueRowIdx, 8);

  const kpiCells: Array<{
    col: number;
    endCol: number;
    label: string;
    value: string;
    labelColor: string;
    bgArgb: string;
    valColor: string;
    borderArgb: string;
  }> = [
    {
      col: 1,
      endCol: 2,
      label: t.kpiStaffCount,
      value: `${report.kpis.staffCount} ${t.staffUnit}`,
      labelColor: 'FF1E293B',
      bgArgb: 'FFF1F5F9',
      valColor: 'FF0F172A',
      borderArgb: 'FFCBD5E1',
    },
    {
      col: 3,
      endCol: 4,
      label: t.kpiGrandTotal,
      value: `${report.kpis.grandTotalIqd.toLocaleString('en-US')} IQD`,
      labelColor: 'FF5B21B6',
      bgArgb: 'FFEDE9FE',
      valColor: 'FF1E1B4B',
      borderArgb: 'FFC4B5FD',
    },
    {
      col: 5,
      endCol: 5,
      label: t.kpiBonus,
      value: `${report.kpis.totalBonusIqd.toLocaleString('en-US')} IQD`,
      labelColor: 'FFB45309',
      bgArgb: 'FFFFFBEB',
      valColor: 'FF0F172A',
      borderArgb: 'FFFCD34D',
    },
    {
      col: 6,
      endCol: 6,
      label: t.kpiTransportation,
      value: `${report.kpis.totalTransportationIqd.toLocaleString('en-US')} IQD`,
      labelColor: 'FF0F766E',
      bgArgb: 'FFF0FDFA',
      valColor: 'FF0F172A',
      borderArgb: 'FF99F6E4',
    },
    {
      col: 7,
      endCol: 8,
      label: t.kpiIncentives,
      value: `${report.kpis.totalIncentivesIqd.toLocaleString('en-US')} IQD`,
      labelColor: 'FF1D4ED8',
      bgArgb: 'FFEFF6FF',
      valColor: 'FF0F172A',
      borderArgb: 'FFBFDBFE',
    },
  ];

  const kpiLblRow = ws.getRow(kpiLabelRowIdx);
  const kpiValRow = ws.getRow(kpiValueRowIdx);
  kpiLblRow.height = 20;
  kpiValRow.height = 26;

  for (const k of kpiCells) {
    const lbl = kpiLblRow.getCell(k.col);
    lbl.value = k.label;
    lbl.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: k.labelColor } };
    lbl.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    const val = kpiValRow.getCell(k.col);
    val.value = k.value;
    val.font = { name: FONT_NAME, size: 12, bold: true, color: { argb: k.valColor } };
    val.alignment = { vertical: 'middle', horizontal: 'center' };

    for (let c = k.col; c <= k.endCol; c++) {
      kpiLblRow.getCell(c).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: k.bgArgb },
      };
      kpiLblRow.getCell(c).border = {
        top: { style: 'thin', color: { argb: k.borderArgb } },
        left: { style: 'thin', color: { argb: k.borderArgb } },
        right: { style: 'thin', color: { argb: k.borderArgb } },
      };
      kpiValRow.getCell(c).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: k.bgArgb },
      };
      kpiValRow.getCell(c).border = {
        bottom: { style: 'medium', color: { argb: k.borderArgb } },
        left: { style: 'thin', color: { argb: k.borderArgb } },
        right: { style: 'thin', color: { argb: k.borderArgb } },
      };
    }
  }
  r++;

  // ============================================================================
  // Section 1: Role Breakdown (Royal Navy Blue Banner)
  // ============================================================================
  styleBannerRow(ws, r++, t.sec1Title, 'FF2F5597', 'FFFFFFFF', 11, 24);
  const sec1HeaderRow = ws.getRow(r++);
  ws.mergeCells(sec1HeaderRow.number, 1, sec1HeaderRow.number, 2);
  sec1HeaderRow.getCell(1).value = t.sec1JobCategory;
  sec1HeaderRow.getCell(3).value = t.sec1Count;
  sec1HeaderRow.getCell(4).value = t.sec1Incentives;
  sec1HeaderRow.getCell(5).value = t.sec1Transport;
  sec1HeaderRow.getCell(6).value = t.sec1Bonus;
  sec1HeaderRow.getCell(7).value = t.sec1Total;
  sec1HeaderRow.getCell(8).value = t.sec1Share;
  styleTableHeaderRow(sec1HeaderRow, 'FFD9E1F2', 'FF1F3864', 'FFB4C6E7');

  report.roleBreakdown.forEach((item, idx) => {
    const row = ws.getRow(r++);
    row.height = 20;
    ws.mergeCells(row.number, 1, row.number, 2);
    const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';

    row.getCell(1).value = item.label;
    row.getCell(1).alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left' };
    row.getCell(3).value = item.count;
    row.getCell(3).numFmt = '#,##0';
    row.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
    row.getCell(4).value = item.incentiveIqd;
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).value = item.transportationIqd;
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).value = item.bonusIqd;
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).value = item.totalIqd;
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).value = item.sharePct / 100;
    row.getCell(8).numFmt = '0.0%';

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = {
        name: FONT_NAME,
        size: 10,
        bold: c === 7,
        color: { argb: 'FF0F172A' },
      };
      if (c >= 4) {
        cell.alignment = { vertical: 'middle', horizontal: c === 8 ? 'center' : 'right' };
      }
    }
    applyBorder(row, 1, 8);
  });

  const sec1TotalRow = ws.getRow(r++);
  ws.mergeCells(sec1TotalRow.number, 1, sec1TotalRow.number, 2);
  sec1TotalRow.getCell(1).value = t.sec1GrandTotal;
  sec1TotalRow.getCell(1).alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left' };
  sec1TotalRow.getCell(3).value = report.kpis.staffCount;
  sec1TotalRow.getCell(3).numFmt = '#,##0';
  sec1TotalRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
  sec1TotalRow.getCell(4).value = report.kpis.totalIncentivesIqd;
  sec1TotalRow.getCell(4).numFmt = '#,##0';
  sec1TotalRow.getCell(5).value = report.kpis.totalTransportationIqd;
  sec1TotalRow.getCell(5).numFmt = '#,##0';
  sec1TotalRow.getCell(6).value = report.kpis.totalBonusIqd;
  sec1TotalRow.getCell(6).numFmt = '#,##0';
  sec1TotalRow.getCell(7).value = report.kpis.grandTotalIqd;
  sec1TotalRow.getCell(7).numFmt = '#,##0';
  sec1TotalRow.getCell(8).value = 1;
  sec1TotalRow.getCell(8).numFmt = '0.0%';
  sec1TotalRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' };
  styleTotalRow(sec1TotalRow, 'FFE2E8F0', 'FF0F172A', 'FF94A3B8');
  r++;

  // ============================================================================
  // Section 2: Branch Distribution (Forest Green Banner)
  // ============================================================================
  styleBannerRow(ws, r++, t.sec2Title, 'FF217346', 'FFFFFFFF', 11, 24);
  const sec2HeaderRow = ws.getRow(r++);
  ws.mergeCells(sec2HeaderRow.number, 1, sec2HeaderRow.number, 2);
  sec2HeaderRow.getCell(1).value = t.sec2Branch;
  sec2HeaderRow.getCell(3).value = t.sec2Count;
  sec2HeaderRow.getCell(4).value = t.sec2Incentives;
  sec2HeaderRow.getCell(5).value = t.sec2Transport;
  sec2HeaderRow.getCell(6).value = t.sec2Bonus;
  sec2HeaderRow.getCell(7).value = t.sec2Total;
  sec2HeaderRow.getCell(8).value = t.sec2Share;
  styleTableHeaderRow(sec2HeaderRow, 'FFE2EFDA', 'FF1B4332', 'FFA9D08E');

  report.branchDistribution.forEach((br, idx) => {
    const row = ws.getRow(r++);
    row.height = 19;
    ws.mergeCells(row.number, 1, row.number, 2);
    const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';

    row.getCell(1).value = br.branch;
    row.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
    row.getCell(3).value = br.count;
    row.getCell(3).numFmt = '#,##0';
    row.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
    row.getCell(4).value = br.incentiveIqd;
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).value = br.transportationIqd;
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).value = br.bonusIqd;
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).value = br.totalIqd;
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).value = br.sharePct / 100;
    row.getCell(8).numFmt = '0.0%';

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = {
        name: FONT_NAME,
        size: 10,
        bold: c === 1 || c === 7,
        color: { argb: 'FF0F172A' },
      };
      if (c >= 4) {
        cell.alignment = { vertical: 'middle', horizontal: c === 8 ? 'center' : 'right' };
      }
    }
    applyBorder(row, 1, 8);
  });

  const sec2TotalRow = ws.getRow(r++);
  ws.mergeCells(sec2TotalRow.number, 1, sec2TotalRow.number, 2);
  sec2TotalRow.getCell(1).value = t.sec2GrandTotal;
  sec2TotalRow.getCell(1).alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left' };
  sec2TotalRow.getCell(3).value = report.kpis.staffCount;
  sec2TotalRow.getCell(3).numFmt = '#,##0';
  sec2TotalRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
  sec2TotalRow.getCell(4).value = report.kpis.totalIncentivesIqd;
  sec2TotalRow.getCell(4).numFmt = '#,##0';
  sec2TotalRow.getCell(5).value = report.kpis.totalTransportationIqd;
  sec2TotalRow.getCell(5).numFmt = '#,##0';
  sec2TotalRow.getCell(6).value = report.kpis.totalBonusIqd;
  sec2TotalRow.getCell(6).numFmt = '#,##0';
  sec2TotalRow.getCell(7).value = report.kpis.grandTotalIqd;
  sec2TotalRow.getCell(7).numFmt = '#,##0';
  sec2TotalRow.getCell(8).value = 1;
  sec2TotalRow.getCell(8).numFmt = '0.0%';
  sec2TotalRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' };
  styleTotalRow(sec2TotalRow, 'FFE2EFDA', 'FF0F172A', 'FF70AD47');
  r++;

  // ============================================================================
  // Section 3: Branch Target Achievement Status (Burnt Orange Banner)
  // ============================================================================
  styleBannerRow(ws, r++, t.sec3Title, 'FFC65911', 'FFFFFFFF', 11, 24);
  styleBannerRow(ws, r++, t.sec3Rule, 'FFFFF2CC', 'FF7C2D12', 9.5, 19, true);

  const sec3HeaderRow = ws.getRow(r++);
  ws.mergeCells(sec3HeaderRow.number, 1, sec3HeaderRow.number, 2);
  sec3HeaderRow.getCell(1).value = t.sec3Office;
  sec3HeaderRow.getCell(3).value = t.sec3LoCount;
  sec3HeaderRow.getCell(4).value = t.sec3Threshold;
  sec3HeaderRow.getCell(5).value = t.sec3IncAchievers;
  sec3HeaderRow.getCell(6).value = t.sec3BonusAchievers;
  sec3HeaderRow.getCell(7).value = t.sec3Status;
  sec3HeaderRow.getCell(8).value = t.sec3Pct;
  styleTableHeaderRow(sec3HeaderRow, 'FFFCE4D6', 'FF7C2D12', 'FFF4B084');

  report.branchTargets.forEach((bt, idx) => {
    const row = ws.getRow(r++);
    row.height = 19;
    ws.mergeCells(row.number, 1, row.number, 2);
    const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';

    row.getCell(1).value = bt.branch;
    row.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
    row.getCell(3).value = bt.loCount;
    row.getCell(3).numFmt = '#,##0';
    row.getCell(4).value = bt.threshold;
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).value = bt.incentiveAchievers;
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).value = bt.bonusAchievers;
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).value = bt.achieved ? `${t.sec3Achieved} ✓` : `${t.sec3NotAchieved} ✗`;
    row.getCell(8).value = bt.achievementPct / 100;
    row.getCell(8).numFmt = '0.0%';

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = {
        name: FONT_NAME,
        size: 10,
        bold: c === 1 || c === 3 || c === 6 || c === 8,
        color: { argb: 'FF0F172A' },
      };
      if (c >= 3 && c !== 7) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
    }

    // Status pill cell coloring matching image_8e0e40d7.png
    const statusCell = row.getCell(7);
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bt.achieved ? 'FFE2EFDA' : 'FFFCE4D6' },
    };
    statusCell.font = {
      name: FONT_NAME,
      size: 10,
      bold: true,
      color: { argb: bt.achieved ? 'FF166534' : 'FF991B1B' },
    };
    statusCell.alignment = { vertical: 'middle', horizontal: 'center' };

    applyBorder(row, 1, 8);
  });

  const sec3TotalRow = ws.getRow(r++);
  ws.mergeCells(sec3TotalRow.number, 1, sec3TotalRow.number, 2);
  sec3TotalRow.getCell(1).value = t.sec3GrandTotal;
  sec3TotalRow.getCell(1).alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left' };
  sec3TotalRow.getCell(3).value = report.branchTargetTotals.totalLOs;
  sec3TotalRow.getCell(3).numFmt = '#,##0';
  sec3TotalRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
  sec3TotalRow.getCell(4).value = report.branchTargetTotals.totalThreshold;
  sec3TotalRow.getCell(4).numFmt = '#,##0';
  sec3TotalRow.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
  sec3TotalRow.getCell(5).value = report.branchTargetTotals.totalIncentiveAchievers;
  sec3TotalRow.getCell(5).numFmt = '#,##0';
  sec3TotalRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
  sec3TotalRow.getCell(6).value = report.branchTargetTotals.totalBonusAchievers;
  sec3TotalRow.getCell(6).numFmt = '#,##0';
  sec3TotalRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' };
  sec3TotalRow.getCell(7).value = t.sec3Summary(
    report.branchTargetTotals.achievedBranchesCount,
    report.branchTargetTotals.totalBranchesCount
  );
  sec3TotalRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };
  sec3TotalRow.getCell(8).value = report.branchTargetTotals.overallAchievementPct / 100;
  sec3TotalRow.getCell(8).numFmt = '0.0%';
  sec3TotalRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' };
  styleTotalRow(sec3TotalRow, 'FFFCE4D6', 'FF0F172A', 'FFED7D31');
  sec3TotalRow.getCell(7).font = {
    name: FONT_NAME,
    size: 10,
    bold: true,
    color: { argb: 'FF166534' },
  };
  r++;

  // Helper for Sections 4, 5, 6 detailed staff rosters
  const appendDetailSection = (
    title: string,
    bannerColor: string,
    headerFill: string,
    headerText: string,
    headerBorder: string,
    list: IncentiveRow[],
    totalLabel: string,
    totals: { incentiveIqd: number; transportationIqd: number; bonusIqd: number; totalIqd: number },
    totalFill: string,
    totalBorder: string
  ) => {
    styleBannerRow(ws, r++, title, bannerColor, 'FFFFFFFF', 11, 24);
    const hdrRow = ws.getRow(r++);
    hdrRow.getCell(1).value = 'Badge No';
    hdrRow.getCell(2).value = 'Office Name';
    hdrRow.getCell(3).value = 'Employee Name';
    hdrRow.getCell(4).value = 'Position';
    hdrRow.getCell(5).value = 'Incentive (IQD)';
    hdrRow.getCell(6).value = 'Transportation (IQD)';
    hdrRow.getCell(7).value = 'Bonus (IQD)';
    hdrRow.getCell(8).value = 'Total (IQD)';
    styleTableHeaderRow(hdrRow, headerFill, headerText, headerBorder);

    list.forEach((emp, idx) => {
      const row = ws.getRow(r++);
      row.height = 18.5;
      const total = emp.proposalIncentiveIqd + emp.transportationIqd + emp.bonusIqd;
      const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';

      row.getCell(1).value = emp.badgeNo;
      row.getCell(2).value = emp.branch;
      row.getCell(3).value = emp.name;
      row.getCell(4).value = emp.positionLabel;
      row.getCell(5).value = emp.proposalIncentiveIqd;
      row.getCell(5).numFmt = '#,##0';
      row.getCell(6).value = emp.transportationIqd;
      row.getCell(6).numFmt = '#,##0';
      row.getCell(7).value = emp.bonusIqd;
      row.getCell(7).numFmt = '#,##0';
      row.getCell(8).value = total;
      row.getCell(8).numFmt = '#,##0';

      for (let c = 1; c <= 8; c++) {
        const cell = row.getCell(c);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.font = {
          name: FONT_NAME,
          size: 9.5,
          bold: c === 8,
          color: { argb: c === 1 || c === 4 ? 'FF475569' : 'FF0F172A' },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: c === 1 ? 'center' : c >= 5 ? 'right' : 'left',
        };
      }
      applyBorder(row, 1, 8);
    });

    const totRow = ws.getRow(r++);
    ws.mergeCells(totRow.number, 1, totRow.number, 4);
    totRow.getCell(1).value = totalLabel;
    totRow.getCell(1).alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left' };
    totRow.getCell(5).value = totals.incentiveIqd;
    totRow.getCell(5).numFmt = '#,##0';
    totRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
    totRow.getCell(6).value = totals.transportationIqd;
    totRow.getCell(6).numFmt = '#,##0';
    totRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };
    totRow.getCell(7).value = totals.bonusIqd;
    totRow.getCell(7).numFmt = '#,##0';
    totRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' };
    totRow.getCell(8).value = totals.totalIqd;
    totRow.getCell(8).numFmt = '#,##0';
    totRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' };
    styleTotalRow(totRow, totalFill, 'FF0F172A', totalBorder);
    r++;
  };

  // Section 4: Active LOs (Royal Blue Banner #305496)
  appendDetailSection(
    t.sec4Title,
    'FF305496',
    'FFD9E1F2',
    'FF1F3864',
    'FFB4C6E7',
    report.activeLOs,
    t.sec4Total(report.activeLOs.length),
    report.activeLOSTotals,
    'FFD9E1F2',
    'FF8EA9DB'
  );

  // Section 5: Supervisors LOS (Deep Teal/Forest Banner #134E4A)
  appendDetailSection(
    t.sec5Title,
    'FF115E59',
    'FFCCFBF1',
    'FF134E4A',
    'FF5EEAD4',
    report.supervisors,
    t.sec5Total,
    report.supervisorTotals,
    'FFE6FFFA',
    'FF14B8A6'
  );

  // Section 6: CO & Collection / Support Staff (Slate Banner #334155)
  if (report.coAndSupport.length > 0) {
    appendDetailSection(
      t.sec6Title,
      'FF334155',
      'FFE2E8F0',
      'FF1E293B',
      'FF94A3B8',
      report.coAndSupport,
      t.sec6Total,
      report.coAndSupportTotals,
      'FFE2E8F0',
      'FF64748B'
    );
  }

  // Final Grand Total Row across all staff (Dark Navy #1F3864 with white bold text)
  const grandRow = ws.getRow(r++);
  ws.mergeCells(grandRow.number, 1, grandRow.number, 4);
  grandRow.getCell(1).value = t.sec6GrandTotalAll;
  grandRow.getCell(1).alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left' };
  grandRow.getCell(5).value = report.kpis.totalIncentivesIqd;
  grandRow.getCell(5).numFmt = '#,##0';
  grandRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
  grandRow.getCell(6).value = report.kpis.totalTransportationIqd;
  grandRow.getCell(6).numFmt = '#,##0';
  grandRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };
  grandRow.getCell(7).value = report.kpis.totalBonusIqd;
  grandRow.getCell(7).numFmt = '#,##0';
  grandRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' };
  grandRow.getCell(8).value = report.kpis.grandTotalIqd;
  grandRow.getCell(8).numFmt = '#,##0';
  grandRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' };
  styleTotalRow(grandRow, 'FF1F3864', 'FFFFFFFF', 'FF1F3864', 8, true);

  // ============================================================================
  // Sheet 2: Master Table (Styled cleanly with dark navy header & totals)
  // ============================================================================
  const wsMaster = wb.addWorksheet('Master Table', {
    views: [{ rightToLeft: isRtl, state: 'frozen', ySplit: 1 }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  wsMaster.columns = [
    { width: 12 }, // Badge No
    { width: 18 }, // Branch
    { width: 32 }, // LO-Remove Space
    { width: 18 }, // Proposal Incentive
    { width: 16 }, // Transportation
    { width: 22 }, // Proposal Incentive ( IQD)
    { width: 22 }, // Transportation ( IQD)
    { width: 16 }, // Bonus ( IQD)
  ];

  const mHdr = wsMaster.getRow(1);
  mHdr.values = [
    'Badge No',
    'Branch',
    'LO-Remove Space',
    'Proposal Incentive',
    'Transportation',
    'Proposal Incentive ( IQD)',
    'Transportation ( IQD)',
    'Bonus ( IQD)',
  ];
  styleTableHeaderRow(mHdr, 'FF1F3864', 'FFFFFFFF', 'FF1F3864', 8, 25);

  let sumPropUsd = 0;
  let sumTransUsd = 0;
  let sumPropIqd = 0;
  let sumTransIqd = 0;
  let sumBonusIqd = 0;

  rows.forEach((item, idx) => {
    sumPropUsd += item.proposalIncentiveUsd;
    sumTransUsd += item.transportationUsd;
    sumPropIqd += item.proposalIncentiveIqd;
    sumTransIqd += item.transportationIqd;
    sumBonusIqd += item.bonusIqd;

    const row = wsMaster.getRow(idx + 2);
    row.height = 19;
    const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
    row.values = [
      item.badgeNo,
      item.branch,
      item.name,
      item.proposalIncentiveUsd,
      item.transportationUsd,
      item.proposalIncentiveIqd,
      item.transportationIqd,
      item.bonusIqd,
    ];
    row.getCell(4).numFmt = '$#,##0';
    row.getCell(5).numFmt = '$#,##0';
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).numFmt = '#,##0';

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = {
        name: FONT_NAME,
        size: 10,
        bold: c === 8,
        color: { argb: 'FF0F172A' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: c === 1 ? 'center' : c >= 4 ? 'right' : 'left',
      };
    }
    applyBorder(row, 1, 8);
  });

  const mTot = wsMaster.getRow(rows.length + 2);
  mTot.values = [
    'TOTAL',
    '',
    `${rows.length} Employees`,
    sumPropUsd,
    sumTransUsd,
    sumPropIqd,
    sumTransIqd,
    sumBonusIqd,
  ];
  mTot.getCell(4).numFmt = '$#,##0';
  mTot.getCell(5).numFmt = '$#,##0';
  mTot.getCell(6).numFmt = '#,##0';
  mTot.getCell(7).numFmt = '#,##0';
  mTot.getCell(8).numFmt = '#,##0';
  styleTotalRow(mTot, 'FFD9E1F2', 'FF1F3864', 'FF8EA9DB', 8, false);
  for (let c = 1; c <= 8; c++) {
    mTot.getCell(c).alignment = {
      vertical: 'middle',
      horizontal: c === 1 ? 'center' : c >= 4 ? 'right' : 'left',
    };
  }

  // Trigger browser download via Blob URL
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `Incentive_Report_${dateTag}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
