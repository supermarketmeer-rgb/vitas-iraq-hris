import type {
  CellComparison,
  ColumnDiffItem,
  ColumnInfo,
  ColumnMappingEntry,
  ColumnReport,
  ComparisonResult,
  ComparisonSummary,
  DiffStatus,
  DuplicateIdWarning,
  EmployeeComparisonRow,
  MappingConfig,
  ParsedRecord,
  ParsedSheet,
  UploadedPayrollFile,
} from '../types/payroll';
import {
  canonicalizeEmployeeId,
  cleanText,
  formatNumber,
  normalizeCellValue,
  parseNumberValue,
  roundFloat,
} from './normalizers';

function applyDecimalMode(val: number, ignoreDecimals: boolean): number {
  const out = ignoreDecimals ? Math.round(val) : roundFloat(val, 6);
  return Object.is(out, -0) ? 0 : out;
}

/** Scan a sheet for duplicate Employee IDs before running the comparison. */
export function detectDuplicateIds(
  sheet: ParsedSheet,
  source: 'manual' | 'hr',
  idColIndex: number | null,
  nameColIndex: number | null,
  normalizeLeadingZeros: boolean,
): DuplicateIdWarning[] {
  if (idColIndex === null) return [];

  const groups = new Map<
    string,
    { rawIds: string[]; excelRows: number[]; names: string[] }
  >();

  for (const record of sheet.records) {
    const idCell = record.cells[idColIndex];
    const canonical = canonicalizeEmployeeId(idCell, normalizeLeadingZeros);
    if (!canonical) continue;

    const rawId = cleanText(idCell?.formatted || idCell?.raw);
    const name =
      nameColIndex !== null
        ? cleanText(record.cells[nameColIndex]?.formatted || record.cells[nameColIndex]?.raw)
        : '';

    const existing = groups.get(canonical);
    if (existing) {
      existing.rawIds.push(rawId);
      existing.excelRows.push(record.excelRowNumber);
      existing.names.push(name);
    } else {
      groups.set(canonical, {
        rawIds: [rawId],
        excelRows: [record.excelRowNumber],
        names: [name],
      });
    }
  }

  const warnings: DuplicateIdWarning[] = [];
  for (const [canonicalId, group] of groups.entries()) {
    if (group.excelRows.length > 1) {
      warnings.push({
        source,
        canonicalId,
        rawIds: group.rawIds,
        excelRows: group.excelRows,
        names: group.names,
      });
    }
  }

  return warnings;
}

/** Return columns from a sheet that are NOT used as ID, Name, or enabled/configured comparison mappings. */
export function getUnmappedColumns(
  manualSheet: ParsedSheet,
  hrSheet: ParsedSheet,
  mapping: MappingConfig,
): { unmappedManual: ColumnInfo[]; unmappedHr: ColumnInfo[] } {
  const manualMapped = new Set<number>();
  const hrMapped = new Set<number>();

  if (mapping.manualIdColIndex !== null) manualMapped.add(mapping.manualIdColIndex);
  if (mapping.hrIdColIndex !== null) hrMapped.add(mapping.hrIdColIndex);
  if (mapping.manualNameColIndex !== null) manualMapped.add(mapping.manualNameColIndex);
  if (mapping.hrNameColIndex !== null) hrMapped.add(mapping.hrNameColIndex);

  for (const col of mapping.columns) {
    if (!col.enabled) continue;
    if (col.manualColIndex !== null) manualMapped.add(col.manualColIndex);
    if (col.hrColIndex !== null) hrMapped.add(col.hrColIndex);
  }

  return {
    unmappedManual: manualSheet.columns.filter((c) => !manualMapped.has(c.index)),
    unmappedHr: hrSheet.columns.filter((c) => !hrMapped.has(c.index)),
  };
}

/** Compare two normalized values strictly distinguishing Blank vs Zero. */
function compareNormalizedCell(
  manualRaw: ParsedRecord['cells'][number] | undefined,
  hrRaw: ParsedRecord['cells'][number] | undefined,
  mapping: ColumnMappingEntry,
  tolerance: number,
  ignoreDecimals: boolean,
): CellComparison {
  const manual = normalizeCellValue(manualRaw, mapping.dataType);
  const hr = normalizeCellValue(hrRaw, mapping.dataType);
  const maxFrac = ignoreDecimals ? 0 : 2;

  if (manual.kind === 'number' && manual.numberValue !== null) {
    manual.numberValue = applyDecimalMode(manual.numberValue, ignoreDecimals);
    manual.displayValue = formatNumber(manual.numberValue, maxFrac);
  }
  if (hr.kind === 'number' && hr.numberValue !== null) {
    hr.numberValue = applyDecimalMode(hr.numberValue, ignoreDecimals);
    hr.displayValue = formatNumber(hr.numberValue, maxFrac);
  }

  let isDifferent = false;
  let status: DiffStatus = 'matched';
  let numericDiff: number | null = null;
  let percentDiff: number | null = null;

  // For numeric columns, treat Blank as 0 before comparing
  if (mapping.dataType === 'number') {
    if (manual.isBlank) {
      manual.isBlank = false;
      manual.kind = 'number';
      manual.numberValue = 0;
      manual.displayValue = '0';
    }
    if (hr.isBlank) {
      hr.isBlank = false;
      hr.kind = 'number';
      hr.numberValue = 0;
      hr.displayValue = '0';
    }
  }

  // Case 1: Both blank => matched
  if (manual.isBlank && hr.isBlank) {
    isDifferent = false;
    status = 'matched';
  }
  // Case 2: One blank, one non-blank
  else if (manual.isBlank !== hr.isBlank) {
    const present = manual.isBlank ? hr : manual;
    const presentRaw = manual.isBlank ? hrRaw : manualRaw;
    const parsedPresentNum =
      present.kind === 'number' && present.numberValue !== null
        ? present.numberValue
        : mapping.dataType !== 'date'
          ? parseNumberValue(presentRaw?.raw, presentRaw?.formatted)
          : null;

    if (parsedPresentNum !== null) {
      const safeNum = applyDecimalMode(parsedPresentNum, ignoreDecimals);
      if (manual.isBlank) {
        manual.isBlank = false;
        manual.kind = 'number';
        manual.numberValue = 0;
        manual.displayValue = '0';
        hr.numberValue = safeNum;
        hr.displayValue = formatNumber(safeNum, maxFrac);
      } else {
        hr.isBlank = false;
        hr.kind = 'number';
        hr.numberValue = 0;
        hr.displayValue = '0';
        manual.numberValue = safeNum;
        manual.displayValue = formatNumber(safeNum, maxFrac);
      }
      if (Math.abs(safeNum) <= numericTolerance) {
        isDifferent = false;
        status = 'matched';
        numericDiff = 0;
      } else {
        isDifferent = true;
        status = 'numeric_diff';
        const mVal = manual.numberValue ?? 0;
        const hVal = hr.numberValue ?? 0;
        numericDiff = applyDecimalMode(mVal - hVal, ignoreDecimals);
      }
    } else {
      isDifferent = true;
      status = 'blank_vs_value';
    }
  }
  // Case 3: Both numeric (either typed as number OR both cells parse cleanly as numbers)
  else if (manual.kind === 'number' && hr.kind === 'number') {
    const mVal = manual.numberValue ?? 0;
    const hVal = hr.numberValue ?? 0;
    const diff = applyDecimalMode(mVal - hVal, ignoreDecimals);
    const effectiveTol = ignoreDecimals ? 0 : tolerance;
    if (Math.abs(diff) <= effectiveTol) {
      isDifferent = false;
      status = 'matched';
      numericDiff = 0;
    } else {
      isDifferent = true;
      status = 'numeric_diff';
      numericDiff = diff;
      if (Math.abs(hVal) > 1e-9) {
        percentDiff = roundFloat((diff / Math.abs(hVal)) * 100, 2);
      }
    }
  }
  // Case 4: Both dates
  else if (manual.kind === 'date' && hr.kind === 'date') {
    if (manual.dateISO === hr.dateISO) {
      isDifferent = false;
      status = 'matched';
    } else {
      isDifferent = true;
      status = 'date_diff';
    }
  }
  // Case 5: Fallback numeric check when comparing two non-date cells whose values are actually numbers
  else if (mapping.dataType !== 'date') {
    const mNum = manual.numberValue ?? parseNumberValue(manualRaw?.raw, manualRaw?.formatted);
    const hNum = hr.numberValue ?? parseNumberValue(hrRaw?.raw, hrRaw?.formatted);
    if (mNum !== null && hNum !== null) {
      const mSafe = applyDecimalMode(mNum, ignoreDecimals);
      const hSafe = applyDecimalMode(hNum, ignoreDecimals);
      manual.numberValue = mSafe;
      manual.displayValue = formatNumber(mSafe, maxFrac);
      hr.numberValue = hSafe;
      hr.displayValue = formatNumber(hSafe, maxFrac);
      const diff = applyDecimalMode(mSafe - hSafe, ignoreDecimals);
      const effectiveTol = ignoreDecimals ? 0 : tolerance;
      if (Math.abs(diff) <= effectiveTol) {
        isDifferent = false;
        status = 'matched';
        numericDiff = 0;
      } else {
        isDifferent = true;
        status = 'numeric_diff';
        numericDiff = diff;
        if (Math.abs(hSafe) > 1e-9) {
          percentDiff = roundFloat((diff / Math.abs(hSafe)) * 100, 2);
        }
      }
    } else if (manual.kind !== hr.kind) {
      isDifferent = true;
      status = 'type_mismatch';
    } else if (manual.textValue.toLowerCase() === hr.textValue.toLowerCase()) {
      isDifferent = false;
      status = 'matched';
    } else {
      isDifferent = true;
      status = 'text_diff';
    }
  }
  // Case 6: Mixed kinds (e.g. date vs text)
  else if (manual.kind !== hr.kind) {
    isDifferent = true;
    status = 'type_mismatch';
  }
  // Case 7: Both text (trimmed & collapsed spaces, case-insensitive)
  else {
    if (manual.textValue.toLowerCase() === hr.textValue.toLowerCase()) {
      isDifferent = false;
      status = 'matched';
    } else {
      isDifferent = true;
      status = 'text_diff';
    }
  }

  return {
    mappingId: mapping.id,
    columnLabel: mapping.label,
    dataType: mapping.dataType,
    manual,
    hr,
    isDifferent,
    status,
    numericDiff,
    percentDiff,
  };
}

/** Run the complete payroll comparison engine. */
export function runPayrollComparison(
  manualFile: UploadedPayrollFile,
  hrFile: UploadedPayrollFile,
  mapping: MappingConfig,
): ComparisonResult {
  if (mapping.manualIdColIndex === null || mapping.hrIdColIndex === null) {
    throw new Error('Employee ID column must be mapped in both files.');
  }

  const manualSheet = manualFile.parsedSheet;
  const hrSheet = hrFile.parsedSheet;

  const activeMappings = mapping.columns.filter(
    (c) => c.enabled && c.manualColIndex !== null && c.hrColIndex !== null,
  );

  // Detect duplicate IDs in both files
  const manualDupes = detectDuplicateIds(
    manualSheet,
    'manual',
    mapping.manualIdColIndex,
    mapping.manualNameColIndex,
    mapping.normalizeLeadingZeros,
  );
  const hrDupes = detectDuplicateIds(
    hrSheet,
    'hr',
    mapping.hrIdColIndex,
    mapping.hrNameColIndex,
    mapping.normalizeLeadingZeros,
  );
  const duplicateWarnings = [...manualDupes, ...hrDupes];
  const dupLookup = new Map<string, DuplicateIdWarning[]>();
  for (const d of duplicateWarnings) {
    const arr = dupLookup.get(d.canonicalId) ?? [];
    arr.push(d);
    dupLookup.set(d.canonicalId, arr);
  }

  // Index records strictly by canonical Employee ID (order-independent!)
  const manualMap = new Map<string, ParsedRecord>();
  for (const rec of manualSheet.records) {
    const id = canonicalizeEmployeeId(
      rec.cells[mapping.manualIdColIndex],
      mapping.normalizeLeadingZeros,
    );
    if (!id) continue;
    // Preserve first occurrence deterministically; duplicates are flagged via duplicateWarnings
    if (!manualMap.has(id)) {
      manualMap.set(id, rec);
    }
  }

  const hrMap = new Map<string, ParsedRecord>();
  for (const rec of hrSheet.records) {
    const id = canonicalizeEmployeeId(
      rec.cells[mapping.hrIdColIndex],
      mapping.normalizeLeadingZeros,
    );
    if (!id) continue;
    if (!hrMap.has(id)) {
      hrMap.set(id, rec);
    }
  }

  const allIds = Array.from(new Set([...manualMap.keys(), ...hrMap.keys()]));
  // Sort numerically when both IDs are pure integers, else lexicographically
  allIds.sort((a, b) => {
    const aNum = /^\d+$/.test(a);
    const bNum = /^\d+$/.test(b);
    if (aNum && bNum) return Number(a) - Number(b);
    return a.localeCompare(b, undefined, { numeric: true });
  });

  const employees: EmployeeComparisonRow[] = [];
  const onlyInManual: EmployeeComparisonRow[] = [];
  const onlyInHr: EmployeeComparisonRow[] = [];
  const matchedEmployees: EmployeeComparisonRow[] = [];

  // Initialize column report buckets
  const colDiffsMap = new Map<string, ColumnDiffItem[]>();
  const colMatchedCount = new Map<string, number>();
  const colComparedCount = new Map<string, number>();
  const colBlankZeroCount = new Map<string, number>();
  const colManualSum = new Map<string, number>();
  const colHrSum = new Map<string, number>();

  for (const m of activeMappings) {
    colDiffsMap.set(m.id, []);
    colMatchedCount.set(m.id, 0);
    colComparedCount.set(m.id, 0);
    colBlankZeroCount.set(m.id, 0);
    colManualSum.set(m.id, 0);
    colHrSum.set(m.id, 0);
  }

  let totalDifferencesCount = 0;
  let totalFinancialDifferencesCount = 0;

  for (const canonicalId of allIds) {
    const mRec = manualMap.get(canonicalId);
    const hRec = hrMap.get(canonicalId);

    const manualDisplayId = mRec
      ? cleanText(mRec.cells[mapping.manualIdColIndex]?.formatted || mRec.cells[mapping.manualIdColIndex]?.raw)
      : null;
    const hrDisplayId = hRec
      ? cleanText(hRec.cells[mapping.hrIdColIndex]?.formatted || hRec.cells[mapping.hrIdColIndex]?.raw)
      : null;

    const manualName =
      mRec && mapping.manualNameColIndex !== null
        ? cleanText(mRec.cells[mapping.manualNameColIndex]?.formatted || mRec.cells[mapping.manualNameColIndex]?.raw)
        : null;
    const hrName =
      hRec && mapping.hrNameColIndex !== null
        ? cleanText(hRec.cells[mapping.hrNameColIndex]?.formatted || hRec.cells[mapping.hrNameColIndex]?.raw)
        : null;

    const employeeName = manualName || hrName || '—';
    const nameMismatch =
      Boolean(manualName && hrName) &&
      manualName!.toLowerCase() !== hrName!.toLowerCase();

    const dupInfo = dupLookup.get(canonicalId);
    const hasDuplicateWarning = Boolean(dupInfo && dupInfo.length > 0);
    const duplicateRowsNote = hasDuplicateWarning
      ? dupInfo!
          .map((d) => `${d.source === 'manual' ? 'Manual' : 'HR'} rows: ${d.excelRows.join(', ')}`)
          .join(' | ')
      : undefined;

    const cells: Record<string, CellComparison> = {};

    if (mRec && hRec) {
      let diffCount = 0;
      let financialDiffCount = 0;

      for (const m of activeMappings) {
        const cmp = compareNormalizedCell(
          mRec.cells[m.manualColIndex!],
          hRec.cells[m.hrColIndex!],
          m,
          mapping.numericTolerance,
          mapping.ignoreDecimals,
        );
        cells[m.id] = cmp;
        colComparedCount.set(m.id, (colComparedCount.get(m.id) ?? 0) + 1);

        if (m.dataType === 'number') {
          if (cmp.manual.numberValue !== null) {
            colManualSum.set(m.id, roundFloat((colManualSum.get(m.id) ?? 0) + cmp.manual.numberValue, 6));
          }
          if (cmp.hr.numberValue !== null) {
            colHrSum.set(m.id, roundFloat((colHrSum.get(m.id) ?? 0) + cmp.hr.numberValue, 6));
          }
        }

        if (cmp.isDifferent) {
          diffCount++;
          totalDifferencesCount++;
          if (m.dataType === 'number') {
            financialDiffCount++;
            totalFinancialDifferencesCount++;
          }
          if (cmp.status === 'blank_vs_zero') {
            colBlankZeroCount.set(m.id, (colBlankZeroCount.get(m.id) ?? 0) + 1);
          }
          colDiffsMap.get(m.id)!.push({
            canonicalId,
            displayId: manualDisplayId || hrDisplayId || canonicalId,
            employeeName,
            manualRowNumber: mRec.excelRowNumber,
            hrRowNumber: hRec.excelRowNumber,
            comparison: cmp,
          });
        } else {
          colMatchedCount.set(m.id, (colMatchedCount.get(m.id) ?? 0) + 1);
        }
      }

      const row: EmployeeComparisonRow = {
        canonicalId,
        displayId: manualDisplayId || hrDisplayId || canonicalId,
        manualDisplayId,
        hrDisplayId,
        employeeName,
        manualName,
        hrName,
        nameMismatch,
        manualRowNumber: mRec.excelRowNumber,
        hrRowNumber: hRec.excelRowNumber,
        status: diffCount > 0 ? 'different' : 'matched',
        diffCount,
        financialDiffCount,
        cells,
        hasDuplicateWarning,
        duplicateRowsNote,
      };

      employees.push(row);
      if (diffCount === 0) {
        matchedEmployees.push(row);
      }
    } else if (mRec && !hRec) {
      for (const m of activeMappings) {
        cells[m.id] = compareNormalizedCell(
          mRec.cells[m.manualColIndex!],
          undefined,
          m,
          mapping.numericTolerance,
          mapping.ignoreDecimals,
        );
      }
      const row: EmployeeComparisonRow = {
        canonicalId,
        displayId: manualDisplayId || canonicalId,
        manualDisplayId,
        hrDisplayId: null,
        employeeName,
        manualName,
        hrName: null,
        nameMismatch: false,
        manualRowNumber: mRec.excelRowNumber,
        hrRowNumber: null,
        status: 'only_manual',
        diffCount: 0,
        financialDiffCount: 0,
        cells,
        hasDuplicateWarning,
        duplicateRowsNote,
      };
      employees.push(row);
      onlyInManual.push(row);
    } else if (!mRec && hRec) {
      for (const m of activeMappings) {
        cells[m.id] = compareNormalizedCell(
          undefined,
          hRec.cells[m.hrColIndex!],
          m,
          mapping.numericTolerance,
          mapping.ignoreDecimals,
        );
      }
      const row: EmployeeComparisonRow = {
        canonicalId,
        displayId: hrDisplayId || canonicalId,
        manualDisplayId: null,
        hrDisplayId,
        employeeName,
        manualName: null,
        hrName,
        nameMismatch: false,
        manualRowNumber: null,
        hrRowNumber: hRec.excelRowNumber,
        status: 'only_hr',
        diffCount: 0,
        financialDiffCount: 0,
        cells,
        hasDuplicateWarning,
        duplicateRowsNote,
      };
      employees.push(row);
      onlyInHr.push(row);
    }
  }

  // Build per-column reports
  const columnReports: ColumnReport[] = activeMappings.map((m) => {
    const diffs = colDiffsMap.get(m.id) ?? [];
    const isNum = m.dataType === 'number';
    const mTotal = isNum ? roundFloat(colManualSum.get(m.id) ?? 0, 2) : null;
    const hTotal = isNum ? roundFloat(colHrSum.get(m.id) ?? 0, 2) : null;

    return {
      mappingId: m.id,
      label: m.label,
      manualHeader: m.manualHeader ?? '',
      hrHeader: m.hrHeader ?? '',
      dataType: m.dataType,
      comparedCount: colComparedCount.get(m.id) ?? 0,
      matchedCount: colMatchedCount.get(m.id) ?? 0,
      diffCount: diffs.length,
      blankVsZeroCount: colBlankZeroCount.get(m.id) ?? 0,
      manualTotal: mTotal,
      hrTotal: hTotal,
      totalDiff: isNum && mTotal !== null && hTotal !== null ? roundFloat(mTotal - hTotal, 2) : null,
      differences: diffs,
    };
  });

  const { unmappedManual, unmappedHr } = getUnmappedColumns(manualSheet, hrSheet, mapping);

  const employeesWithDiffsCount = employees.filter((e) => e.status === 'different').length;
  const employeesMultiDiffCount = employees.filter(
    (e) => e.status === 'different' && e.diffCount >= 2,
  ).length;
  const columnsWithDiffsCount = columnReports.filter((r) => r.diffCount > 0).length;

  const summary: ComparisonSummary = {
    totalManualEmployees: manualMap.size,
    totalHrEmployees: hrMap.size,
    totalUniqueEmployees: allIds.length,
    matchedEmployeesCount: matchedEmployees.length,
    employeesWithDiffsCount,
    employeesMultiDiffCount,
    onlyInManualCount: onlyInManual.length,
    onlyInHrCount: onlyInHr.length,
    totalDifferencesCount,
    totalFinancialDifferencesCount,
    columnsComparedCount: activeMappings.length,
    columnsWithDiffsCount,
    duplicateWarningsCount: duplicateWarnings.length,
    unmappedManualColumns: unmappedManual,
    unmappedHrColumns: unmappedHr,
  };

  return {
    comparedAt: new Date(),
    manualFileName: manualFile.fileName,
    manualSheetName: manualFile.selectedSheet,
    hrFileName: hrFile.fileName,
    hrSheetName: hrFile.selectedSheet,
    mappingConfig: mapping,
    summary,
    columnReports,
    employees,
    onlyInManual,
    onlyInHr,
    matchedEmployees,
    duplicateWarnings,
    activeMappings,
  };
}
