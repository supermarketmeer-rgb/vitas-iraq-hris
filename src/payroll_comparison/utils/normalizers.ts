import * as XLSX from 'xlsx';
import type { FieldDataType, NormalizedCellValue, RawCellValue } from '../types/payroll';

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

const INVISIBLE_CHARS_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/** Replace Arabic-Indic / Persian digits with ASCII digits and strip invisible bidi chars. */
export function normalizeDigitsAndChars(input: string): string {
  return input
    .replace(INVISIBLE_CHARS_RE, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch)
    .replace(/\u2212|\u2013/g, '-') // unicode minus / en-dash
    .replace(/٬/g, ',') // Arabic thousands separator
    .replace(/٫/g, '.'); // Arabic decimal separator
}

/** Trim leading/trailing whitespace and collapse repeated internal spaces. */
export function cleanText(input: unknown): string {
  if (input === null || input === undefined) return '';
  const str = normalizeDigitsAndChars(String(input));
  return str.replace(/\s+/g, ' ').trim();
}

/** Normalize header label for fuzzy matching. */
export function normalizeHeaderName(input: string): string {
  return cleanText(input)
    .toLowerCase()
    .replace(/[._\-/\\():]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Canonicalize Employee ID for reliable key matching. */
export function canonicalizeEmployeeId(
  rawCell: RawCellValue | undefined,
  normalizeLeadingZeros: boolean,
): string {
  if (!rawCell || rawCell.isBlank) return '';

  let str = '';
  if (typeof rawCell.raw === 'number' && Number.isFinite(rawCell.raw)) {
    // Handle exact integers stored as floats like 1001.0
    if (Number.isInteger(rawCell.raw)) {
      str = String(rawCell.raw);
    } else {
      str = String(rawCell.raw);
    }
  } else {
    str = cleanText(rawCell.raw ?? rawCell.formatted);
  }

  str = normalizeDigitsAndChars(str).replace(/\s+/g, ' ').trim();
  if (!str) return '';

  // Remove trailing ".0" / ".00" if strictly numeric string
  if (/^\d+\.0+$/.test(str)) {
    str = str.replace(/\.0+$/, '');
  }

  // Strip commas in numeric-looking IDs (e.g. Excel formatted ID "1,001")
  if (/^\d{1,3}(,\d{3})+$/.test(str)) {
    str = str.replace(/,/g, '');
  }

  // Normalize leading zeros only for pure digits if enabled
  if (normalizeLeadingZeros && /^0+\d+$/.test(str)) {
    str = str.replace(/^0+/, '') || '0';
  }

  return str.toUpperCase();
}

/** Parse numeric string accurately handling commas, currency symbols, accounting parens, etc. */
export function parseNumberValue(raw: unknown, formatted?: string): number | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    return Object.is(raw, -0) ? 0 : raw;
  }

  const candidate = normalizeDigitsAndChars(String(raw ?? formatted ?? '')).trim();
  if (!candidate) return null;

  // Reject pure date-like strings from accidentally parsing as numbers
  if (/^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}$/.test(candidate)) {
    return null;
  }

  let working = candidate;

  // Check accounting parentheses: (1,250.50) => -1250.50
  let isNegative = false;
  if (/^\(.*\)$/.test(working)) {
    isNegative = true;
    working = working.slice(1, -1).trim();
  }

  // Remove common currency codes and symbols (English & Arabic)
  working = working
    .replace(
      /(?:USD|EUR|GBP|SAR|AED|QAR|KWD|BHD|OMR|JOD|EGP|IQD|LYD|MAD|TND|TRY|ر\.س\.?|د\.إ\.?|د\.ع\.?|ج\.م\.?|د\.ك\.?|د\.ب\.?|ر\.ع\.?|ر\.ق\.?|د\.أ\.?|ل\.ل\.?|[$€£¥₹])/gi,
      '',
    )
    .replace(/\s+/g, '')
    .trim();

  if (!working) return null;

  // Trailing minus: 500- => -500
  if (working.endsWith('-') && !working.startsWith('-')) {
    isNegative = true;
    working = working.slice(0, -1);
  } else if (working.startsWith('-')) {
    isNegative = !isNegative;
    working = working.slice(1);
  } else if (working.startsWith('+')) {
    working = working.slice(1);
  }

  // Percentage sign
  let isPercent = false;
  if (working.endsWith('%')) {
    isPercent = true;
    working = working.slice(0, -1);
  }

  // Must now contain only digits, dots, commas, and optional scientific notation
  if (!/^\d[\d.,]*(?:e[+-]?\d+)?$/i.test(working)) {
    return null;
  }

  const lastComma = working.lastIndexOf(',');
  const lastDot = working.lastIndexOf('.');

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // European format: 1.250,50
      working = working.replace(/\./g, '').replace(',', '.');
    } else {
      // Standard format: 1,250.50
      working = working.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const parts = working.split(',');
    if (parts.length > 2) {
      // Multiple commas: thousands separators (1,250,000)
      working = working.replace(/,/g, '');
    } else {
      const decimals = parts[1];
      if (decimals.length === 3 && parts[0].length >= 1) {
        // Likely thousands separator: 750,000 or 1,250
        working = working.replace(/,/g, '');
      } else {
        // Likely decimal comma: 1250,50
        working = working.replace(',', '.');
      }
    }
  } else if (lastDot !== -1) {
    const dotParts = working.split('.');
    if (dotParts.length > 2 && dotParts.slice(1).every((p) => p.length === 3)) {
      // Multiple dots as thousands separators: 1.000.000
      working = working.replace(/\./g, '');
    }
  }

  const parsed = Number(working);
  if (!Number.isFinite(parsed)) return null;

  let finalValue = isNegative ? -parsed : parsed;
  if (isPercent) finalValue = finalValue / 100;
  return Object.is(finalValue, -0) ? 0 : finalValue;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Check if an Excel number format string represents a date. */
export function isDateNumberFormat(numFmt?: string): boolean {
  if (!numFmt) return false;
  const cleaned = numFmt
    .replace(/"[^"]*"/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .toLowerCase();
  return /[dmy]/.test(cleaned) && !/[#0]\.[0]+%/.test(cleaned);
}

/** Parse a date value from Date object, Excel serial number, or date string into YYYY-MM-DD. */
export function parseDateToISO(
  raw: unknown,
  formatted?: string,
  hintIsDate = false,
): string | null {
  if (raw === null || raw === undefined) return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    // Use local date parts when parsed by SheetJS (avoid UTC shift)
    const y = raw.getFullYear();
    const m = raw.getMonth() + 1;
    const d = raw.getDate();
    if (isValidCalendarDate(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
    return null;
  }

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (hintIsDate && raw >= 1 && raw <= 109574) {
      const parsed = XLSX.SSF.parse_date_code(raw);
      if (parsed && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
        return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
      }
    }
    // Also try formatted text if available
    if (formatted) {
      return parseDateString(formatted);
    }
    return null;
  }

  return parseDateString(String(raw));
}

function parseDateString(input: string): string | null {
  const s = normalizeDigitsAndChars(input).trim();
  if (!s) return null;

  // ISO format: YYYY-MM-DD or YYYY/MM/DD (with optional time)
  let match = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or MM/DD/YYYY
  match = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\s.*)?$/);
  if (match) {
    const a = Number(match[1]);
    const b = Number(match[2]);
    let y = Number(match[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;

    // Prefer DD/MM/YYYY (standard across MENA/Europe payrolls) unless b > 12
    if (a > 12 && b <= 12 && isValidCalendarDate(y, b, a)) {
      return `${y}-${pad2(b)}-${pad2(a)}`;
    }
    if (b > 12 && a <= 12 && isValidCalendarDate(y, a, b)) {
      return `${y}-${pad2(a)}-${pad2(b)}`;
    }
    if (isValidCalendarDate(y, b, a)) {
      return `${y}-${pad2(b)}-${pad2(a)}`;
    }
  }

  // Named month strings like "15 Jan 2026" or "January 15, 2026"
  if (/[a-zA-Z]{3,}/.test(s)) {
    const dt = new Date(s);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = dt.getMonth() + 1;
      const d = dt.getDate();
      if (isValidCalendarDate(y, m, d)) {
        return `${y}-${pad2(m)}-${pad2(d)}`;
      }
    }
  }

  return null;
}

/** Round to eliminate IEEE 754 floating-point noise like 0.30000000000000004. */
export function roundFloat(val: number, decimals = 6): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((val + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** Normalize a raw Excel cell according to the expected column data type. */
export function normalizeCellValue(
  rawCell: RawCellValue | undefined,
  expectedType: FieldDataType,
): NormalizedCellValue {
  if (!rawCell || rawCell.isBlank) {
    return {
      isBlank: true,
      kind: 'blank',
      numberValue: null,
      dateISO: null,
      textValue: '',
      displayValue: '',
      originalFormatted: '',
    };
  }

  const orig = cleanText(rawCell.formatted || rawCell.raw);
  const cleanedRawText = cleanText(rawCell.raw ?? rawCell.formatted);

  if (expectedType === 'number') {
    const num = parseNumberValue(rawCell.raw, rawCell.formatted);
    if (num !== null) {
      const safe = roundFloat(num, 6);
      return {
        isBlank: false,
        kind: 'number',
        numberValue: safe,
        dateISO: null,
        textValue: String(safe),
        displayValue: formatNumber(safe),
        originalFormatted: orig,
      };
    }
    // Non-numeric text inside numeric column -> keep as text so it flags type mismatch!
    return {
      isBlank: false,
      kind: 'text',
      numberValue: null,
      dateISO: null,
      textValue: cleanedRawText,
      displayValue: cleanedRawText,
      originalFormatted: orig,
    };
  }

  if (expectedType === 'date') {
    const hintIsDate = isDateNumberFormat(rawCell.numFmt) || expectedType === 'date';
    const iso = parseDateToISO(rawCell.raw, rawCell.formatted, hintIsDate);
    if (iso) {
      return {
        isBlank: false,
        kind: 'date',
        numberValue: null,
        dateISO: iso,
        textValue: iso,
        displayValue: iso,
        originalFormatted: orig,
      };
    }
    return {
      isBlank: false,
      kind: 'text',
      numberValue: null,
      dateISO: null,
      textValue: cleanedRawText,
      displayValue: cleanedRawText,
      originalFormatted: orig,
    };
  }

  // Text column: still check if it's a date formatted differently? No, keep trimmed text!
  return {
    isBlank: false,
    kind: 'text',
    numberValue: null,
    dateISO: null,
    textValue: cleanedRawText,
    displayValue: cleanedRawText,
    originalFormatted: orig,
  };
}

/** Format numbers cleanly with thousands separators and minimal decimal digits. */
export function formatNumber(val: number | null | undefined, maxDecimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const clean = Math.abs(val) < 1e-9 ? 0 : val;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(clean);
}

/** Format signed difference with explicit + or − sign. */
export function formatSignedNumber(val: number | null | undefined, maxDecimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const clean = Math.abs(val) < 1e-9 ? 0 : val;
  if (clean === 0) return '0';
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(Math.abs(clean));
  return clean > 0 ? `+${formatted}` : `−${formatted}`;
}
