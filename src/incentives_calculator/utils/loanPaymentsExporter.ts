import ExcelJS from 'exceljs';
import { LoanPaymentRow, LoanPaymentsMeta } from '../types/incentives';
import { AppLang } from './i18n';

const FONT_NAME = 'Calibri';

export async function buildLoanPaymentsWorkbook(
  rows: LoanPaymentRow[],
  meta: LoanPaymentsMeta,
  lang: AppLang = 'ar'
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Incentive&Loan Payments';
  wb.created = new Date();

  const ws = wb.addWorksheet('Formated Table', {
    views: [{ rightToLeft: lang === 'ar' ? false : false, showGridLines: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.35,
        bottom: 0.35,
        header: 0.15,
        footer: 0.15,
      },
    },
  });

  // 21 Columns matching PDF + Badge No column
  ws.columns = [
    { width: 5.5 },  // 1: #
    { width: 10 },   // 2: Badge No
    { width: 12 },   // 3: Loan Number
    { width: 25 },   // 4: Client's Name
    { width: 12.5 }, // 5: Payment Date
    { width: 12.5 }, // 6: Due Date
    { width: 11 },   // 7: Installment Number
    { width: 14 },   // 8: Allocated Payment
    { width: 14 },   // 9: Principal
    { width: 10.5 }, // 10: Source Payment
    { width: 12 },   // 11: Overpayments
    { width: 12 },   // 12: Interest
    { width: 10 },   // 13: Penalties
    { width: 9 },    // 14: Fees
    { width: 10 },   // 15: Late Fee Due
    { width: 10.5 }, // 16: Additional Interest
    { width: 11.5 }, // 17: Transaction mode
    { width: 10 },   // 18: Receipt Number
    { width: 8 },    // 19: Note
    { width: 12 },   // 20: Transaction ID
    { width: 10 },   // 21: Provider Info
  ];

  const TOTAL_COLS = 21;

  // Top Header Branding Strip (VITAS Iraq & CHF International)
  const brandRow1 = ws.getRow(1);
  brandRow1.height = 24;
  ws.mergeCells(1, 4, 1, 9);
  brandRow1.getCell(4).value = 'VITAS  |  تمويل لعالم أفضل - العراق';
  brandRow1.getCell(4).font = {
    name: FONT_NAME,
    size: 13,
    bold: true,
    color: { argb: 'FF475569' },
  };
  brandRow1.getCell(4).alignment = { vertical: 'middle', horizontal: 'left' };

  ws.mergeCells(1, 15, 1, 18);
  brandRow1.getCell(15).value = 'CHF International';
  brandRow1.getCell(15).font = {
    name: FONT_NAME,
    size: 13,
    bold: true,
    color: { argb: 'FF166534' },
  };
  brandRow1.getCell(15).alignment = { vertical: 'middle', horizontal: 'center' };

  ws.getRow(2).height = 8;

  // Centered Report Title Box (Columns 5..17 matching PDF layout)
  const BOX_START = 5;
  const BOX_END = 17;
  const NAVY = 'FF1F3864';
  const STEEL_BLUE = 'FFB4C6E7';
  const META_BORDER: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF4F6290' } },
    bottom: { style: 'thin', color: { argb: 'FF4F6290' } },
    left: { style: 'thin', color: { argb: 'FF4F6290' } },
    right: { style: 'thin', color: { argb: 'FF4F6290' } },
  };

  let r = 3;

  // Banner: List Of Payments
  ws.mergeCells(r, BOX_START, r, BOX_END);
  const titleRow = ws.getRow(r++);
  titleRow.height = 34;
  titleRow.getCell(BOX_START).value = 'List Of Payments';
  titleRow.getCell(BOX_START).font = {
    name: FONT_NAME,
    size: 18,
    bold: false,
    color: { argb: 'FFFFFFFF' },
  };
  titleRow.getCell(BOX_START).alignment = { vertical: 'middle', horizontal: 'center' };
  for (let c = BOX_START; c <= BOX_END; c++) {
    const cell = titleRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.border = META_BORDER;
  }

  // Sub-banner: Group by Bank Account
  ws.mergeCells(r, BOX_START, r, BOX_END);
  const subRow = ws.getRow(r++);
  subRow.height = 20;
  subRow.getCell(BOX_START).value = 'Group by Bank Account';
  subRow.getCell(BOX_START).font = {
    name: FONT_NAME,
    size: 10.5,
    bold: false,
    color: { argb: 'FF0F172A' },
  };
  subRow.getCell(BOX_START).alignment = { vertical: 'middle', horizontal: 'center' };
  for (let c = BOX_START; c <= BOX_END; c++) {
    const cell = subRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: STEEL_BLUE } };
    cell.border = META_BORDER;
  }

  // 4-Row Metadata Grid inside Box (Left Label: 5..6, Left Val: 7..11, Right Label: 12..13, Right Val: 14..17)
  const metaPairs: Array<[string, string, string, string]> = [
    ['Report Date', meta.reportDate, 'User Name', meta.userName],
    ['Banks', meta.banks, 'Branch', meta.branch],
    ['Loan Product', meta.loanProduct, 'Payment\nDate(from)', meta.paymentDateFrom],
    ['Payment\nDate(to)', meta.paymentDateTo, '', ''],
  ];

  metaPairs.forEach(([lbl1, val1, lbl2, val2]) => {
    const mRow = ws.getRow(r++);
    mRow.height = lbl1.includes('\n') || lbl2.includes('\n') ? 28 : 20;

    ws.mergeCells(mRow.number, 5, mRow.number, 6);
    ws.mergeCells(mRow.number, 7, mRow.number, 11);
    ws.mergeCells(mRow.number, 12, mRow.number, 13);
    ws.mergeCells(mRow.number, 14, mRow.number, 17);

    mRow.getCell(5).value = lbl1;
    mRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };

    mRow.getCell(7).value = val1;
    mRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'left' };

    mRow.getCell(12).value = lbl2;
    mRow.getCell(12).alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };

    mRow.getCell(14).value = val2;
    mRow.getCell(14).alignment = { vertical: 'middle', horizontal: 'left' };

    for (let c = BOX_START; c <= BOX_END; c++) {
      const cell = mRow.getCell(c);
      const isLabel = (c >= 5 && c <= 6) || (c >= 12 && c <= 13);
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isLabel ? STEEL_BLUE : 'FFFFFFFF' },
      };
      cell.font = {
        name: FONT_NAME,
        size: 10,
        bold: !isLabel,
        color: { argb: 'FF0F172A' },
      };
      cell.border = META_BORDER;
    }
  });

  // Spacer row
  ws.getRow(r++).height = 10;

  // Table Header Row (21 Columns)
  const headers = [
    '#',
    'Badge No',
    'Loan Number',
    "Client's Name",
    'Payment Date',
    'Due Date',
    'Installment\nNumber',
    'Allocated\nPayment',
    'Principal',
    'Source\nPayment',
    'Overpayments',
    'Interest',
    'Penalties',
    'Fees',
    'Late Fee\nDue',
    'Additional\nInterest',
    'Transaction\nmode',
    'Receipt\nNumber',
    'Note',
    'Transaction\nID',
    'Provider\nInfo',
  ];

  const headerRow = ws.getRow(r++);
  headerRow.height = 34;
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFC6D9F1' },
    };
    cell.font = {
      name: FONT_NAME,
      size: 9,
      bold: true,
      color: { argb: 'FF0F172A' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF8EA9DB' } },
      bottom: { style: 'thin', color: { argb: 'FF8EA9DB' } },
      left: { style: 'thin', color: { argb: 'FFFFFFFF' } },
      right: { style: 'thin', color: { argb: 'FFFFFFFF' } },
    };
  });

  // Group Header 1: Iraqi Dinar (centered gray #D9D9D9)
  ws.mergeCells(r, 1, r, TOTAL_COLS);
  const grp1Row = ws.getRow(r++);
  grp1Row.height = 22;
  grp1Row.getCell(1).value = meta.currencyGroup || 'Iraqi Dinar';
  grp1Row.getCell(1).font = {
    name: FONT_NAME,
    size: 11,
    bold: true,
    color: { argb: 'FF0F172A' },
  };
  grp1Row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
  for (let c = 1; c <= TOTAL_COLS; c++) {
    grp1Row.getCell(c).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9D9D9' },
    };
  }

  // Group Header 2: Employee Repayment \ 111111 IQD (#EDEDED left-aligned)
  ws.mergeCells(r, 1, r, TOTAL_COLS);
  const grp2Row = ws.getRow(r++);
  grp2Row.height = 20;
  grp2Row.getCell(1).value = meta.accountGroup || 'Employee Repayment \\ 111111 IQD';
  grp2Row.getCell(1).font = {
    name: FONT_NAME,
    size: 10.5,
    bold: true,
    color: { argb: 'FF0F172A' },
  };
  grp2Row.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
  for (let c = 1; c <= TOTAL_COLS; c++) {
    grp2Row.getCell(c).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEDEDED' },
    };
  }

  let totalAllocated = 0;
  let totalPrincipal = 0;
  let totalOverpayments = 0;
  let totalInterest = 0;
  let totalPenalties = 0;
  let totalFees = 0;
  let totalLateFeeDue = 0;

  // Data rows
  rows.forEach((item, idx) => {
    totalAllocated += item.allocatedPayment;
    totalPrincipal += item.principal;
    totalOverpayments += item.overpayments;
    totalInterest += item.interest;
    totalPenalties += item.penalties;
    totalFees += item.fees;
    totalLateFeeDue += item.lateFeeDue;

    const row = ws.getRow(r++);
    row.height = 19;
    const bg = idx % 2 === 1 ? 'FFF3F4F6' : 'FFFFFFFF';

    row.getCell(1).value = idx + 1;
    row.getCell(2).value = item.badgeNo;
    row.getCell(3).value = item.loanNumber;
    row.getCell(4).value = item.clientName;
    row.getCell(5).value = item.paymentDate;
    row.getCell(6).value = item.dueDate;
    row.getCell(7).value = item.installmentNumber;
    row.getCell(8).value = item.allocatedPayment;
    row.getCell(9).value = item.principal;
    row.getCell(10).value = item.sourcePayment || '';
    row.getCell(11).value = item.overpayments;
    row.getCell(12).value = item.interest;
    row.getCell(13).value = item.penalties;
    row.getCell(14).value = item.fees;
    row.getCell(15).value = item.lateFeeDue;
    row.getCell(16).value = item.additionalInterest || '';
    row.getCell(17).value = item.transactionMode;
    row.getCell(18).value = item.receiptNumber;
    row.getCell(19).value = item.note || '';
    row.getCell(20).value = item.transactionId;
    row.getCell(21).value = item.providerInfo || '';

    // Number formats matching PDF
    row.getCell(7).numFmt = '#,##0';
    [8, 9, 11, 12, 13, 14, 15].forEach((cIdx) => {
      row.getCell(cIdx).numFmt = '#,##0.00';
    });

    for (let c = 1; c <= TOTAL_COLS; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = {
        name: FONT_NAME,
        size: 9,
        bold: c === 2,
        color: { argb: 'FF0F172A' },
      };

      let horizontal: ExcelJS.Alignment['horizontal'] = 'center';
      if (c === 3 || c === 4 || c === 8 || c === 9 || c === 11 || c === 12 || c === 13 || c === 14 || c === 15 || c === 18) {
        horizontal = 'right';
      }
      cell.alignment = { vertical: 'middle', horizontal };
    }
  });

  const round2 = (n: number) => Math.round(n * 100) / 100;
  const writeTotalsIntoRow = (targetRow: ExcelJS.Row) => {
    targetRow.getCell(8).value = round2(totalAllocated);
    targetRow.getCell(9).value = round2(totalPrincipal);
    targetRow.getCell(11).value = round2(totalOverpayments);
    targetRow.getCell(12).value = round2(totalInterest);
    targetRow.getCell(13).value = round2(totalPenalties);
    targetRow.getCell(14).value = round2(totalFees);
    targetRow.getCell(15).value = round2(totalLateFeeDue);
    [8, 9, 11, 12, 13, 14, 15].forEach((cIdx) => {
      targetRow.getCell(cIdx).numFmt = '#,##0.00';
      targetRow.getCell(cIdx).alignment = { vertical: 'middle', horizontal: 'right' };
    });
  };

  // Footer Row 1: Total ( Employee Repayment \ 111111 IQD )
  const groupTotalRow = ws.getRow(r++);
  groupTotalRow.height = 24;
  ws.mergeCells(groupTotalRow.number, 1, groupTotalRow.number, 6);
  groupTotalRow.getCell(1).value = `Total ( ${meta.accountGroup || 'Employee Repayment \\ 111111 IQD'} )`;
  groupTotalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
  writeTotalsIntoRow(groupTotalRow);
  for (let c = 1; c <= TOTAL_COLS; c++) {
    groupTotalRow.getCell(c).font = {
      name: FONT_NAME,
      size: 9.5,
      bold: true,
      color: { argb: 'FF0F172A' },
    };
  }

  r++; // Spacer row before summary band

  // Footer Row 2: Shaded gray subtotal band (#D9D9D9)
  const grayBandRow = ws.getRow(r++);
  grayBandRow.height = 22;
  writeTotalsIntoRow(grayBandRow);
  for (let c = 1; c <= TOTAL_COLS; c++) {
    const cell = grayBandRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
    cell.font = {
      name: FONT_NAME,
      size: 9.5,
      bold: true,
      color: { argb: 'FF0F172A' },
    };
  }

  // Footer Row 3: Grand Total row with bottom navy rule
  const finalTotalRow = ws.getRow(r++);
  finalTotalRow.height = 24;
  ws.mergeCells(finalTotalRow.number, 1, finalTotalRow.number, 4);
  finalTotalRow.getCell(1).value = 'Total';
  finalTotalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
  writeTotalsIntoRow(finalTotalRow);
  for (let c = 1; c <= TOTAL_COLS; c++) {
    const cell = finalTotalRow.getCell(c);
    cell.font = {
      name: FONT_NAME,
      size: 10,
      bold: true,
      color: { argb: 'FF0F172A' },
    };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF4F6290' } },
    };
  }

  return wb;
}

export async function exportLoanPaymentsWorkbook(
  rows: LoanPaymentRow[],
  meta: LoanPaymentsMeta,
  lang: AppLang = 'ar'
): Promise<void> {
  const wb = await buildLoanPaymentsWorkbook(rows, meta, lang);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `Loan_Payments_Formatted_${dateTag}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
