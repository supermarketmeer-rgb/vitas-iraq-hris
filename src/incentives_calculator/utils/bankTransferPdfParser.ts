import { Employee } from '../../types';
import { normalizeArabicNameKey } from './badgeRegistry';
import { normalizePdfArabicFuzzyKey } from './loanPaymentsPdfParser';
import type { BankTransferRow } from '../components/BankTransferIncentivesView';

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  cx: number;
}

function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function cleanCrystalReportsArabic(raw: string): string {
  return raw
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

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = tmp;
    }
  }
  return dp[n];
}

function tokenSimilarityScore(queryNorm: string, targetNorm: string): number {
  if (!queryNorm || !targetNorm) return 0;
  if (queryNorm === targetNorm) return 1;

  const qTokens = queryNorm.split(' ').filter(Boolean);
  const tTokens = targetNorm.split(' ').filter(Boolean);
  if (qTokens.length === 0 || tTokens.length === 0) return 0;

  let matched = 0;
  for (const qt of qTokens) {
    let bestToken = 0;
    for (const tt of tTokens) {
      if (qt === tt) {
        bestToken = 1;
        break;
      }
      const dist = levenshtein(qt, tt);
      const maxLen = Math.max(qt.length, tt.length);
      if (maxLen >= 3 && dist <= 1) {
        bestToken = Math.max(bestToken, 0.85);
      } else if (maxLen >= 5 && dist <= 2) {
        bestToken = Math.max(bestToken, 0.7);
      }
    }
    matched += bestToken;
  }

  // Require first-name token to reasonably match to avoid false positives on common father names
  const firstMatch =
    qTokens[0] === tTokens[0] ||
    (Math.max(qTokens[0].length, tTokens[0].length) >= 3 && levenshtein(qTokens[0], tTokens[0]) <= 1);
  const score = matched / Math.max(qTokens.length, Math.min(tTokens.length, qTokens.length + 1));
  return firstMatch ? score : score * 0.6;
}

export function matchEmployeeByFuzzyName(
  rawName: string,
  employees: Employee[],
  fallbackRows: Array<{ badgeNo: string; employeeName: string; branch: string }> = []
): { badgeNo: string; matchedName: string; branch: string } | null {
  const cleaned = cleanCrystalReportsArabic(rawName);
  const qNorm = normalizePdfArabicFuzzyKey(cleaned);
  const qBase = normalizeArabicNameKey(cleaned);
  if (!qNorm && !qBase) return null;

  let bestScore = 0;
  let bestMatch: { badgeNo: string; matchedName: string; branch: string } | null = null;

  for (const emp of employees) {
    const badgeNo = String(emp.badgeNo || emp.employeeId || '').trim().toUpperCase();
    if (!badgeNo) continue;

    const candidates = [
      emp.fullNameAr,
      (emp as unknown as { name_ar?: string }).name_ar,
      emp.fullName,
      (emp as unknown as { name?: string }).name,
    ]
      .map((x) => String(x || '').trim())
      .filter(Boolean);

    for (const cand of candidates) {
      const tNorm = normalizePdfArabicFuzzyKey(cand);
      const tBase = normalizeArabicNameKey(cand);
      if (qBase && tBase && qBase === tBase) {
        return {
          badgeNo,
          matchedName: String(emp.fullNameAr || cand),
          branch: String(emp.branch || emp.office || ''),
        };
      }
      const s1 = tokenSimilarityScore(qNorm, tNorm);
      const s2 = tokenSimilarityScore(qBase, tBase);
      const score = Math.max(s1, s2);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = {
          badgeNo,
          matchedName: String(emp.fullNameAr || cand),
          branch: String(emp.branch || emp.office || ''),
        };
      }
    }
  }

  if (bestScore >= 0.68 && bestMatch) {
    return bestMatch;
  }

  // Fallback against known default bank-transfer directory
  for (const fb of fallbackRows) {
    const tNorm = normalizePdfArabicFuzzyKey(fb.employeeName);
    const tBase = normalizeArabicNameKey(fb.employeeName);
    const score = Math.max(tokenSimilarityScore(qNorm, tNorm), tokenSimilarityScore(qBase, tBase));
    if (score >= 0.68 && score > bestScore) {
      bestScore = score;
      bestMatch = {
        badgeNo: fb.badgeNo,
        matchedName: fb.employeeName,
        branch: fb.branch,
      };
    }
  }

  return bestScore >= 0.68 ? bestMatch : null;
}

function groupItemsByYBands(items: PdfTextItem[], tolerance = 5.0): PdfTextItem[][] {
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

const KNOWN_BRANCHES = [
  'الحلة',
  'المنصور',
  'الوحدة',
  'النجف',
  'الديوانية',
  'كربلاء',
  'الناصرية',
  'الكوت',
  'البصرة',
  'الهندية',
  'الهاشمية',
  'بغداد',
  'المقر الرئيسي',
  'Hilla',
  'Mansour',
  'Wehda',
  'Najaf',
  'Dewaniya',
  'Karbala',
  'Nasiriyah',
  'Kut',
  'Basra',
  'Hindiyah',
  'Hashimiyah',
  'Main Office',
];

const HEADER_SKIP_REGEX =
  /^(ت|م|no\.?|badge|اسم\s*الموظف|employee|الفرع|branch|تاريخ|date|عدد\s*المراجعات|visits|المبلغ|مبلغ|reward|amount|المجموع|total|page|صفحة)$/i;

export interface ParsedBankTransferPdfResult {
  rows: BankTransferRow[];
  matchedCount: number;
  unmatchedCount: number;
  fileName: string;
}

export async function parseBankTransferPdfFile(
  file: File,
  employees: Employee[],
  unitRewardIqd: number,
  fallbackRows: BankTransferRow[] = []
): Promise<ParsedBankTransferPdfResult> {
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

  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;

  const aggregated = new Map<
    string,
    {
      badgeNo: string;
      employeeName: string;
      branch: string;
      dates: string[];
      visitsCount: number;
    }
  >();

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
      items.push({ str: text.trim(), x, y, w, cx: x + w / 2 });
    }

    const bands = groupItemsByYBands(items, 5.0);
    for (const band of bands) {
      const lineIsArabic = band.some((it) => hasArabic(it.str));
      const ordered = [...band].sort((a, b) => (lineIsArabic ? b.x - a.x : a.x - b.x));
      const tokens = ordered.map((it) => it.str).filter(Boolean);
      const joined = tokens.join(' ').replace(/\s+/g, ' ').trim();
      if (!joined) continue;

      // Skip table headers / totals / page numbers
      if (
        tokens.every((tk) => HEADER_SKIP_REGEX.test(tk)) ||
        /المجموع|total|إجمالي|اجمالي|تقرير|report/i.test(joined) ||
        /^\d+$/.test(joined)
      ) {
        continue;
      }

      // Extract dates
      const dateMatches = joined.match(/\b\d{1,4}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/g) || [];
      // Extract explicit badge if present (e.g. V1214)
      const badgeMatch = joined.match(/\b[VvEe]\d{2,6}\b/);
      let explicitBadge = badgeMatch ? badgeMatch[0].toUpperCase() : '';

      // Extract branch if present
      let branch = '';
      for (const b of KNOWN_BRANCHES) {
        if (joined.includes(b)) {
          branch = b;
          break;
        }
      }

      // Extract numeric count (1..31) that isn't part of a date or row index at the very start
      let remaining = joined;
      dateMatches.forEach((d) => {
        remaining = remaining.replace(d, ' ');
      });
      if (badgeMatch) {
        remaining = remaining.replace(badgeMatch[0], ' ');
      }
      if (branch) {
        remaining = remaining.replace(branch, ' ');
      }

      // Remove money amounts like 20,000 or 60,000 or IQD/د.ع
      remaining = remaining
        .replace(/\b\d{1,3}(,\d{3})+\b/g, ' ')
        .replace(/د\.ع|IQD/gi, ' ');

      const smallNums = remaining.match(/\b\d{1,2}\b/g) || [];
      // Remove leading serial index & trailing visit count
      remaining = remaining
        .replace(/^\d+\s+/, ' ')
        .replace(/\b\d+\b/g, ' ')
        .replace(/[,،\-|/]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const cleanedName = cleanCrystalReportsArabic(remaining);
      if (!cleanedName || cleanedName.length < 3 || HEADER_SKIP_REGEX.test(cleanedName)) {
        continue;
      }

      // Determine visits count
      let visitsCount = dateMatches.length > 0 ? dateMatches.length : 1;
      if (dateMatches.length === 0 && smallNums.length > 0) {
        const lastNum = Number(smallNums[smallNums.length - 1]);
        if (lastNum >= 1 && lastNum <= 31) visitsCount = lastNum;
      }

      // Auto-match Badge No using fuzzy Arabic name matching
      const matched = matchEmployeeByFuzzyName(cleanedName, employees, fallbackRows);
      const badgeNo = explicitBadge || matched?.badgeNo || '';
      const resolvedBranch = branch || matched?.branch || '';
      const displayName = cleanedName;

      const key = badgeNo || normalizePdfArabicFuzzyKey(cleanedName) || cleanedName;
      const prev = aggregated.get(key);
      if (prev) {
        dateMatches.forEach((d) => {
          if (!prev.dates.includes(d)) prev.dates.push(d);
        });
        prev.visitsCount += visitsCount;
        if (!prev.branch && resolvedBranch) prev.branch = resolvedBranch;
      } else {
        aggregated.set(key, {
          badgeNo,
          employeeName: displayName,
          branch: resolvedBranch,
          dates: [...dateMatches],
          visitsCount,
        });
      }
    }
  }

  if (aggregated.size === 0) {
    // Scanned / Image-based PDF fallback: render pages to PNG and extract via server Gemini Vision OCR
    if (!isBrowser) {
      throw new Error(
        `لم يتم العثور على نص داخل ملف PDF "${file.name}".`
      );
    }

    const pageImages: string[] = [];
    const maxPages = Math.min(doc.numPages, 10);
    for (let p = 1; p <= maxPages; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      await page.render({ canvasContext: ctx, viewport }).promise;
      pageImages.push(canvas.toDataURL('image/png'));
    }

    if (pageImages.length === 0) {
      throw new Error(`تعذر قراءة صفحات ملف PDF "${file.name}".`);
    }

    const resp = await fetch('/api/bank-transfers/parse-scanned-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pages: pageImages }),
    });
    const ocrData = await resp.json().catch(() => ({}));
    if (!resp.ok || !ocrData.success || !Array.isArray(ocrData.rows) || ocrData.rows.length === 0) {
      throw new Error(
        ocrData.error ||
          `ملف PDF "${file.name}" ممسوح ضوئياً (صورة) وتعذر استخراج الجدول منه.`
      );
    }

    const effectiveUnit = Number(ocrData.unitRewardIqd) > 0 ? Number(ocrData.unitRewardIqd) : unitRewardIqd;
    let ocrIdx = 1;
    let ocrMatched = 0;
    let ocrUnmatched = 0;
    const ocrRows: BankTransferRow[] = [];

    for (const rawRow of ocrData.rows as Array<{
      employeeName?: string;
      branch?: string;
      visitDates?: string;
      visitsCount?: number;
      rewardAmount?: number;
    }>) {
      const empName = cleanCrystalReportsArabic(String(rawRow.employeeName || '').trim());
      if (!empName) continue;
      const matched = matchEmployeeByFuzzyName(empName, employees, fallbackRows);
      const badgeNo = matched?.badgeNo || '';
      if (badgeNo) ocrMatched++;
      else ocrUnmatched++;
      const visits = Math.max(1, Number(rawRow.visitsCount) || 1);
      const reward = Number(rawRow.rewardAmount) > 0 ? Number(rawRow.rewardAmount) : visits * effectiveUnit;

      ocrRows.push({
        id: `bt-ocr-${Date.now()}-${ocrIdx++}`,
        badgeNo,
        employeeName: empName,
        branch: String(rawRow.branch || matched?.branch || '').trim(),
        visitDates: String(rawRow.visitDates || '').trim(),
        visitsCount: visits,
        rewardAmount: reward,
      });
    }

    return {
      rows: ocrRows,
      matchedCount: ocrMatched,
      unmatchedCount: ocrUnmatched,
      fileName: file.name,
    };
  }

  let idx = 1;
  let matchedCount = 0;
  let unmatchedCount = 0;
  const rows: BankTransferRow[] = [];

  for (const item of aggregated.values()) {
    if (item.badgeNo) matchedCount++;
    else unmatchedCount++;

    rows.push({
      id: `bt-pdf-${Date.now()}-${idx++}`,
      badgeNo: item.badgeNo,
      employeeName: item.employeeName,
      branch: item.branch,
      visitDates: item.dates.join(', '),
      visitsCount: item.visitsCount,
      rewardAmount: item.visitsCount * unitRewardIqd,
    });
  }

  return {
    rows,
    matchedCount,
    unmatchedCount,
    fileName: file.name,
  };
}
