import * as XLSX from 'xlsx';
import type {
  ColumnInfo,
  FieldDataType,
  ParsedRecord,
  ParsedSheet,
  RawCellValue,
  UploadedPayrollFile,
} from '../types/payroll';
import {
  cleanText,
  isDateNumberFormat,
  normalizeHeaderName,
  parseDateToISO,
  parseNumberValue,
} from './normalizers';

const KNOWN_HEADER_KEYWORDS = [
  'id', 'emp', 'no', 'code', 'badge', 'name', 'salary', 'basic', 'allowance',
  'incentive', 'bonus', 'transport', 'deduction', 'net', 'gross', 'pay', 'tax',
  'housing', 'medical', 'overtime', 'dept', 'department', 'date', 'hire', 'iban',
  'رقم', 'كود', 'اسم', 'موظف', 'راتب', 'اساسي', 'أساسي', 'بدل', 'بدلات',
  'حوافز', 'حافز', 'مكاف', 'نقل', 'مواصلات', 'استقطاع', 'خصم', 'خصومات',
  'صافي', 'اجمالي', 'إجمالي', 'قسم', 'إدارة', 'تاريخ', 'وظيفة', 'مسما',
];

function isCellValueBlank(cell: XLSX.CellObject | undefined): boolean {
  if (!cell) return true;
  if (cell.t === 'z') return true;
  if (cell.v === null || cell.v === undefined) return true;
  if (typeof cell.v === 'string' && cleanText(cell.v) === '') return true;
  return false;
}

function buildRawCell(cell: XLSX.CellObject | undefined): RawCellValue {
  if (!cell || isCellValueBlank(cell)) {
    return {
      raw: null,
      formatted: '',
      isBlank: true,
      isFormulaError: false,
      cellType: cell?.t,
      numFmt: typeof cell?.z === 'string' ? cell.z : undefined,
    };
  }

  const isFormulaError = cell.t === 'e';
  const formatted = cell.w !== undefined ? cleanText(cell.w) : cleanText(cell.v);

  return {
    raw: cell.v,
    formatted,
    isBlank: false,
    isFormulaError,
    cellType: cell.t,
    numFmt: typeof cell.z === 'string' ? cell.z : undefined,
  };
}

/** Auto-detect the most likely header row within the first 15 rows. */
export function detectHeaderRow(ws: XLSX.WorkSheet): number {
  if (!ws['!ref']) return 0;
  const range = XLSX.utils.decode_range(ws['!ref']);
  const maxScan = Math.min(range.e.r, range.s.r + 14);

  let bestRow = range.s.r;
  let bestScore = -1;

  for (let r = range.s.r; r <= maxScan; r++) {
    let nonEmpty = 0;
    let textCount = 0;
    let keywordHits = 0;

    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
      if (isCellValueBlank(cell)) continue;
      nonEmpty++;
      const str = cleanText(cell?.w ?? cell?.v).toLowerCase();
      if (cell?.t === 's' || (typeof cell?.v === 'string' && parseNumberValue(str) === null)) {
        textCount++;
      }
      if (KNOWN_HEADER_KEYWORDS.some((kw) => str.includes(kw))) {
        keywordHits++;
      }
    }

    // Ignore empty or single-cell title banner rows
    if (nonEmpty < 2) continue;

    const score = textCount * 2 + keywordHits * 4 + nonEmpty;
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
    }
  }

  return bestRow - range.s.r;
}

/** Infer whether a column holds numbers, dates, or text from sample records. */
function inferColumnType(header: string, samples: RawCellValue[]): FieldDataType {
  const norm = normalizeHeaderName(header);

  // Explicit ID / Name / Department / Text hints
  if (
    /(?:^|\s)(id|no|num|code|badge|iban|account|bank|phone|mobile|email|name|dept|department|title|position|role|branch|location|رقم|كود|هوية|اسم|إدارة|قسم|فرع|وظيفة|حساب|ايبان|آيبان|هاتف|جوال|ملاحظ)/.test(
      norm,
    ) &&
    !/(salary|basic|allowance|incentive|bonus|transport|deduction|net|gross|pay|tax|amount|total|راتب|بدل|حافز|حوافز|مكاف|نقل|مواصلات|خصم|استقطاع|صافي|إجمالي|اجمالي|مبلغ)/.test(
      norm,
    )
  ) {
    return 'text';
  }

  const nonBlank = samples.filter((s) => !s.isBlank);
  if (nonBlank.length === 0) {
    // Fall back to header name clues
    if (
      /(salary|basic|allowance|incentive|bonus|transport|deduction|net|gross|pay|tax|housing|medical|overtime|loan|راتب|أساسي|اساسي|بدل|حوافز|حافز|مكاف|نقل|مواصلات|استقطاع|خصم|حسم|صافي|إجمالي|اجمالي|مبلغ|ساعات|إضافي|اضافي|سلفة|قرض|تأمين|تامين|ضريب)/.test(
        norm,
      )
    ) {
      return 'number';
    }
    if (/(date|dob|hire|join|start|end|تاريخ|تعيين|ميلاد|انتهاء)/.test(norm)) {
      return 'date';
    }
    return 'text';
  }

  let dateHits = 0;
  let numHits = 0;
  const headerLooksDate = /(date|dob|hire|join|تاريخ|تعيين|ميلاد)/.test(norm);

  for (const s of nonBlank) {
    if (
      s.raw instanceof Date ||
      isDateNumberFormat(s.numFmt) ||
      (headerLooksDate && parseDateToISO(s.raw, s.formatted, true) !== null)
    ) {
      dateHits++;
      continue;
    }
    if (!headerLooksDate && parseDateToISO(s.raw, s.formatted, false) !== null) {
      // Only treat as date if string explicitly looks like a date
      if (typeof s.raw === 'string' && /[-/.]/.test(s.raw)) {
        dateHits++;
        continue;
      }
    }
    if (parseNumberValue(s.raw, s.formatted) !== null) {
      numHits++;
    }
  }

  const total = nonBlank.length;
  if (dateHits / total >= 0.7) return 'date';
  if (numHits / total >= 0.7) return 'number';
  return 'text';
}

/** Parse a specific worksheet & header row from a workbook buffer WITHOUT mutating it. */
export function parseSheetFromBuffer(
  buffer: ArrayBuffer,
  sheetName: string,
  overrideHeaderRowIndex?: number,
): ParsedSheet {
  // Always read from a copied Uint8Array view so the original buffer stays untouched
  const wb = XLSX.read(new Uint8Array(buffer.slice(0)), {
    type: 'array',
    cellDates: true,
    cellNF: true,
    cellStyles: false,
    raw: true,
  });

  const ws = wb.Sheets[sheetName];
  if (!ws || !ws['!ref']) {
    return {
      name: sheetName,
      totalRows: 0,
      headerRowIndex: 0,
      rawRows: [],
      rawFormattedRows: [],
      columns: [],
      records: [],
    };
  }

  const range = XLSX.utils.decode_range(ws['!ref']);
  const detectedOffset = detectHeaderRow(ws);
  const headerOffset =
    overrideHeaderRowIndex !== undefined
      ? Math.max(0, Math.min(overrideHeaderRowIndex, range.e.r - range.s.r))
      : detectedOffset;
  const headerAbsRow = range.s.r + headerOffset;

  // Build preview rows (first 15 rows) for manual header picker
  const rawRows: unknown[][] = [];
  const rawFormattedRows: string[][] = [];
  const previewEnd = Math.min(range.e.r, range.s.r + 14);
  for (let r = range.s.r; r <= previewEnd; r++) {
    const rowRaw: unknown[] = [];
    const rowFmt: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
      const rc = buildRawCell(cell);
      rowRaw.push(rc.raw);
      rowFmt.push(rc.formatted);
    }
    rawRows.push(rowRaw);
    rawFormattedRows.push(rowFmt);
  }

  // Extract headers (keep track of non-empty columns and ensure unique header names)
  const rawHeaders: { colAbsIndex: number; colIdx: number; header: string }[] = [];
  const seenHeaders = new Map<string, number>();

  for (let c = range.s.c; c <= range.e.c; c++) {
    const colIdx = c - range.s.c;
    const cell = ws[XLSX.utils.encode_cell({ r: headerAbsRow, c })] as XLSX.CellObject | undefined;
    let h = cleanText(cell?.w ?? cell?.v);

    // Check if column has any data below header even if header is blank
    let hasDataBelow = false;
    if (!h) {
      for (let r = headerAbsRow + 1; r <= range.e.r; r++) {
        const dc = ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
        if (!isCellValueBlank(dc)) {
          hasDataBelow = true;
          break;
        }
      }
      if (!hasDataBelow) continue;
      h = `Column ${colIdx + 1}`;
    }

    const baseKey = h.toLowerCase();
    const count = (seenHeaders.get(baseKey) ?? 0) + 1;
    seenHeaders.set(baseKey, count);
    const uniqueHeader = count > 1 ? `${h} (${count})` : h;

    rawHeaders.push({ colAbsIndex: c, colIdx, header: uniqueHeader });
  }

  // Extract records below header row, skipping completely blank rows
  const records: ParsedRecord[] = [];
  for (let r = headerAbsRow + 1; r <= range.e.r; r++) {
    let rowHasValue = false;
    const cells: Record<number, RawCellValue> = {};

    for (const { colAbsIndex, colIdx } of rawHeaders) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: colAbsIndex })] as
        | XLSX.CellObject
        | undefined;
      const rc = buildRawCell(cell);
      cells[colIdx] = rc;
      if (!rc.isBlank) rowHasValue = true;
    }

    if (rowHasValue) {
      records.push({
        excelRowNumber: r + 1, // 1-based Excel row number
        cells,
      });
    }
  }

  // Build ColumnInfo with inferred data types & sample values
  const columns: ColumnInfo[] = rawHeaders.map(({ colIdx, header }) => {
    const colCells = records.map((rec) => rec.cells[colIdx]).filter(Boolean);
    const nonBlank = colCells.filter((c) => !c.isBlank);
    const samples = nonBlank.slice(0, 4).map((c) => c.formatted || cleanText(c.raw));
    return {
      index: colIdx,
      header,
      normalizedHeader: normalizeHeaderName(header),
      inferredType: inferColumnType(header, colCells),
      sampleValues: samples,
      nonEmptyCount: nonBlank.length,
    };
  });

  return {
    name: sheetName,
    totalRows: records.length,
    headerRowIndex: headerOffset,
    rawRows,
    rawFormattedRows,
    columns,
    records,
  };
}

/** Read an uploaded File object (.xlsx / .xls) into an UploadedPayrollFile. */
export async function readPayrollFile(
  file: File,
  role: 'manual' | 'hr',
): Promise<UploadedPayrollFile> {
  const buffer = await file.arrayBuffer();
  return buildUploadedFileFromBuffer(buffer, file.name, file.size, role);
}

/** Build an UploadedPayrollFile directly from an ArrayBuffer (used by samples & tests too). */
export function buildUploadedFileFromBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  fileSize: number,
  role: 'manual' | 'hr',
  preferredSheet?: string,
): UploadedPayrollFile {
  const wb = XLSX.read(new Uint8Array(buffer.slice(0)), {
    type: 'array',
    bookSheets: true,
  });

  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('Workbook contains no worksheets.');
  }

  const selectedSheet =
    preferredSheet && wb.SheetNames.includes(preferredSheet)
      ? preferredSheet
      : wb.SheetNames[0];

  const parsedSheet = parseSheetFromBuffer(buffer, selectedSheet);

  return {
    id: role,
    fileName,
    fileSize,
    buffer,
    sheetNames: [...wb.SheetNames],
    selectedSheet,
    headerRowIndex: parsedSheet.headerRowIndex,
    parsedSheet,
    uploadedAt: new Date(),
  };
}
