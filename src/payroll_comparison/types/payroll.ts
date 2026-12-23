export type Language = 'ar' | 'en';

export type FieldDataType = 'number' | 'date' | 'text';

export type DiffStatus =
  | 'matched'
  | 'numeric_diff'
  | 'blank_vs_zero'
  | 'blank_vs_value'
  | 'date_diff'
  | 'text_diff'
  | 'type_mismatch';

export type EmployeeOverallStatus =
  | 'matched'
  | 'different'
  | 'only_manual'
  | 'only_hr';

export type AppView =
  | 'upload'
  | 'mapping'
  | 'summary'
  | 'columns'
  | 'matrix'
  | 'missing';

export interface ColumnInfo {
  index: number;
  header: string;
  normalizedHeader: string;
  inferredType: FieldDataType;
  sampleValues: string[];
  nonEmptyCount: number;
}

export interface ParsedSheet {
  name: string;
  totalRows: number;
  headerRowIndex: number; // 0-based index into rawRows
  rawRows: unknown[][];
  rawFormattedRows: string[][];
  rawDates?: unknown[][];
  columns: ColumnInfo[];
  records: ParsedRecord[];
}

export interface ParsedRecord {
  excelRowNumber: number; // 1-based Excel row number
  cells: Record<number, RawCellValue>; // column index -> raw cell info
}

export interface RawCellValue {
  raw: unknown;
  formatted: string;
  isBlank: boolean;
  isFormulaError: boolean;
  cellType?: string; // xlsx cell type: n, s, b, d, e, z
  numFmt?: string;
}

export interface UploadedPayrollFile {
  id: 'manual' | 'hr';
  fileName: string;
  fileSize: number;
  buffer: ArrayBuffer;
  sheetNames: string[];
  selectedSheet: string;
  headerRowIndex: number; // 0-based
  parsedSheet: ParsedSheet;
  uploadedAt: Date;
}

export interface ColumnMappingEntry {
  id: string;
  label: string; // Display name for report
  manualColIndex: number | null;
  hrColIndex: number | null;
  manualHeader: string | null;
  hrHeader: string | null;
  dataType: FieldDataType;
  enabled: boolean;
  autoMatched: boolean;
  confidence: number; // 0..1
  canonicalKey?: string;
}

export interface MappingConfig {
  manualIdColIndex: number | null;
  hrIdColIndex: number | null;
  manualNameColIndex: number | null;
  hrNameColIndex: number | null;
  normalizeLeadingZeros: boolean;
  ignoreDecimals: boolean;
  numericTolerance: number;
  columns: ColumnMappingEntry[];
}

export interface DuplicateIdWarning {
  source: 'manual' | 'hr';
  canonicalId: string;
  rawIds: string[];
  excelRows: number[];
  names: string[];
}

export interface NormalizedCellValue {
  isBlank: boolean;
  kind: 'blank' | 'number' | 'date' | 'text';
  numberValue: number | null;
  dateISO: string | null; // YYYY-MM-DD
  textValue: string; // trimmed & collapsed spaces
  displayValue: string;
  originalFormatted: string;
}

export interface CellComparison {
  mappingId: string;
  columnLabel: string;
  dataType: FieldDataType;
  manual: NormalizedCellValue;
  hr: NormalizedCellValue;
  isDifferent: boolean;
  status: DiffStatus;
  numericDiff: number | null; // manual - hr
  percentDiff: number | null;
}

export interface EmployeeComparisonRow {
  canonicalId: string;
  displayId: string;
  manualDisplayId: string | null;
  hrDisplayId: string | null;
  employeeName: string;
  manualName: string | null;
  hrName: string | null;
  nameMismatch: boolean;
  manualRowNumber: number | null;
  hrRowNumber: number | null;
  status: EmployeeOverallStatus;
  diffCount: number;
  financialDiffCount: number;
  cells: Record<string, CellComparison>;
  hasDuplicateWarning: boolean;
  duplicateRowsNote?: string;
}

export interface ColumnDiffItem {
  canonicalId: string;
  displayId: string;
  employeeName: string;
  manualRowNumber: number | null;
  hrRowNumber: number | null;
  comparison: CellComparison;
}

export interface ColumnReport {
  mappingId: string;
  label: string;
  manualHeader: string;
  hrHeader: string;
  dataType: FieldDataType;
  comparedCount: number;
  matchedCount: number;
  diffCount: number;
  blankVsZeroCount: number;
  manualTotal: number | null;
  hrTotal: number | null;
  totalDiff: number | null;
  differences: ColumnDiffItem[];
}

export interface ComparisonSummary {
  totalManualEmployees: number;
  totalHrEmployees: number;
  totalUniqueEmployees: number;
  matchedEmployeesCount: number;
  employeesWithDiffsCount: number;
  employeesMultiDiffCount: number;
  onlyInManualCount: number;
  onlyInHrCount: number;
  totalDifferencesCount: number;
  totalFinancialDifferencesCount: number;
  columnsComparedCount: number;
  columnsWithDiffsCount: number;
  duplicateWarningsCount: number;
  unmappedManualColumns: ColumnInfo[];
  unmappedHrColumns: ColumnInfo[];
}

export interface ComparisonResult {
  comparedAt: Date;
  manualFileName: string;
  manualSheetName: string;
  hrFileName: string;
  hrSheetName: string;
  mappingConfig: MappingConfig;
  summary: ComparisonSummary;
  columnReports: ColumnReport[];
  employees: EmployeeComparisonRow[];
  onlyInManual: EmployeeComparisonRow[];
  onlyInHr: EmployeeComparisonRow[];
  matchedEmployees: EmployeeComparisonRow[];
  duplicateWarnings: DuplicateIdWarning[];
  activeMappings: ColumnMappingEntry[];
}
