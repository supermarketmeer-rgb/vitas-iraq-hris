import * as XLSX from 'xlsx';
import {
  IncentiveRow,
  LoanPaymentRow,
  LoanPaymentsMeta,
} from '../types/incentives';
import { DEFAULT_LOAN_PAYMENTS_META } from '../data/defaultLoanPayments';
import {
  normalizeBadgeKey,
} from './badgeRegistry';
import {
  buildPermanentLookup,
  findPermanentMatch,
  PermanentBadgeRecord,
} from './permanentBadgeStore';
import { parseFlexibleNumber } from './spreadsheetParser';

export interface ParsedLoanPaymentsResult {
  rows: LoanPaymentRow[];
  meta: LoanPaymentsMeta;
  sheetName: string;
  matchedExistingBadges: number;
  newlyBadgedCount: number;
  missingBadgeCount: number;
}

function normalizeHeaderToken(val: unknown): string {
  return String(val ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\r\n]+/g, ' ')
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function formatExcelDateToken(val: unknown): string {
  if (val instanceof Date && !isNaN(val.getTime())) {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const dd = String(val.getDate()).padStart(2, '0');
    const mmm = months[val.getMonth()];
    const yyyy = val.getFullYear();
    return `${dd}-${mmm}-${yyyy}`;
  }
  if (typeof val === 'number' && val > 25000 && val < 80000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ];
      const dd = String(parsed.d).padStart(2, '0');
      const mmm = months[parsed.m - 1] || 'Jan';
      return `${dd}-${mmm}-${parsed.y}`;
    }
  }
  return String(val ?? '').trim();
}

function findPaymentsHeaderRow(matrix: unknown[][]): number {
  for (let r = 0; r < Math.min(40, matrix.length); r++) {
    const row = matrix[r] || [];
    const tokens = row.map(normalizeHeaderToken);
    const hasLoanNo = tokens.some(
      (t) => t === 'loan number' || t === 'loan no' || t === 'loannumber'
    );
    const hasClient = tokens.some(
      (t) =>
        t === 'clients name' ||
        t === 'client name' ||
        t === 'employee name' ||
        t === 'name'
    );
    const hasAllocated = tokens.some(
      (t) => t === 'allocated payment' || t === 'allocated'
    );
    const hasPrincipal = tokens.some((t) => t === 'principal');
    if ((hasLoanNo && hasClient) || (hasClient && (hasAllocated || hasPrincipal))) {
      return r;
    }
  }
  return -1;
}

function extractMetaFromAboveHeader(
  matrix: unknown[][],
  headerIdx: number,
  defaultMeta: LoanPaymentsMeta
): LoanPaymentsMeta {
  const meta: LoanPaymentsMeta = { ...defaultMeta };
  for (let r = 0; r < headerIdx; r++) {
    const row = matrix[r] || [];
    for (let c = 0; c < row.length; c++) {
      const label = normalizeHeaderToken(row[c]);
      if (!label) continue;
      // Find next non-empty cell to the right on the same row
      let nextVal = '';
      for (let k = c + 1; k < Math.min(row.length, c + 6); k++) {
        const candidate = String(row[k] ?? '').trim();
        if (candidate) {
          nextVal = candidate;
          break;
        }
      }
      if (!nextVal) continue;
      if (label === 'report date') meta.reportDate = nextVal;
      else if (label === 'user name') meta.userName = nextVal;
      else if (label === 'banks' || label === 'bank') meta.banks = nextVal;
      else if (label === 'branch') meta.branch = nextVal;
      else if (label === 'loan product') meta.loanProduct = nextVal;
      else if (label === 'payment date(from)' || label === 'payment date (from)') {
        meta.paymentDateFrom = nextVal;
      } else if (label === 'payment date(to)' || label === 'payment date (to)') {
        meta.paymentDateTo = nextVal;
      }
    }
  }
  return meta;
}

export function parseLoanPaymentsMatrix(
  matrix: unknown[][],
  sheetName: string,
  existingPayments: LoanPaymentRow[],
  existingIncentives: IncentiveRow[],
  baseMeta: LoanPaymentsMeta = DEFAULT_LOAN_PAYMENTS_META
): ParsedLoanPaymentsResult {
  const headerIdx = findPaymentsHeaderRow(matrix);
  if (headerIdx < 0) {
    throw new Error(
      `لم يتم العثور على أعمدة جدول الدفعات (Loan Number / Client's Name / Allocated Payment) داخل ورقة "${sheetName}".`
    );
  }

  const meta = extractMetaFromAboveHeader(matrix, headerIdx, baseMeta);
  const headers = (matrix[headerIdx] || []).map(normalizeHeaderToken);

  const findCol = (...aliases: string[]): number => {
    for (const a of aliases) {
      const idx = headers.indexOf(a);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const idxBadge = findCol(
    'badge no',
    'badge',
    'badge number',
    'badge_no',
    'badgeno',
    'emp badge',
    'employee badge',
    'employee id'
  );
  const idxLoanNo = findCol('loan number', 'loan no', 'loannumber');
  const idxClientName = findCol('clients name', 'client name', 'employee name', 'name');
  const idxPaymentDate = findCol('payment date', 'paymentdate');
  const idxDueDate = findCol('due date', 'duedate');
  const idxInstallment = findCol('installment number', 'installment no', 'installment');
  const idxAllocated = findCol('allocated payment', 'allocated');
  const idxPrincipal = findCol('principal');
  const idxSource = findCol('source payment');
  const idxOverpayments = findCol('overpayments', 'overpayment');
  const idxInterest = findCol('interest');
  const idxPenalties = findCol('penalties', 'penalty');
  const idxFees = findCol('fees', 'fee');
  const idxLateFeeDue = findCol('late fee due', 'late fee');
  const idxAddInterest = findCol('additional interest');
  const idxMode = findCol('transaction mode', 'mode');
  const idxReceipt = findCol('receipt number', 'receipt no', 'receipt');
  const idxNote = findCol('note', 'notes');
  const idxTxId = findCol('transaction id', 'tx id');
  const idxProvider = findCol('provider info', 'provider');

  if (idxClientName < 0) {
    throw new Error(
      `ورقة "${sheetName}" لا تحتوي على عمود اسم الموظف (Client's Name).`
    );
  }

  // Match and preserve existing records strictly by Badge No (not by name)
  const knownByBadge = new Map<string, { badgeNo: string; displayName?: string }>();

  for (const r of existingPayments) {
    if (!r.badgeNo) continue;
    const bKey = normalizeBadgeKey(r.badgeNo);
    if (bKey && !knownByBadge.has(bKey)) {
      knownByBadge.set(bKey, { badgeNo: r.badgeNo, displayName: r.clientName });
    }
  }
  for (const r of existingIncentives) {
    if (!r.badgeNo) continue;
    const bKey = normalizeBadgeKey(r.badgeNo);
    if (bKey && !knownByBadge.has(bKey)) {
      knownByBadge.set(bKey, { badgeNo: r.badgeNo });
    }
  }

  const rows: LoanPaymentRow[] = [];
  let matchedExistingBadges = 0;
  let newlyBadgedCount = 0;
  let missingBadgeCount = 0;

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const rawLoanNo = idxLoanNo >= 0 ? String(row[idxLoanNo] ?? '').trim() : '';
    const rawName = String(row[idxClientName] ?? '').trim();

    // Detect group header rows inside the sheet (Iraqi Dinar / Employee Repayment \ 111111 IQD)
    const firstNonEmpty = row.find((c) => String(c ?? '').trim() !== '');
    const firstNonEmptyStr = String(firstNonEmpty ?? '').trim();
    if (!rawName && !rawLoanNo) {
      if (/iraqi dinar/i.test(firstNonEmptyStr)) {
        meta.currencyGroup = firstNonEmptyStr;
      } else if (/employee repayment|iqd/i.test(firstNonEmptyStr) && !/^total/i.test(firstNonEmptyStr)) {
        meta.accountGroup = firstNonEmptyStr;
      }
      continue;
    }

    const lowerFirst = firstNonEmptyStr.toLowerCase();
    const lowerName = rawName.toLowerCase();
    const lowerLoan = rawLoanNo.toLowerCase();

    // Skip Total / Subtotal / group rows
    if (
      lowerFirst === 'total' ||
      lowerFirst.startsWith('total (') ||
      lowerFirst.startsWith('total ') ||
      lowerFirst.startsWith('grand total') ||
      lowerName === 'total' ||
      lowerName.startsWith('total ') ||
      lowerLoan === 'total' ||
      lowerLoan.startsWith('total') ||
      (!rawName && rawLoanNo)
    ) {
      continue;
    }

    // Skip repeated table headers on multi-page exports
    if (
      normalizeHeaderToken(rawName) === 'clients name' ||
      normalizeHeaderToken(rawLoanNo) === 'loan number'
    ) {
      continue;
    }

    const explicitBadge = idxBadge >= 0 ? String(row[idxBadge] ?? '').trim() : '';
    const badgeKey = normalizeBadgeKey(explicitBadge);
    const knownHit = badgeKey ? knownByBadge.get(badgeKey) : undefined;

    let badgeNo = '';
    let clientName = rawName;
    if (knownHit) {
      badgeNo = knownHit.badgeNo;
      if (knownHit.displayName) {
        clientName = knownHit.displayName;
      }
      matchedExistingBadges++;
    } else if (explicitBadge) {
      badgeNo = explicitBadge;
      newlyBadgedCount++;
    } else {
      missingBadgeCount++;
      newlyBadgedCount++;
    }

    const paymentDate =
      idxPaymentDate >= 0 ? formatExcelDateToken(row[idxPaymentDate]) : meta.paymentDateFrom;
    const dueDate = idxDueDate >= 0 ? formatExcelDateToken(row[idxDueDate]) : '';
    const installmentNumber =
      idxInstallment >= 0 ? Math.max(1, Math.round(parseFlexibleNumber(row[idxInstallment])) || 1) : 1;

    const allocatedPayment =
      idxAllocated >= 0 ? Math.round(parseFlexibleNumber(row[idxAllocated]) * 100) / 100 : 0;
    const principal =
      idxPrincipal >= 0 ? Math.round(parseFlexibleNumber(row[idxPrincipal]) * 100) / 100 : 0;
    const sourcePayment = idxSource >= 0 ? String(row[idxSource] ?? '').trim() : '';
    const overpayments =
      idxOverpayments >= 0 ? Math.round(parseFlexibleNumber(row[idxOverpayments]) * 100) / 100 : 0;
    const interest =
      idxInterest >= 0 ? Math.round(parseFlexibleNumber(row[idxInterest]) * 100) / 100 : 0;
    const penalties =
      idxPenalties >= 0 ? Math.round(parseFlexibleNumber(row[idxPenalties]) * 100) / 100 : 0;
    const fees = idxFees >= 0 ? Math.round(parseFlexibleNumber(row[idxFees]) * 100) / 100 : 0;
    const lateFeeDue =
      idxLateFeeDue >= 0 ? Math.round(parseFlexibleNumber(row[idxLateFeeDue]) * 100) / 100 : 0;
    const additionalInterest =
      idxAddInterest >= 0 ? String(row[idxAddInterest] ?? '').trim() : '';
    const transactionMode =
      (idxMode >= 0 ? String(row[idxMode] ?? '').trim() : '') || 'Other';
    const receiptNumber = idxReceipt >= 0 ? String(row[idxReceipt] ?? '').trim() : '';
    const note = idxNote >= 0 ? String(row[idxNote] ?? '').trim() : '';
    const transactionId = idxTxId >= 0 ? String(row[idxTxId] ?? '').trim() : '';
    const providerInfo = idxProvider >= 0 ? String(row[idxProvider] ?? '').trim() : '';

    rows.push({
      id: `loan-imp-${r}-${rawLoanNo || rows.length + 1}`,
      badgeNo,
      loanNumber: rawLoanNo,
      clientName,
      paymentDate,
      dueDate,
      installmentNumber,
      allocatedPayment,
      principal,
      sourcePayment,
      overpayments,
      interest,
      penalties,
      fees,
      lateFeeDue,
      additionalInterest,
      transactionMode,
      receiptNumber,
      note,
      transactionId,
      providerInfo,
    });
  }

  if (rows.length === 0) {
    throw new Error(
      `لم يتم العثور على قيود دفعات صالحة داخل ورقة "${sheetName}".`
    );
  }

  return {
    rows,
    meta,
    sheetName,
    matchedExistingBadges,
    newlyBadgedCount,
    missingBadgeCount,
  };
}

export interface AppliedPaymentBadgesResult {
  rows: LoanPaymentRow[];
  matchedExistingBadges: number;
  newlyBadgedCount: number;
  missingBadgeCount: number;
}

/**
 * Applies user-entered Badge Numbers after importing a Loan Payments sheet,
 * comparing strictly by Badge No against baseline records.
 */
export function applyBadgeAssignmentsToLoanPayments(
  currentRows: LoanPaymentRow[],
  badgeMap: Record<string, string>,
  baselinePayments: LoanPaymentRow[],
  baselineIncentives: IncentiveRow[]
): AppliedPaymentBadgesResult {
  const knownByBadge = new Map<string, { badgeNo: string; displayName?: string }>();
  for (const r of baselinePayments) {
    const bKey = normalizeBadgeKey(r.badgeNo);
    if (bKey && !knownByBadge.has(bKey)) {
      knownByBadge.set(bKey, { badgeNo: r.badgeNo, displayName: r.clientName });
    }
  }
  for (const r of baselineIncentives) {
    const bKey = normalizeBadgeKey(r.badgeNo);
    if (bKey && !knownByBadge.has(bKey)) {
      knownByBadge.set(bKey, { badgeNo: r.badgeNo });
    }
  }

  let matchedExistingBadges = 0;
  let newlyBadgedCount = 0;
  let missingBadgeCount = 0;

  const rows = currentRows.map((row) => {
    const assignedRaw =
      row.id in badgeMap ? badgeMap[row.id].trim() : row.badgeNo.trim();
    const bKey = normalizeBadgeKey(assignedRaw);

    if (!bKey) {
      missingBadgeCount++;
      return {
        ...row,
        badgeNo: '',
      };
    }

    const hit = knownByBadge.get(bKey);
    if (hit) {
      matchedExistingBadges++;
      return {
        ...row,
        badgeNo: hit.badgeNo,
        clientName: hit.displayName || row.clientName,
      };
    }

    newlyBadgedCount++;
    return {
      ...row,
      badgeNo: assignedRaw,
    };
  });

  return {
    rows,
    matchedExistingBadges,
    newlyBadgedCount,
    missingBadgeCount,
  };
}

export function applyPermanentDirectoryToPayments(
  result: ParsedLoanPaymentsResult,
  permanentRecords: PermanentBadgeRecord[]
): ParsedLoanPaymentsResult {
  if (!permanentRecords || permanentRecords.length === 0) return result;
  const permLookup = buildPermanentLookup(permanentRecords, 'payments');
  let matchedExistingBadges = 0;
  let newlyBadgedCount = 0;
  let missingBadgeCount = 0;

  const rows = result.rows.map((row) => {
    const permHit = findPermanentMatch(permLookup, row.badgeNo, row.clientName);
    if (permHit) {
      matchedExistingBadges++;
      return {
        ...row,
        badgeNo: permHit.badge_no,
        clientName: permHit.canonical_name,
      };
    }
    if (row.badgeNo && row.badgeNo.trim()) {
      newlyBadgedCount++;
      return row;
    }
    missingBadgeCount++;
    newlyBadgedCount++;
    return row;
  });

  return {
    ...result,
    rows,
    matchedExistingBadges,
    newlyBadgedCount,
    missingBadgeCount,
  };
}

export async function parseLoanPaymentsWorkbook(
  file: File,
  existingPayments: LoanPaymentRow[],
  existingIncentives: IncentiveRow[],
  baseMeta: LoanPaymentsMeta = DEFAULT_LOAN_PAYMENTS_META,
  permanentRecords: PermanentBadgeRecord[] = []
): Promise<ParsedLoanPaymentsResult> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const { parseLoanPaymentsPdfFile } = await import('./loanPaymentsPdfParser');
    const pdfRes = await parseLoanPaymentsPdfFile(
      file,
      existingPayments,
      existingIncentives,
      baseMeta
    );
    return applyPermanentDirectoryToPayments(pdfRes, permanentRecords);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;

  // Prefer "Formated Table" or "List Of Payments" or sheet matching headers; fallback to first sheet
  let chosenSheetName: string | null = null;
  let chosenMatrix: unknown[][] | null = null;

  const preferredOrder = [
    ...sheetNames.filter((n) => /formated|formatted|payment|list/i.test(n)),
    ...sheetNames.filter((n) => !/formated|formatted|payment|list/i.test(n)),
  ];

  for (const name of preferredOrder) {
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: true,
      defval: '',
    });
    if (findPaymentsHeaderRow(matrix) >= 0) {
      chosenSheetName = name;
      chosenMatrix = matrix;
      break;
    }
  }

  if (!chosenSheetName || !chosenMatrix) {
    throw new Error(
      `لم يتم العثور على جدول دفعات السلف (Loan Number / Client's Name / Allocated Payment) في الملف "${file.name}".`
    );
  }

  const excelRes = parseLoanPaymentsMatrix(
    chosenMatrix,
    chosenSheetName,
    existingPayments,
    existingIncentives,
    baseMeta
  );
  return applyPermanentDirectoryToPayments(excelRes, permanentRecords);
}
