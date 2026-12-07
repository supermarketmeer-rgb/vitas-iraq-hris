import * as XLSX from 'xlsx';
import {
  EmployeeDirectoryEntry,
  EmployeeRole,
  FormulaConfig,
  IncentiveRow,
  SegmentType,
} from '../types/incentives';
import {
  classifyFinalIncentiveRole,
  cleanDisplayName,
  isDriverOrSlcValue,
  isKnownFinalIncentiveEmployee,
  lookupBadgeNo,
  normalizeBadgeKey,
  normalizeBranchName,
} from './badgeRegistry';
import {
  buildPermanentLookup,
  findPermanentMatch,
  PermanentBadgeRecord,
} from './permanentBadgeStore';

export function parseFlexibleNumber(val: unknown): number {
  if (typeof val === 'number') {
    return isNaN(val) ? 0 : val;
  }
  if (val === null || val === undefined) return 0;
  let t = String(val).trim();
  if (
    !t ||
    t === '-' ||
    t === '$-' ||
    t === '$ -' ||
    t.startsWith('#') ||
    t.toLowerCase() === 'n/a'
  ) {
    return 0;
  }

  let negative = false;
  if (t.startsWith('(') && t.endsWith(')')) {
    negative = true;
    t = t.slice(1, -1).trim();
  }
  if (t.startsWith('-')) {
    negative = true;
    t = t.slice(1).trim();
  }

  t = t
    .replace(/\$/g, '')
    .replace(/IQD/gi, '')
    .replace(/%/g, '')
    .replace(/\s+/g, '');

  if (!t || t === '-') return 0;

  if (t.includes(',') && t.includes('.')) {
    const lastComma = t.lastIndexOf(',');
    const lastDot = t.lastIndexOf('.');
    if (lastComma > lastDot) {
      // European format: 1.234.567,89
      t = t.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 1,234,567.89
      t = t.replace(/,/g, '');
    }
  } else if (t.includes(',')) {
    const parts = t.split(',');
    if (parts.length > 2) {
      t = t.replace(/,/g, '');
    } else if (parts[1].length === 3 && parts[0].length >= 1 && !String(val).includes('%')) {
      // Ambiguous: 1,234 vs 1,23 -> check if original string had $ or large integer
      // In European CSV from Book5/Book6, decimals use comma (e.g., 6,79% or 2,00), thousands use dot!
      t = t.replace(',', '.');
    } else {
      t = t.replace(',', '.');
    }
  } else if (t.includes('.')) {
    const parts = t.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      // European thousands separator: 50.592 or 95.942.424
      t = t.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(t);
  if (isNaN(parsed)) return 0;
  return negative ? -parsed : parsed;
}

function isErrorToken(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  const t = String(val).trim();
  return t === '' || t.startsWith('#');
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export async function readSpreadsheetMatrix(fileOrText: File | string): Promise<string[][]> {
  if (typeof fileOrText === 'string') {
    const lines = fileOrText.split(/\r?\n/);
    const sample = lines.slice(0, 15).join('\n');
    const semiCount = (sample.match(/;/g) || []).length;
    const commaCount = (sample.match(/,/g) || []).length;
    const delimiter = semiCount >= commaCount ? ';' : ',';
    return lines.map((l) => parseCsvLine(l, delimiter));
  }

  const fileName = fileOrText.name.toLowerCase();
  if (fileName.endsWith('.csv') || fileName.endsWith('.txt')) {
    const text = await fileOrText.text();
    const lines = text.split(/\r?\n/);
    const sample = lines.slice(0, 15).join('\n');
    const semiCount = (sample.match(/;/g) || []).length;
    const commaCount = (sample.match(/,/g) || []).length;
    const delimiter = semiCount >= commaCount ? ';' : ',';
    return lines.map((l) => parseCsvLine(l, delimiter));
  }

  const buffer = await fileOrText.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });
  return matrix.map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))));
}

function findHeaderRow(matrix: string[][], marker: string): number {
  const lowerMarker = marker.toLowerCase();
  for (let i = 0; i < Math.min(25, matrix.length); i++) {
    const row = matrix[i];
    if (row.some((cell) => cell.trim().toLowerCase() === lowerMarker)) {
      return i;
    }
  }
  return 8; // Default 0-indexed row 9
}

function buildColIndex(headers: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  headers.forEach((h, idx) => {
    const clean = h.trim().toLowerCase().replace(/\s+/g, ' ');
    if (clean && map[clean] === undefined) {
      map[clean] = idx;
    }
  });
  return map;
}

function scoreLinear(
  val: number,
  zeroAt: number,
  fullAt: number,
  pts: number,
  maxPts: number,
  minPts = 0
): number {
  let s: number;
  if (fullAt > zeroAt) {
    s = ((val - zeroAt) / (fullAt - zeroAt)) * pts;
  } else {
    s = ((zeroAt - val) / (zeroAt - fullAt)) * pts;
  }
  return Math.max(minPts, Math.min(maxPts, s));
}

export function computeLoBonusIqd(
  segment: SegmentType,
  disbursedDinar: number,
  par30Pct: number,
  totalPointsWithMin: number,
  config: FormulaConfig
): number {
  if (segment !== 'Micro' && segment !== 'VSE' && segment !== 'SE') {
    return 0;
  }
  const rule = config.bonusRules[segment];
  if (!rule || disbursedDinar <= rule.targetDinar) {
    return 0;
  }
  // Must satisfy PAR>30 limit or minimum qualification
  if (par30Pct > config.loMaxPar30Pct && totalPointsWithMin <= 0) {
    return 0;
  }
  const excess = disbursedDinar - rule.targetDinar;
  if (config.bonusMode === 'proportional_1000') {
    const raw = (excess / rule.stepDinar) * rule.bonusIqd;
    return Math.round(raw / 1000) * 1000;
  }
  const steps = Math.floor(excess / rule.stepDinar);
  return steps * rule.bonusIqd;
}

export function computeLoTransportationRawUsd(
  branch: string,
  activeLoans: number,
  disbursedCount: number,
  config: FormulaConfig
): number {
  const isBaghdad = config.baghdadBranches.some(
    (b) => b.trim().toLowerCase() === branch.trim().toLowerCase()
  );
  const perActive = isBaghdad
    ? config.transportBaghdadPerActive
    : config.transportBasePerActive;
  const perDisb = isBaghdad
    ? config.transportBaghdadPerDisb
    : config.transportBasePerDisb;
  return perActive * activeLoans + perDisb * disbursedCount;
}

export function computeLoTransportationUsd(
  branch: string,
  activeLoans: number,
  disbursedCount: number,
  config: FormulaConfig
): number {
  return Math.round(
    computeLoTransportationRawUsd(branch, activeLoans, disbursedCount, config)
  );
}

export interface ParsedBook5Result {
  rows: IncentiveRow[];
  inactiveCount: number;
  detectedParams: Partial<FormulaConfig>;
}

export interface ParsedBook6Result {
  rows: IncentiveRow[];
  detectedParams: Partial<FormulaConfig>;
}

export function parseBook5Matrix(
  matrix: string[][],
  config: FormulaConfig,
  usedBadges: Set<string>,
  badgeCounters: { nextLo: number; nextLos: number }
): ParsedBook5Result {
  const headerIdx = findHeaderRow(matrix, 'LO-Remove Space');
  const headers = matrix[headerIdx] || [];
  const col = buildColIndex(headers);

  const idxName = col['lo-remove space'] ?? 0;
  const idxBranch = col['branch'] ?? 3;
  const idxType = col['se / micro / vse / inactive'] ?? 4;
  const idxActive = col['#activeloans'] ?? 5;
  const idxPO = col['principaloutstanding'] ?? 6;
  const idxDisbCount = col['#disbursed'] ?? 7;
  const idxDisbVal = col['disbursedvalue'] ?? 8;
  const idxTargetPO = col['target portfolio'] ?? 36;
  const idxTargetDisb = col['target disb. $'] ?? 40;
  const idxPar30 = col['par>30 %'] ?? 49;
  const idxPortShare = col['portfolio $ share'] ?? 61;
  const idxDisbShare = col['disbursement $ share'] ?? 63;
  const idxTotalPts = col['total points'] ?? 75;
  const idxPtsMin = col['total points with min requirements'] ?? 76;
  const idxPropInc = col['proposal incentive'] ?? 78;
  const idxTransp = col['transportation'] ?? 79;
  const idxDisbDinar = col['disbursed in dinar'] ?? 80;
  const idxBonus = col['bonus'] ?? col['bonus (iqd)'] ?? col['bonus points'] ?? -1;

  // Detect any parameter overrides in top rows
  const detectedParams: Partial<FormulaConfig> = {};

  const rows: IncentiveRow[] = [];
  let inactiveCount = 0;

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.length < 5) continue;
    const rawName = (row[idxName] || '').trim();
    const rawType = (row[idxType] || '').trim();
    if (!rawName) continue;

    // Filter out inactive / collection / quit rows
    if (
      rawType.toLowerCase() === 'inactive' ||
      !['micro', 'vse', 'se'].includes(rawType.toLowerCase())
    ) {
      inactiveCount++;
      continue;
    }

    const segment: SegmentType =
      rawType.toLowerCase() === 'micro'
        ? 'Micro'
        : rawType.toLowerCase() === 'vse'
          ? 'VSE'
          : 'SE';

    const name = cleanDisplayName(rawName);
    const branch = normalizeBranchName(row[idxBranch] || '');
    const activeLoans = parseFlexibleNumber(row[idxActive]);
    const principalOutstanding = parseFlexibleNumber(row[idxPO]);
    const disbursedCount = parseFlexibleNumber(row[idxDisbCount]);
    const disbursedUsd = parseFlexibleNumber(row[idxDisbVal]);
    const par30Pct = parseFlexibleNumber(row[idxPar30]);
    const totalPoints = parseFlexibleNumber(row[idxTotalPts]);
    let pointsWithMin = parseFlexibleNumber(row[idxPtsMin]);

    const rawDisbDinar = row[idxDisbDinar];
    const disbursedDinar = isErrorToken(rawDisbDinar)
      ? Math.round(disbursedUsd * config.dinarDisbRate)
      : parseFlexibleNumber(rawDisbDinar);

    const existingPortShare = parseFlexibleNumber(row[idxPortShare]);
    const existingDisbShare = parseFlexibleNumber(row[idxDisbShare]);
    const hasNameErrorTargets =
      isErrorToken(row[idxTargetPO]) || isErrorToken(row[idxTargetDisb]);

    let fullTotalPoints = totalPoints;
    if (hasNameErrorTargets && config.recalculateMissingFormulas) {
      const portTarget =
        segment === 'Micro'
          ? config.loPortfolioTargetMicroUsd
          : segment === 'VSE'
            ? config.loPortfolioTargetVseUsd
            : config.loPortfolioTargetSeUsd;
      const disbTarget =
        segment === 'Micro'
          ? config.loDisbTargetMicroUsd
          : segment === 'VSE'
            ? config.loDisbTargetVseUsd
            : config.loDisbTargetSeUsd;
      const portPct =
        portTarget > 0 ? (principalOutstanding / portTarget) * 100 : 0;
      const disbPct = disbTarget > 0 ? (disbursedUsd / disbTarget) * 100 : 0;
      const addPortPts =
        existingPortShare === 0
          ? Math.round(scoreLinear(portPct, 70, 100, 10, 15))
          : 0;
      const addDisbPts =
        existingDisbShare === 0
          ? Math.round(scoreLinear(disbPct, 70, 100, 20, 30))
          : 0;
      fullTotalPoints = totalPoints + addPortPts + addDisbPts;

      const minTarget =
        segment === 'Micro'
          ? config.loMinDisbMicroUsd
          : segment === 'VSE'
            ? config.loMinDisbVseUsd
            : config.loMinDisbSeUsd;
      const passesMin =
        par30Pct <= config.loMaxPar30Pct &&
        (disbursedUsd >= minTarget ||
          (segment === 'VSE' &&
            disbursedUsd >= config.loMinDisbMicroUsd &&
            disbursedCount >= 12));
      pointsWithMin = passesMin ? fullTotalPoints : 0;
    } else if (isErrorToken(row[idxPtsMin])) {
      const minTarget =
        segment === 'Micro'
          ? config.loMinDisbMicroUsd
          : segment === 'VSE'
            ? config.loMinDisbVseUsd
            : config.loMinDisbSeUsd;
      const passesMin =
        par30Pct <= config.loMaxPar30Pct &&
        (disbursedUsd >= minTarget ||
          (segment === 'VSE' &&
            disbursedUsd >= config.loMinDisbMicroUsd &&
            disbursedCount >= 12));
      pointsWithMin = passesMin ? fullTotalPoints : 0;
    }

    const rawPropInc = row[idxPropInc];
    const calcPropIncUsd = Math.round(
      pointsWithMin * (config.lo100PctIncentiveUsd / 100)
    );
    const proposalIncentiveUsd =
      hasNameErrorTargets && config.recalculateMissingFormulas
        ? calcPropIncUsd
        : !isErrorToken(rawPropInc) && parseFlexibleNumber(rawPropInc) > 0
          ? parseFlexibleNumber(rawPropInc)
          : calcPropIncUsd;

    const rawTransp = row[idxTransp];
    const rawTranspUsd = computeLoTransportationRawUsd(
      branch,
      activeLoans,
      disbursedCount,
      config
    );
    const calcTranspUsd = Math.round(rawTranspUsd);
    const transportationUsd =
      !isErrorToken(rawTransp) && parseFlexibleNumber(rawTransp) > 0
        ? parseFlexibleNumber(rawTransp)
        : calcTranspUsd;
    const effectiveRawTranspUsd =
      rawTranspUsd > 0 && Math.abs(calcTranspUsd - transportationUsd) <= 1
        ? rawTranspUsd
        : transportationUsd;

    const proposalIncentiveIqd = Math.round(
      proposalIncentiveUsd * config.exchangeRateIqd
    );
    const transportationIqd = Math.round(
      effectiveRawTranspUsd * config.exchangeRateIqd
    );

    let bonusIqd = 0;
    if (idxBonus >= 0 && !isErrorToken(row[idxBonus])) {
      const parsedBon = parseFlexibleNumber(row[idxBonus]);
      if (parsedBon >= 1000) {
        bonusIqd = parsedBon;
      } else {
        bonusIqd = computeLoBonusIqd(
          segment,
          disbursedDinar,
          par30Pct,
          pointsWithMin,
          config
        );
      }
    } else {
      bonusIqd = computeLoBonusIqd(
        segment,
        disbursedDinar,
        par30Pct,
        pointsWithMin,
        config
      );
    }

    const badgeNo = lookupBadgeNo(name, 'LO', usedBadges, badgeCounters);

    rows.push({
      id: `b5-${r}-${badgeNo}`,
      badgeNo,
      branch,
      name,
      proposalIncentiveUsd,
      transportationUsd,
      proposalIncentiveIqd,
      transportationIqd,
      bonusIqd,
      role: 'LO',
      segment,
      positionLabel: `Loan Officer (${segment})`,
      source: 'Book5',
      rawMetrics: {
        activeLoans,
        principalOutstanding,
        disbursedCount,
        disbursedUsd,
        disbursedDinar,
        par30Pct,
        totalPoints: fullTotalPoints,
        pointsWithMin,
        rawTransportationUsd: effectiveRawTranspUsd,
      },
    });
  }

  return { rows, inactiveCount, detectedParams };
}

export function parseBook6Matrix(
  matrix: string[][],
  config: FormulaConfig,
  usedBadges: Set<string>,
  badgeCounters: { nextLo: number; nextLos: number }
): ParsedBook6Result {
  const headerIdx = findHeaderRow(matrix, 'No. of LO Under the Supervision');
  const headers = matrix[headerIdx] || [];
  const col = buildColIndex(headers);

  const idxName = 0;
  const idxBranch = 1; // In Book6, col 1 is Branch (labelled LOS in header)
  const idxNumLOs = col['no. of lo under the supervision'] ?? 2;
  const idxPO = col['principaloutstanding'] ?? 6;
  const idxDisbVal = col['disbursedvalue'] ?? 8;
  const idxPar30 = col['par>30 %'] ?? 49;
  const idxPortShare = col['portfolio $ share'] ?? 61;
  const idxDisbShare = col['disbursement $ share'] ?? 63;
  const idxTotalPts = col['total points'] ?? 75;
  const idxPtsMin = col['total points with min requirements'] ?? 76;
  const idxPropInc = col['proposal incentive'] ?? 78;

  const detectedParams: Partial<FormulaConfig> = {};
  const rows: IncentiveRow[] = [];

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.length < 3) continue;
    const rawName = (row[idxName] || '').trim();
    if (!rawName) continue;

    const name = cleanDisplayName(rawName);
    const branch = normalizeBranchName(row[idxBranch] || '');
    const noOfLOs = parseFlexibleNumber(row[idxNumLOs]);
    const principalOutstanding = parseFlexibleNumber(row[idxPO]);
    const disbursedUsd = parseFlexibleNumber(row[idxDisbVal]);
    const par30Pct = parseFlexibleNumber(row[idxPar30]);
    const existingPortShare = parseFlexibleNumber(row[idxPortShare]);
    const existingDisbShare = parseFlexibleNumber(row[idxDisbShare]);
    const existingTotalPts = parseFlexibleNumber(row[idxTotalPts]);
    const existingPtsMin = parseFlexibleNumber(row[idxPtsMin]);
    const existingPropInc = parseFlexibleNumber(row[idxPropInc]);

    let finalPts = existingPtsMin;
    let proposalIncentiveUsd = existingPropInc;
    let disbTargetPct = 0;

    if (noOfLOs > 0) {
      const portTarget = noOfLOs * config.losPortfolioTargetPerLoUsd;
      const disbTarget = noOfLOs * config.losDisbTargetPerLoUsd;
      const portPct = portTarget > 0 ? (principalOutstanding / portTarget) * 100 : 0;
      disbTargetPct = disbTarget > 0 ? (disbursedUsd / disbTarget) * 100 : 0;

      if (proposalIncentiveUsd <= 0 && config.recalculateMissingFormulas) {
        // Reconstruct Portfolio $ Share & Disbursement $ Share if missing due to #NAME?
        const addPortPts =
          existingPortShare === 0
            ? Math.round(scoreLinear(portPct, 70, 100, 10, 15))
            : 0;
        const addDisbPts =
          existingDisbShare === 0
            ? Math.round(scoreLinear(disbTargetPct, 70, 100, 20, 30))
            : 0;
        const fullPts = existingTotalPts + addPortPts + addDisbPts;
        const meetsMin =
          disbTargetPct >= config.losMinDisbPct &&
          par30Pct <= config.losMaxPar30Pct;
        finalPts = meetsMin ? fullPts : 0;
        proposalIncentiveUsd = Math.round(
          finalPts * (config.los100PctIncentiveUsd / 100)
        );
      }
    } else {
      finalPts = 0;
      proposalIncentiveUsd = 0;
    }

    const proposalIncentiveIqd = Math.round(
      proposalIncentiveUsd * config.exchangeRateIqd
    );
    const badgeNo = lookupBadgeNo(name, 'LOS', usedBadges, badgeCounters);

    rows.push({
      id: `b6-${r}-${badgeNo}`,
      badgeNo,
      branch,
      name,
      proposalIncentiveUsd,
      transportationUsd: 0,
      proposalIncentiveIqd,
      transportationIqd: 0,
      bonusIqd: 0,
      role: 'LOS',
      segment: 'LOS',
      positionLabel: 'Senior / Loan Officer Supervisor',
      source: 'Book6',
      rawMetrics: {
        activeLoans: 0,
        principalOutstanding,
        disbursedCount: 0,
        disbursedUsd,
        disbursedDinar: Math.round(disbursedUsd * config.dinarDisbRate),
        par30Pct,
        totalPoints: existingTotalPts,
        pointsWithMin: finalPts,
        noOfLOs,
        disbTargetPct,
      },
    });
  }

  return { rows, detectedParams };
}

export function recalculateRowFromConfig(
  row: IncentiveRow,
  config: FormulaConfig
): IncentiveRow {
  if (
    row.source === 'Manual' ||
    row.source === 'FinalIncentive' ||
    row.rawMetrics?.isManuallyEdited
  ) {
    return {
      ...row,
      proposalIncentiveIqd: Math.round(
        row.proposalIncentiveUsd * config.exchangeRateIqd
      ),
      transportationIqd: Math.round(
        (row.rawMetrics?.rawTransportationUsd ?? row.transportationUsd) *
          config.exchangeRateIqd
      ),
    };
  }

  const m = row.rawMetrics;
  if (!m) {
    return {
      ...row,
      proposalIncentiveIqd: Math.round(
        row.proposalIncentiveUsd * config.exchangeRateIqd
      ),
      transportationIqd: Math.round(
        row.transportationUsd * config.exchangeRateIqd
      ),
    };
  }

  if (row.role === 'LO') {
    const proposalIncentiveUsd = Math.round(
      m.pointsWithMin * (config.lo100PctIncentiveUsd / 100)
    );
    const rawTransUsd = computeLoTransportationRawUsd(
      row.branch,
      m.activeLoans,
      m.disbursedCount,
      config
    );
    const transportationUsd = Math.round(rawTransUsd);
    const disbursedDinar =
      m.disbursedDinar || Math.round(m.disbursedUsd * config.dinarDisbRate);
    const bonusIqd = computeLoBonusIqd(
      row.segment,
      disbursedDinar,
      m.par30Pct,
      m.pointsWithMin,
      config
    );
    return {
      ...row,
      proposalIncentiveUsd,
      transportationUsd,
      proposalIncentiveIqd: Math.round(
        proposalIncentiveUsd * config.exchangeRateIqd
      ),
      transportationIqd: Math.round(rawTransUsd * config.exchangeRateIqd),
      bonusIqd,
      rawMetrics: {
        ...m,
        rawTransportationUsd: rawTransUsd,
      },
    };
  }

  if (row.role === 'LOS') {
    const proposalIncentiveUsd = Math.round(
      m.pointsWithMin * (config.los100PctIncentiveUsd / 100)
    );
    return {
      ...row,
      proposalIncentiveUsd,
      transportationUsd: 0,
      proposalIncentiveIqd: Math.round(
        proposalIncentiveUsd * config.exchangeRateIqd
      ),
      transportationIqd: 0,
      bonusIqd: 0,
    };
  }

  return row;
}

export interface CombinedWorkbookResult {
  book5?: ParsedBook5Result;
  book6?: ParsedBook6Result;
  book5SheetName: string | null;
  book6SheetName: string | null;
  sheetNames: string[];
}

function sheetMatrixFromWorkbookSheet(sheet: XLSX.WorkSheet): string[][] {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });
  return matrix.map((row) =>
    row.map((cell) => (cell === null || cell === undefined ? '' : String(cell)))
  );
}

function detectSheetKind(
  sheetName: string,
  matrix: string[][]
): 'book5' | 'book6' | null {
  let hasLoRemoveSpace = false;
  let hasLoSegment = false;
  let hasActiveLoans = false;
  let hasLosCountHeader = false;
  let hasProposalIncentive = false;
  let hasPortfolioShare = false;

  const limit = Math.min(25, matrix.length);
  for (let r = 0; r < limit; r++) {
    const row = matrix[r] || [];
    for (const rawCell of row) {
      const cell = String(rawCell || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
      if (!cell) continue;
      if (cell === 'lo-remove space') hasLoRemoveSpace = true;
      if (cell.includes('se / micro / vse')) hasLoSegment = true;
      if (cell === '#activeloans') hasActiveLoans = true;
      if (cell === 'no. of lo under the supervision') hasLosCountHeader = true;
      if (cell === 'proposal incentive') hasProposalIncentive = true;
      if (cell === 'portfolio $ share') hasPortfolioShare = true;
    }
  }

  // Primary structural detection
  if (hasLosCountHeader) return 'book6';
  if (hasLoRemoveSpace && (hasLoSegment || hasActiveLoans)) return 'book5';

  // Secondary sheet-name + column fallback
  const lowerName = sheetName.trim().toLowerCase();
  if (
    (/book\s*6|\blos\b|supervisor/i.test(lowerName) || hasPortfolioShare) &&
    hasProposalIncentive &&
    !hasLoSegment
  ) {
    return 'book6';
  }
  if (
    (/book\s*5|\blo\b|officer/i.test(lowerName) || hasLoRemoveSpace) &&
    hasProposalIncentive
  ) {
    return 'book5';
  }

  return null;
}

export async function parseCombinedWorkbook(
  file: File,
  config: FormulaConfig,
  usedBadges: Set<string>,
  badgeCounters: { nextLo: number; nextLos: number }
): Promise<CombinedWorkbookResult> {
  const fileName = file.name.toLowerCase();
  if (fileName.endsWith('.csv') || fileName.endsWith('.txt')) {
    const matrix = await readSpreadsheetMatrix(file);
    const kind = detectSheetKind(file.name, matrix);
    if (kind === 'book5') {
      return {
        book5: parseBook5Matrix(matrix, config, usedBadges, badgeCounters),
        book5SheetName: file.name,
        book6SheetName: null,
        sheetNames: [file.name],
      };
    }
    if (kind === 'book6') {
      return {
        book6: parseBook6Matrix(matrix, config, usedBadges, badgeCounters),
        book5SheetName: null,
        book6SheetName: file.name,
        sheetNames: [file.name],
      };
    }
    throw new Error(
      'ملف CSV يحتوي على ورقة واحدة ولم يتم التعرف عليها كـ Book5 أو Book6. يرجى رفع مصنف Excel (.xlsx / .xls) يضم الشيتين معاً.'
    );
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;

  let book5Matrix: string[][] | null = null;
  let book5SheetName: string | null = null;
  let book6Matrix: string[][] | null = null;
  let book6SheetName: string | null = null;

  for (const name of sheetNames) {
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    const matrix = sheetMatrixFromWorkbookSheet(sheet);
    const kind = detectSheetKind(name, matrix);
    if (kind === 'book5' && !book5Matrix) {
      book5Matrix = matrix;
      book5SheetName = name;
    } else if (kind === 'book6' && !book6Matrix) {
      book6Matrix = matrix;
      book6SheetName = name;
    }
  }

  if (!book5Matrix && !book6Matrix) {
    throw new Error(
      `لم يتم العثور على شيت Book5 (LO) أو Book6 (LOS) داخل المصنف. الأوراق الموجودة: ${sheetNames.join('، ')}`
    );
  }

  // Always parse Book5 before Book6 so badge assignments follow v100..v220 then v221..v241
  const book5 = book5Matrix
    ? parseBook5Matrix(book5Matrix, config, usedBadges, badgeCounters)
    : undefined;
  const book6 = book6Matrix
    ? parseBook6Matrix(book6Matrix, config, usedBadges, badgeCounters)
    : undefined;

  return {
    book5,
    book6,
    book5SheetName,
    book6SheetName,
    sheetNames,
  };
}

export interface ParsedFinalIncentiveResult {
  rows: IncentiveRow[];
  sheetName: string;
  detectedExchangeRate: number | null;
  roleCounts: Record<EmployeeRole, number>;
  excludedCount: number;
}

function findFinalIncentiveHeaderRow(matrix: unknown[][]): number {
  for (let r = 0; r < Math.min(25, matrix.length); r++) {
    const row = matrix[r] || [];
    const normalized = row.map((c) =>
      String(c ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ')
    );
    const hasName = normalized.some(
      (c) => c === 'lo-remove space' || c === 'employee name'
    );
    const hasBranch = normalized.some(
      (c) => c === 'branch' || c === 'office name'
    );
    const hasProp = normalized.some((c) => c.includes('proposal incentive'));
    if ((hasName && hasBranch) || (hasBranch && hasProp)) {
      return r;
    }
  }
  return -1;
}

function detectExchangeRateAboveHeader(
  matrix: unknown[][],
  headerIdx: number,
  maxMainCol: number
): number | null {
  for (let r = 0; r < headerIdx; r++) {
    const row = matrix[r] || [];
    for (let c = 0; c <= Math.min(maxMainCol, row.length - 1); c++) {
      const val = parseFlexibleNumber(row[c]);
      if (val >= 1100 && val <= 2500 && Math.abs(val - Math.round(val)) < 0.01) {
        return Math.round(val);
      }
    }
  }
  return null;
}

function getPositionLabel(role: EmployeeRole): string {
  switch (role) {
    case 'LOS':
      return 'Senior / Loan Officer Supervisor';
    case 'CO':
      return 'Credit Coordinator';
    case 'SUPPORT':
      return 'Collection & Support Staff';
    default:
      return 'Loan Officer (LO)';
  }
}

export function parseFinalIncentiveMatrix(
  matrix: unknown[][],
  sheetName: string,
  config: FormulaConfig,
  usedBadges: Set<string>,
  badgeCounters: { nextLo: number; nextLos: number }
): ParsedFinalIncentiveResult {
  const headerIdx = findFinalIncentiveHeaderRow(matrix);
  if (headerIdx < 0) {
    throw new Error(
      `لم يتم العثور على صف العناوين المطلوب (Branch / LO-Remove Space / Proposal Incentive) داخل ورقة "${sheetName}".`
    );
  }

  const headerRow = (matrix[headerIdx] || []).map((c) =>
    String(c ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
  );

  let idxBadge = -1;
  let idxBranch = -1;
  let idxName = -1;
  let idxPropUsd = -1;
  let idxTransUsd = -1;
  let idxPropIqd = -1;
  let idxTransIqd = -1;
  let idxBonusIqd = -1;
  let idxRole = -1;

  headerRow.forEach((h, idx) => {
    if (!h) return;
    if (
      idxBadge < 0 &&
      (h === 'badge no' ||
        h === 'badge' ||
        h === 'badge number' ||
        h === 'badge_no' ||
        h === 'badgeno' ||
        h === 'emp id' ||
        h === 'employee id' ||
        h === 'id')
    ) {
      idxBadge = idx;
    }
    else if (idxBranch < 0 && (h === 'branch' || h === 'office name')) idxBranch = idx;
    else if (idxName < 0 && (h === 'lo-remove space' || h === 'employee name')) idxName = idx;
    else if (
      idxPropIqd < 0 &&
      (h.includes('proposal incentive') || h.includes('incentive')) &&
      h.includes('iqd')
    ) {
      idxPropIqd = idx;
    } else if (
      idxPropUsd < 0 &&
      h.includes('proposal incentive') &&
      !h.includes('iqd')
    ) {
      idxPropUsd = idx;
    } else if (
      idxTransIqd < 0 &&
      h.includes('transportation') &&
      h.includes('iqd')
    ) {
      idxTransIqd = idx;
    } else if (
      idxTransUsd < 0 &&
      h.includes('transportation') &&
      !h.includes('iqd')
    ) {
      idxTransUsd = idx;
    } else if (idxBonusIqd < 0 && h.includes('bonus')) {
      idxBonusIqd = idx;
    } else if (
      idxRole < 0 &&
      (h === 'role' ||
        h === 'position' ||
        h === 'category' ||
        h === 'job title' ||
        h === 'title' ||
        h === 'department' ||
        h === 'dept' ||
        h === 'staff type' ||
        h === 'employee type' ||
        h === 'section' ||
        h === 'group')
    ) {
      idxRole = idx;
    }
  });

  if (idxBranch < 0 || idxName < 0) {
    throw new Error(
      `ورقة "${sheetName}" لا تحتوي على أعمدة Branch و LO-Remove Space المطلوبة.`
    );
  }

  const maxMainCol = Math.max(
    idxBadge,
    idxBranch,
    idxName,
    idxPropUsd,
    idxTransUsd,
    idxPropIqd,
    idxTransIqd,
    idxBonusIqd,
    idxRole
  );
  const detectedExchangeRate = detectExchangeRateAboveHeader(
    matrix,
    headerIdx,
    maxMainCol
  );
  const effectiveRate = detectedExchangeRate ?? config.exchangeRateIqd;

  interface CandidateRow {
    rowIdx: number;
    rawBranch: string;
    branch: string;
    rawName: string;
    name: string;
    proposalIncentiveUsd: number;
    transportationUsd: number;
    proposalIncentiveIqd: number;
    transportationIqd: number;
    bonusIqd: number;
    rawTransUsd: number;
    explicitRole?: string;
    explicitBadge: string;
    knownHint: EmployeeRole | null;
    isGreenNewLo: boolean;
  }

  const candidates: CandidateRow[] = [];
  let inExcludedSection = false;
  let excludedCount = 0;

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const rawBranch = String(row[idxBranch] ?? '').trim();
    const rawName = String(row[idxName] ?? '').trim();
    const rawRoleCell = idxRole >= 0 ? String(row[idxRole] ?? '').trim() : '';

    const lowerName = rawName.toLowerCase();
    const lowerBranch = rawBranch.toLowerCase();

    const rowHasSummaryLabel =
      lowerName === 'total' ||
      lowerName.startsWith('total ') ||
      lowerName.startsWith('grand total') ||
      lowerName.includes('employees') ||
      lowerBranch === 'total' ||
      lowerBranch.startsWith('total ') ||
      lowerBranch.startsWith('grand total') ||
      row.some((cell) => {
        const t = String(cell ?? '').trim().toLowerCase();
        return t === 'total' || t.startsWith('total ') || t.startsWith('grand total');
      });

    if (rowHasSummaryLabel) {
      inExcludedSection = false;
      continue;
    }

    const rowHasExcludedToken = row.some((cell) =>
      isDriverOrSlcValue(String(cell ?? ''))
    );

    const rowHasNonExcludedSectionHeading =
      !rawBranch &&
      /^(loan officers?|lo|los|supervisors?|credit coordinators?|co|collection|support|employees?)$/i.test(
        rawName
      );

    if (rowHasNonExcludedSectionHeading) {
      inExcludedSection = false;
      continue;
    }

    const hasPayoutAmount =
      parseFlexibleNumber(idxPropUsd >= 0 ? row[idxPropUsd] : 0) !== 0 ||
      parseFlexibleNumber(idxPropIqd >= 0 ? row[idxPropIqd] : 0) !== 0 ||
      parseFlexibleNumber(idxTransUsd >= 0 ? row[idxTransUsd] : 0) !== 0 ||
      parseFlexibleNumber(idxTransIqd >= 0 ? row[idxTransIqd] : 0) !== 0 ||
      parseFlexibleNumber(idxBonusIqd >= 0 ? row[idxBonusIqd] : 0) !== 0;

    // Detect pure Drivers / SLC section headers (e.g., standalone "Drivers" or "SLC" row with no payout)
    if (
      rowHasExcludedToken &&
      (!rawName || (!hasPayoutAmount && (isDriverOrSlcValue(rawName) || !rawBranch)))
    ) {
      inExcludedSection = true;
      continue;
    }

    if (!rawName) continue;

    // Skip summary/numeric-only lines
    if (/^\d+([.,]\d+)?$/.test(rawName)) {
      continue;
    }

    const knownHint = isKnownFinalIncentiveEmployee(rawName);

    if (inExcludedSection) {
      if (knownHint && !rowHasExcludedToken) {
        inExcludedSection = false;
      } else {
        excludedCount++;
        continue;
      }
    }

    // Exclude individual Drivers and SLC rows regardless of section
    if (
      rowHasExcludedToken ||
      isDriverOrSlcValue(rawBranch) ||
      isDriverOrSlcValue(rawName) ||
      isDriverOrSlcValue(rawRoleCell)
    ) {
      excludedCount++;
      continue;
    }

    const name = cleanDisplayName(rawName);
    const branch = normalizeBranchName(rawBranch);

    const hasPropIqdCell =
      idxPropIqd >= 0 && !isErrorToken(row[idxPropIqd]);
    const hasTransIqdCell =
      idxTransIqd >= 0 && !isErrorToken(row[idxTransIqd]);

    const rawPropUsd = idxPropUsd >= 0 ? parseFlexibleNumber(row[idxPropUsd]) : 0;
    const rawTransUsd =
      idxTransUsd >= 0 ? parseFlexibleNumber(row[idxTransUsd]) : 0;

    const proposalIncentiveUsd = Math.round(rawPropUsd);
    const transportationUsd = Math.round(rawTransUsd);

    const proposalIncentiveIqd = hasPropIqdCell
      ? Math.round(parseFlexibleNumber(row[idxPropIqd]))
      : Math.round(rawPropUsd * effectiveRate);

    const transportationIqd = hasTransIqdCell
      ? Math.round(parseFlexibleNumber(row[idxTransIqd]))
      : Math.round(rawTransUsd * effectiveRate);

    const bonusIqd =
      idxBonusIqd >= 0 ? Math.round(parseFlexibleNumber(row[idxBonusIqd])) : 0;

    const explicitRole = rawRoleCell || undefined;
    const explicitBadge =
      idxBadge >= 0 ? String(row[idxBadge] ?? '').trim() : '';

    const isGreenNewLo =
      transportationIqd === 0 &&
      transportationUsd === 0 &&
      (proposalIncentiveIqd === 180000 ||
        (proposalIncentiveUsd === 118 &&
          proposalIncentiveIqd >= 175000 &&
          proposalIncentiveIqd <= 185000));

    candidates.push({
      rowIdx: r,
      rawBranch,
      branch,
      rawName,
      name,
      proposalIncentiveUsd,
      transportationUsd,
      proposalIncentiveIqd,
      transportationIqd,
      bonusIqd,
      rawTransUsd,
      explicitRole,
      explicitBadge,
      knownHint,
      isGreenNewLo,
    });
  }

  // Pass 2: Locate the trailing LOS/CO/Collection block cleanly without prematurely
  // latching mid-sheet on non-alphabetical sub-branches or individual CO/Support rows.
  let lastKnownLoIdx = -1;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (c.knownHint === 'LO' || c.isGreenNewLo) {
      lastKnownLoIdx = i;
    }
  }

  const isPostLoBlockSignal = (cand: CandidateRow): boolean =>
    cand.knownHint === 'LOS' ||
    cand.knownHint === 'CO' ||
    cand.knownHint === 'SUPPORT' ||
    (cand.transportationIqd === 0 &&
      cand.transportationUsd === 0 &&
      !cand.isGreenNewLo &&
      cand.proposalIncentiveIqd > 0);

  let postLoStartIdx = -1;
  if (lastKnownLoIdx >= 0) {
    for (let i = lastKnownLoIdx + 1; i < candidates.length; i++) {
      const c = candidates[i];
      if (!isPostLoBlockSignal(c)) continue;
      // Only treat as the start of the bottom LOS/CO/Collection section if either:
      // - multiple consecutive non-LO rows follow, OR
      // - it is already the tail end of the sheet (all remaining rows are non-LO / Collection).
      const remaining = candidates.slice(i);
      const hasRegularLoAhead = remaining.some(
        (rem) =>
          (rem.transportationIqd > 0 || rem.transportationUsd > 0) &&
          rem.knownHint !== 'SUPPORT' &&
          rem.branch !== 'Main Office' &&
          rem.branch !== 'Erbil'
      );
      const consecutiveSignals =
        remaining.length >= 2 && isPostLoBlockSignal(remaining[1]);
      if (consecutiveSignals || !hasRegularLoAhead) {
        postLoStartIdx = i;
        break;
      }
    }
  } else {
    // Fallback if all employee names are brand new: find first run of >= 3 consecutive
    // zero-transportation supervisor rows (excluding 180,000 onboarding LOs).
    for (let i = 0; i <= candidates.length - 3; i++) {
      const isZeroTransSupervisor = (cand: CandidateRow) =>
        cand.transportationIqd === 0 &&
        cand.transportationUsd === 0 &&
        !cand.isGreenNewLo &&
        cand.proposalIncentiveIqd > 0;
      if (
        isZeroTransSupervisor(candidates[i]) &&
        isZeroTransSupervisor(candidates[i + 1]) &&
        isZeroTransSupervisor(candidates[i + 2])
      ) {
        postLoStartIdx = i;
        break;
      }
    }
  }

  const rows: IncentiveRow[] = [];
  const roleCounts: Record<EmployeeRole, number> = {
    LO: 0,
    LOS: 0,
    CO: 0,
    SUPPORT: 0,
  };

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const inPostLoSection = postLoStartIdx >= 0 && i >= postLoStartIdx;

    const role = classifyFinalIncentiveRole(
      c.rawName,
      c.branch,
      c.transportationUsd,
      c.transportationIqd,
      inPostLoSection,
      c.explicitRole,
      c.proposalIncentiveIqd,
      c.proposalIncentiveUsd
    );

    const hasExplicitBadge = Boolean(c.explicitBadge);
    const badgeNo = c.explicitBadge;

    const segment: SegmentType = role === 'LOS' ? 'LOS' : role === 'LO' ? 'Micro' : 'Other';
    roleCounts[role]++;

    rows.push({
      id: `fi-${c.rowIdx}-${normalizeBadgeKey(badgeNo) || c.rowIdx}`,
      badgeNo,
      branch: c.branch,
      name: c.name,
      proposalIncentiveUsd: c.proposalIncentiveUsd,
      transportationUsd: c.transportationUsd,
      proposalIncentiveIqd: c.proposalIncentiveIqd,
      transportationIqd: c.transportationIqd,
      bonusIqd: c.bonusIqd,
      role,
      segment,
      positionLabel: getPositionLabel(role),
      source: 'FinalIncentive',
      rawMetrics:
        hasExplicitBadge || (c.rawTransUsd > 0 && c.rawTransUsd !== c.transportationUsd)
          ? {
              activeLoans: 0,
              principalOutstanding: 0,
              disbursedCount: 0,
              disbursedUsd: 0,
              disbursedDinar: 0,
              par30Pct: 0,
              totalPoints: 0,
              pointsWithMin: 0,
              rawTransportationUsd:
                c.rawTransUsd > 0 && c.rawTransUsd !== c.transportationUsd
                  ? c.rawTransUsd
                  : undefined,
              hasExplicitBadge: hasExplicitBadge || undefined,
            }
          : undefined,
    });
  }

  if (rows.length === 0) {
    throw new Error(
      `لم يتم العثور على صفوف موظفين صالحة في ورقة "${sheetName}".`
    );
  }

  return {
    rows,
    sheetName,
    detectedExchangeRate,
    roleCounts,
    excludedCount,
  };
}

/**
 * Re-validates roles of previously cached FinalIncentive rows on startup so
 * stale localStorage rows from older parser versions self-heal automatically.
 */
export function repairStoredFinalIncentiveRows(rows: IncentiveRow[]): IncentiveRow[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  const filtered = rows.filter(
    (r) =>
      r.source !== 'FinalIncentive' ||
      (!isDriverOrSlcValue(r.name) &&
        !isDriverOrSlcValue(r.branch) &&
        !isDriverOrSlcValue(r.positionLabel) &&
        !isDriverOrSlcValue(r.badgeNo))
  );
  if (filtered.length === 0) return [];

  let lastKnownLoIdx = -1;
  const hints = filtered.map((r) => {
    const knownHint = isKnownFinalIncentiveEmployee(r.name);
    const isGreenNewLo =
      r.transportationIqd === 0 &&
      r.transportationUsd === 0 &&
      (r.proposalIncentiveIqd === 180000 ||
        (r.proposalIncentiveUsd === 118 &&
          r.proposalIncentiveIqd >= 175000 &&
          r.proposalIncentiveIqd <= 185000));
    return { knownHint, isGreenNewLo };
  });

  for (let i = 0; i < filtered.length; i++) {
    if (filtered[i].source !== 'FinalIncentive') continue;
    if (hints[i].knownHint === 'LO' || hints[i].isGreenNewLo) {
      lastKnownLoIdx = i;
    }
  }

  const isPostLoBlockSignal = (idx: number): boolean => {
    const r = filtered[idx];
    const h = hints[idx];
    return (
      h.knownHint === 'LOS' ||
      h.knownHint === 'CO' ||
      h.knownHint === 'SUPPORT' ||
      (r.transportationIqd === 0 &&
        r.transportationUsd === 0 &&
        !h.isGreenNewLo &&
        r.proposalIncentiveIqd > 0)
    );
  };

  let postLoStartIdx = -1;
  if (lastKnownLoIdx >= 0) {
    for (let i = lastKnownLoIdx + 1; i < filtered.length; i++) {
      const r = filtered[i];
      if (r.source !== 'FinalIncentive') continue;
      if (!isPostLoBlockSignal(i)) continue;

      let hasRegularLoAhead = false;
      let nextFinalIdx = -1;
      for (let j = i + 1; j < filtered.length; j++) {
        if (filtered[j].source !== 'FinalIncentive') continue;
        if (nextFinalIdx === -1) nextFinalIdx = j;
        const rem = filtered[j];
        const remHint = hints[j].knownHint;
        const remBranch = normalizeBranchName(rem.branch);
        if (
          (rem.transportationIqd > 0 || rem.transportationUsd > 0) &&
          remHint !== 'SUPPORT' &&
          remBranch !== 'Main Office' &&
          remBranch !== 'Erbil'
        ) {
          hasRegularLoAhead = true;
          break;
        }
      }

      const consecutiveSignals =
        nextFinalIdx >= 0 && isPostLoBlockSignal(nextFinalIdx);
      if (consecutiveSignals || !hasRegularLoAhead) {
        postLoStartIdx = i;
        break;
      }
    }
  } else {
    const fiIndices = filtered
      .map((r, idx) => (r.source === 'FinalIncentive' ? idx : -1))
      .filter((idx) => idx >= 0);
    for (let k = 0; k <= fiIndices.length - 3; k++) {
      const isZeroTransSupervisor = (idx: number) => {
        const r = filtered[idx];
        return (
          r.transportationIqd === 0 &&
          r.transportationUsd === 0 &&
          !hints[idx].isGreenNewLo &&
          r.proposalIncentiveIqd > 0
        );
      };
      if (
        isZeroTransSupervisor(fiIndices[k]) &&
        isZeroTransSupervisor(fiIndices[k + 1]) &&
        isZeroTransSupervisor(fiIndices[k + 2])
      ) {
        postLoStartIdx = fiIndices[k];
        break;
      }
    }
  }

  return filtered.map((r, i) => {
    if (r.source !== 'FinalIncentive' || r.rawMetrics?.isManuallyEdited) {
      return r;
    }
    const normalizedBranch = normalizeBranchName(r.branch);
    const inPostLoSection = postLoStartIdx >= 0 && i >= postLoStartIdx;
    const repairedRole = classifyFinalIncentiveRole(
      r.name,
      normalizedBranch,
      r.transportationUsd,
      r.transportationIqd,
      inPostLoSection,
      undefined,
      r.proposalIncentiveIqd,
      r.proposalIncentiveUsd
    );
    const repairedSegment: SegmentType =
      repairedRole === 'LOS' ? 'LOS' : repairedRole === 'LO' ? 'Micro' : 'Other';
    if (
      repairedRole === r.role &&
      normalizedBranch === r.branch &&
      repairedSegment === r.segment
    ) {
      return r;
    }
    return {
      ...r,
      branch: normalizedBranch,
      role: repairedRole,
      segment: repairedSegment,
      positionLabel: getPositionLabel(repairedRole),
    };
  });
}

export async function parseFinalIncentiveWorkbook(
  file: File,
  config: FormulaConfig,
  usedBadges: Set<string>,
  badgeCounters: { nextLo: number; nextLos: number }
): Promise<ParsedFinalIncentiveResult> {
  const fileName = file.name.toLowerCase();
  if (fileName.endsWith('.csv') || fileName.endsWith('.txt')) {
    const matrix = await readSpreadsheetMatrix(file);
    return parseFinalIncentiveMatrix(
      matrix,
      file.name,
      config,
      usedBadges,
      badgeCounters
    );
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;

  const targetSheetName =
    sheetNames.find((s) => s.trim().toLowerCase() === 'final incentive') ||
    sheetNames.find((s) => /^final[\s_-]*incentive$/i.test(s.trim()));

  if (!targetSheetName) {
    throw new Error(
      `لم يتم العثور على ورقة باسم "Final Incentive" في هذا الملف. الأوراق الموجودة: ${sheetNames.join('، ')}`
    );
  }

  const sheet = workbook.Sheets[targetSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
  });

  // Expand single-column vertical merges (e.g., if Branch column uses merged cells)
  const merges = sheet['!merges'] || [];
  for (const merge of merges) {
    if (merge.s.c === merge.e.c && merge.e.r > merge.s.r) {
      const topVal = rawMatrix[merge.s.r]?.[merge.s.c];
      if (topVal !== undefined && String(topVal).trim() !== '') {
        for (let r = merge.s.r + 1; r <= Math.min(merge.e.r, rawMatrix.length - 1); r++) {
          if (rawMatrix[r] && String(rawMatrix[r][merge.s.c] ?? '').trim() === '') {
            rawMatrix[r][merge.s.c] = topVal;
          }
        }
      }
    }
  }

  return parseFinalIncentiveMatrix(
    rawMatrix,
    targetSheetName,
    config,
    usedBadges,
    badgeCounters
  );
}

export function buildEmployeeDirectory(
  rows: IncentiveRow[],
  existingDirectory: Record<string, EmployeeDirectoryEntry> = {}
): Record<string, EmployeeDirectoryEntry> {
  const next: Record<string, EmployeeDirectoryEntry> = {};
  for (const entry of Object.values(existingDirectory)) {
    const badgeKey = normalizeBadgeKey(entry.badgeNo);
    if (!badgeKey) continue;
    next[badgeKey] = entry;
  }
  for (const r of rows) {
    const badgeKey = normalizeBadgeKey(r.badgeNo);
    if (!badgeKey) continue;
    next[badgeKey] = {
      name: r.name,
      badgeNo: r.badgeNo,
      branch: r.branch,
      role: r.role,
      segment: r.segment,
      positionLabel: r.positionLabel,
    };
  }
  return next;
}

export interface MonthlyMergeResult {
  mergedRows: IncentiveRow[];
  updatedDirectory: Record<string, EmployeeDirectoryEntry>;
  matchedExistingCount: number;
  addedNewCount: number;
  missingBadgeCount: number;
}

/**
 * Merges a newly uploaded month's Final Incentive rows with the existing
 * employee roster & directory keyed strictly by Badge No:
 * - Rows with an explicit Badge No matching an existing saved employee keep the
 *   stored name, badgeNo, role, segment, and positionLabel while updating payouts.
 * - Rows without a Badge No in the sheet keep badgeNo = '' so the UI prompts
 *   the user to enter and save Badge Numbers after import.
 */
export function mergeMonthlyFinalIncentiveRows(
  incomingRows: IncentiveRow[],
  existingRows: IncentiveRow[],
  directory: Record<string, EmployeeDirectoryEntry>,
  permanentRecords: PermanentBadgeRecord[] = []
): MonthlyMergeResult {
  const knownByBadge = new Map<string, EmployeeDirectoryEntry>();
  const permLookup = buildPermanentLookup(permanentRecords, 'incentives');

  for (const entry of Object.values(directory)) {
    const bKey = normalizeBadgeKey(entry.badgeNo);
    if (bKey) knownByBadge.set(bKey, entry);
  }
  for (const r of existingRows) {
    const bKey = normalizeBadgeKey(r.badgeNo);
    if (!bKey) continue;
    knownByBadge.set(bKey, {
      name: r.name,
      badgeNo: r.badgeNo,
      branch: r.branch,
      role: r.role,
      segment: r.segment,
      positionLabel: r.positionLabel,
    });
  }

  let matchedExistingCount = 0;
  let addedNewCount = 0;
  let missingBadgeCount = 0;
  const incomingBadgeKeys = new Set<string>();
  const isFirstUpload = knownByBadge.size === 0 && permanentRecords.length === 0;

  const mergedSheetRows: IncentiveRow[] = incomingRows.map((incoming) => {
    const rawBadge = incoming.badgeNo.trim();
    const badgeKey = normalizeBadgeKey(rawBadge);

    // 1. Permanent locked directory match (by Badge No OR by saved Name/Alias) — NEVER overwritten by new sheets
    const permHit = findPermanentMatch(permLookup, rawBadge, incoming.name);
    if (permHit) {
      const permKey = normalizeBadgeKey(permHit.badge_no);
      const existingDir = permKey ? knownByBadge.get(permKey) : undefined;
      matchedExistingCount++;
      if (permKey) incomingBadgeKeys.add(permKey);
      return {
        ...incoming,
        badgeNo: permHit.badge_no,
        name: permHit.canonical_name,
        branch: permHit.branch || existingDir?.branch || incoming.branch,
        role: (existingDir?.role || incoming.role),
        segment: existingDir?.segment || incoming.segment,
        positionLabel: existingDir?.positionLabel || incoming.positionLabel,
      };
    }

    if (!badgeKey) {
      missingBadgeCount++;
      addedNewCount++;
      return {
        ...incoming,
        badgeNo: '',
      };
    }

    const existing = knownByBadge.get(badgeKey);
    if (existing) {
      matchedExistingCount++;
      incomingBadgeKeys.add(normalizeBadgeKey(existing.badgeNo));
      return {
        ...incoming,
        name: existing.name,
        badgeNo: existing.badgeNo,
        role: existing.role,
        segment: existing.segment,
        positionLabel: existing.positionLabel,
      };
    }

    addedNewCount++;
    incomingBadgeKeys.add(badgeKey);

    return {
      ...incoming,
      badgeNo: rawBadge,
    };
  });

  // Preserve manually added employees not present in the uploaded sheet (compared by Badge No)
  const remainingManualRows = existingRows.filter((r) => {
    if (r.source !== 'Manual') return false;
    const bKey = normalizeBadgeKey(r.badgeNo);
    return !bKey || !incomingBadgeKeys.has(bKey);
  });

  const mergedRows = [...mergedSheetRows, ...remainingManualRows];
  const updatedDirectory = buildEmployeeDirectory(mergedRows, directory);

  return {
    mergedRows,
    updatedDirectory,
    matchedExistingCount,
    addedNewCount: isFirstUpload ? mergedSheetRows.length : addedNewCount,
    missingBadgeCount,
  };
}

/**
 * Applies user-entered Badge Numbers after importing a sheet, comparing each
 * entered Badge No against the pre-import saved Employee Directory (by Badge No),
 * preserving existing canonical employee metadata on match and saving all rows.
 */
export function applyBadgeAssignmentsToIncentives(
  currentRows: IncentiveRow[],
  badgeMap: Record<string, string>,
  baselineDirectory: Record<string, EmployeeDirectoryEntry>
): MonthlyMergeResult {
  const knownByBadge = new Map<string, EmployeeDirectoryEntry>();
  for (const entry of Object.values(baselineDirectory)) {
    const bKey = normalizeBadgeKey(entry.badgeNo);
    if (bKey) knownByBadge.set(bKey, entry);
  }

  let matchedExistingCount = 0;
  let addedNewCount = 0;
  let missingBadgeCount = 0;

  const mergedRows: IncentiveRow[] = currentRows.map((row) => {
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

    const existing = knownByBadge.get(bKey);
    if (existing) {
      matchedExistingCount++;
      return {
        ...row,
        name: existing.name,
        badgeNo: existing.badgeNo,
        role: existing.role,
        segment: existing.segment,
        positionLabel: existing.positionLabel,
      };
    }

    addedNewCount++;
    return {
      ...row,
      badgeNo: assignedRaw,
    };
  });

  const updatedDirectory = buildEmployeeDirectory(mergedRows, baselineDirectory);

  return {
    mergedRows,
    updatedDirectory,
    matchedExistingCount,
    addedNewCount,
    missingBadgeCount,
  };
}


