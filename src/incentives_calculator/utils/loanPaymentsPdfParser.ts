import { IncentiveRow, LoanPaymentRow, LoanPaymentsMeta } from '../types/incentives';
import { DEFAULT_LOAN_PAYMENTS_META } from '../data/defaultLoanPayments';
import { normalizeArabicNameKey } from './badgeRegistry';
import {
  ParsedLoanPaymentsResult,
  parseLoanPaymentsMatrix,
} from './loanPaymentsParser';

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  cx: number;
}

interface ColAnchor {
  label: string;
  centerX: number;
  minX: number;
  maxX: number;
}

function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/**
 * Normalizes common Crystal Reports / iText Arabic PDF ligature dropouts
 * (e.g. standalone "م" -> "محمد", "المام" -> "الامام", "علء" -> "علاء", "بلل" -> "بلال", "جلل" -> "جلال")
 * when matching against the known employee badge registry or existing roster.
 */
export function normalizePdfArabicFuzzyKey(raw: string): string {
  return normalizeArabicNameKey(raw)
    .replace(/(^|\s)م(?=\s|$)/g, '$1محمد')
    .replace(/(^|\s)عبد\s*ا(?=\s|$)/g, '$1عبد الله')
    .replace(/(^|\s)عبد\s*الله(?=\s|$)/g, '$1عبد الله')
    .replace(/(^|\s)عبد\s*الاله(?=\s|$)/g, '$1عبد الله')
    .replace(/(^|\s)عبد\s*ال/g, '$1عبدال')
    .replace(/لا/g, 'ل')
    .replace(/\s+/g, ' ')
    .trim();
}

function joinCellItems(items: PdfTextItem[]): string {
  if (items.length === 0) return '';
  // Group vertically into lines within 4.5pt
  const lines: PdfTextItem[][] = [];
  const sortedY = [...items].sort((a, b) => b.y - a.y);
  for (const it of sortedY) {
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine[0].y - it.y) <= 4.5) {
      lastLine.push(it);
    } else {
      lines.push([it]);
    }
  }

  return lines
    .map((line) => {
      const lineIsArabic = line.some((it) => hasArabic(it.str));
      const ordered = [...line].sort((a, b) =>
        lineIsArabic ? b.x - a.x : a.x - b.x
      );
      return ordered
        .map((it) => it.str.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    })
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function groupItemsByYBands(items: PdfTextItem[], tolerance = 4.2): PdfTextItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y);
  const bands: PdfTextItem[][] = [];
  for (const it of sorted) {
    const cur = bands[bands.length - 1];
    if (cur && Math.abs(cur[0].y - it.y) <= tolerance) {
      cur.push(it);
    } else {
      bands.push([it]);
    }
  }
  return bands;
}

function buildColumnAnchors(headerItems: PdfTextItem[]): ColAnchor[] {
  // Cluster header items horizontally if their x-spans overlap or centers are within 20pt
  const sorted = [...headerItems].sort((a, b) => a.x - b.x);
  const clusters: PdfTextItem[][] = [];
  for (const it of sorted) {
    let matchedCluster: PdfTextItem[] | null = null;
    for (const cl of clusters) {
      const clMinX = Math.min(...cl.map((c) => c.x));
      const clMaxX = Math.max(...cl.map((c) => c.x + c.w));
      const clCenter = (clMinX + clMaxX) / 2;
      const itMaxX = it.x + it.w;
      const overlaps = it.x <= clMaxX + 4 && itMaxX >= clMinX - 4;
      const closeCenter = Math.abs(it.cx - clCenter) <= 18;
      if (overlaps || closeCenter) {
        matchedCluster = cl;
        break;
      }
    }
    if (matchedCluster) {
      matchedCluster.push(it);
    } else {
      clusters.push([it]);
    }
  }

  return clusters
    .map((cl) => {
      const minX = Math.min(...cl.map((c) => c.x));
      const maxX = Math.max(...cl.map((c) => c.x + c.w));
      // Sort top-to-bottom within header cluster so "Installment\nNumber" stays in order
      const byLine = [...cl].sort((a, b) =>
        Math.abs(b.y - a.y) > 3 ? b.y - a.y : a.x - b.x
      );
      const label = byLine
        .map((c) => c.str.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      return {
        label,
        centerX: (minX + maxX) / 2,
        minX,
        maxX,
      };
    })
    .sort((a, b) => a.centerX - b.centerX);
}

function extractMatrixFromPdfPages(pagesItems: PdfTextItem[][]): string[][] {
  const matrix: string[][] = [];
  let canonicalHeaders: string[] | null = null;
  let globalAnchors: ColAnchor[] | null = null;

  for (let pIdx = 0; pIdx < pagesItems.length; pIdx++) {
    const items = pagesItems[pIdx];
    if (items.length === 0) continue;

    // Find the "Loan Number" + "Client's Name" header band on this page
    const loanHdr = items.find((it) =>
      /^loan\s*number$/i.test(it.str.trim())
    );
    const clientHdr = items.find((it) =>
      /^client['’`]?s?\s*name$/i.test(it.str.trim())
    );

    let headerTopY = -1;
    let pageAnchors: ColAnchor[] | null = null;

    if (loanHdr || clientHdr) {
      const refY = (loanHdr || clientHdr)!.y;
      headerTopY = refY + 4.5;
      const headerBottomY = refY - 13;
      const headerItems = items.filter(
        (it) => it.y <= headerTopY && it.y >= headerBottomY
      );
      pageAnchors = buildColumnAnchors(headerItems);

      // Extract metadata above the header on page 1
      if (pIdx === 0) {
        const metaItems = items.filter((it) => it.y > headerTopY);
        const metaBands = groupItemsByYBands(metaItems, 6);
        for (const band of metaBands) {
          const ordered = [...band].sort((a, b) => a.x - b.x);
          const lineTexts = ordered.map((it) => it.str.trim()).filter(Boolean);
          if (lineTexts.length > 0) {
            matrix.push(lineTexts);
          }
        }
      }

      if (!canonicalHeaders) {
        // Add "#" leftmost column if first anchor is Loan Number or Badge No
        const hasIndexCol = pageAnchors.some((a) => a.label === '#');
        if (!hasIndexCol && pageAnchors.length > 0 && pageAnchors[0].minX > 20) {
          pageAnchors = [
            { label: '#', centerX: 12, minX: 0, maxX: pageAnchors[0].minX - 4 },
            ...pageAnchors,
          ];
        }
        globalAnchors = pageAnchors;
        canonicalHeaders = pageAnchors.map((a) => a.label);
        matrix.push(canonicalHeaders);
      } else if (globalAnchors && pageAnchors.length >= canonicalHeaders.length - 2) {
        globalAnchors = pageAnchors;
      }
    }

    const anchors = pageAnchors || globalAnchors;
    if (!anchors || anchors.length === 0) continue;

    // Ensure '#' column is present on pages 2..N if globalAnchors has '#'
    let activeAnchors = anchors;
    if (
      canonicalHeaders &&
      canonicalHeaders[0] === '#' &&
      activeAnchors[0]?.label !== '#'
    ) {
      activeAnchors = [
        { label: '#', centerX: 12, minX: 0, maxX: activeAnchors[0].minX - 4 },
        ...activeAnchors,
      ];
    }

    // Compute midpoint boundaries between adjacent columns
    const colBounds: number[] = [];
    for (let j = 0; j < activeAnchors.length - 1; j++) {
      colBounds.push((activeAnchors[j].centerX + activeAnchors[j + 1].centerX) / 2);
    }

    const assignCol = (it: PdfTextItem): number => {
      for (let j = 0; j < colBounds.length; j++) {
        if (it.cx < colBounds[j]) return j;
      }
      return activeAnchors.length - 1;
    };

    const clientColIdx = activeAnchors.findIndex((a) =>
      /client|employee|name/i.test(a.label)
    );
    const loanColIdx = activeAnchors.findIndex((a) =>
      /loan\s*(number|no)/i.test(a.label)
    );

    // Filter items below the table header and above the page footer number (y > 55)
    const bodyItems = items.filter((it) => {
      if (headerTopY >= 0 && it.y >= headerTopY - 17) return false;
      // Exclude bottom-right standalone page numbers (e.g. "1", "2" at y < 55)
      if (it.y < 55 && /^\d+$/.test(it.str.trim()) && it.x > 700) return false;
      return true;
    });

    const bands = groupItemsByYBands(bodyItems, 4.2);
    let lastDataBandY: number | null = null;
    let lastDataRowRef: string[] | null = null;

    for (const band of bands) {
      const bandY = band[0].y;
      const cellsByCol: PdfTextItem[][] = Array.from(
        { length: activeAnchors.length },
        () => []
      );
      for (const it of band) {
        const colIdx = assignCol(it);
        cellsByCol[colIdx].push(it);
      }

      const rowVals = cellsByCol.map((cellItems) => joinCellItems(cellItems));
      const nonEmptyIndices = rowVals
        .map((v, i) => (v ? i : -1))
        .filter((i) => i >= 0);
      if (nonEmptyIndices.length === 0) continue;

      // Detect wrapped Client's Name continuation line (only clientColIdx populated, within 14pt below previous data row)
      if (
        nonEmptyIndices.length === 1 &&
        nonEmptyIndices[0] === clientColIdx &&
        lastDataRowRef &&
        lastDataBandY !== null &&
        lastDataBandY - bandY > 4 &&
        lastDataBandY - bandY <= 14
      ) {
        lastDataRowRef[clientColIdx] =
          `${lastDataRowRef[clientColIdx]} ${rowVals[clientColIdx]}`.trim();
        continue;
      }

      // Detect Group headers or Total rows
      const fullLineText = rowVals.filter(Boolean).join(' ');
      if (/^iraqi dinar$/i.test(fullLineText.trim())) {
        matrix.push(['Iraqi Dinar']);
        lastDataRowRef = null;
        continue;
      }
      if (/employee repayment\s*\\/i.test(fullLineText) && !/^total/i.test(fullLineText)) {
        matrix.push([fullLineText.trim()]);
        lastDataRowRef = null;
        continue;
      }
      if (/^total\b/i.test(fullLineText.trim()) || (loanColIdx >= 0 && /^total\b/i.test(rowVals[loanColIdx]))) {
        matrix.push(['Total']);
        lastDataRowRef = null;
        continue;
      }

      // Skip standalone gray subtotal band on the last page (no loan number & no client name, numbers only)
      const hasLoan = loanColIdx >= 0 && Boolean(rowVals[loanColIdx]);
      const hasClient = clientColIdx >= 0 && Boolean(rowVals[clientColIdx]);
      if (!hasLoan && !hasClient) {
        lastDataRowRef = null;
        continue;
      }

      matrix.push(rowVals);
      lastDataRowRef = rowVals;
      lastDataBandY = bandY;
    }
  }

  return matrix;
}

export async function parseLoanPaymentsPdfBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  existingPayments: LoanPaymentRow[],
  existingIncentives: IncentiveRow[],
  baseMeta: LoanPaymentsMeta = DEFAULT_LOAN_PAYMENTS_META
): Promise<ParsedLoanPaymentsResult> {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  const pdfjs = isBrowser
    ? await import('pdfjs-dist')
    : await import('pdfjs-dist/legacy/build/pdf.mjs');

  if (isBrowser && pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }

  const data =
    buffer instanceof Uint8Array && buffer.constructor === Uint8Array
      ? buffer
      : new Uint8Array(buffer);
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;

  const pagesItems: PdfTextItem[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items: PdfTextItem[] = [];
    for (const raw of tc.items) {
      if (!('str' in raw)) continue;
      const text = raw.str;
      if (!text || !text.trim()) continue;
      const x = raw.transform[4];
      const y = raw.transform[5];
      const w = raw.width || 0;
      items.push({
        str: text,
        x,
        y,
        w,
        cx: x + w / 2,
      });
    }
    pagesItems.push(items);
  }

  const matrix = extractMatrixFromPdfPages(pagesItems);
  if (matrix.length === 0) {
    throw new Error(`لم يتم العثور على بيانات جدول الدفعات داخل ملف PDF "${fileName}".`);
  }

  // Clean obvious Crystal Reports PDF Arabic ligature dropouts for readability
  // without performing any name-based badge/row matching.
  const headerIdx = matrix.findIndex((row) =>
    row.some((c) => /client['’`]?s?\s*name/i.test(c))
  );
  if (headerIdx >= 0) {
    const cIdx = matrix[headerIdx].findIndex((c) =>
      /client['’`]?s?\s*name/i.test(c)
    );
    if (cIdx >= 0) {
      for (let r = headerIdx + 1; r < matrix.length; r++) {
        const rawCell = matrix[r][cIdx];
        if (!rawCell) continue;
        matrix[r][cIdx] = rawCell
          .replace(/(^|\s)م(?=\s|$)/g, '$1محمد')
          .replace(/(^|\s)عبد\s+ا(?=\s|$)/g, '$1عبد الله')
          .replace(/عبدا(?=\s|$)/g, 'عبدالله')
          .replace(/(^|\s)المام(?=\s|$)/g, '$1الامام')
          .replace(/(^|\s)المير(?=\s|$)/g, '$1الامير')
          .replace(/(^|\s)عبدالمير(?=\s|$)/g, '$1عبدالامير')
          .replace(/(^|\s)علء(?=\s|$)/g, '$1علاء')
          .replace(/(^|\s)بلل(?=\s|$)/g, '$1بلال')
          .replace(/(^|\s)جلل(?=\s|$)/g, '$1جلال')
          .replace(/(^|\s)صلح(?=\s|$)/g, '$1صلاح')
          .replace(/(^|\s)سلم(?=\s|$)/g, '$1سلام')
          .replace(/(^|\s)لزم(?=\s|$)/g, '$1لازم')
          .replace(/(^|\s)جلوي(?=\s|$)/g, '$1جلاوي')
          .replace(/\s+/g, ' ')
          .trim();
      }
    }
  }

  return parseLoanPaymentsMatrix(
    matrix,
    fileName,
    existingPayments,
    existingIncentives,
    baseMeta
  );
}

export async function parseLoanPaymentsPdfFile(
  file: File,
  existingPayments: LoanPaymentRow[],
  existingIncentives: IncentiveRow[],
  baseMeta: LoanPaymentsMeta = DEFAULT_LOAN_PAYMENTS_META
): Promise<ParsedLoanPaymentsResult> {
  const buffer = await file.arrayBuffer();
  return parseLoanPaymentsPdfBuffer(
    buffer,
    file.name,
    existingPayments,
    existingIncentives,
    baseMeta
  );
}
