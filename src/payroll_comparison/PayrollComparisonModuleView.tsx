import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, GitCompareArrows } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UploadPanel } from './components/UploadPanel';
import { MappingPanel } from './components/MappingPanel';
import { SummaryView } from './components/SummaryView';
import { ColumnDiffView } from './components/ColumnDiffView';
import { EmployeeMatrixView } from './components/EmployeeMatrixView';
import { MissingEmployeesView } from './components/MissingEmployeesView';
import { EmployeeDetailDrawer } from './components/EmployeeDetailDrawer';
import type {
  AppView,
  ComparisonResult,
  Language,
  MappingConfig,
  UploadedPayrollFile,
} from './types/payroll';
import { autoMatchColumns } from './utils/columnMatcher';
import {
  detectDuplicateIds,
  runPayrollComparison,
} from './utils/comparisonEngine';
import { downloadComparisonExcel } from './utils/excelExporter';
import { parseSheetFromBuffer, readPayrollFile } from './utils/excelParser';
import { buildHrisSystemPayrollFile } from './utils/hrisPayrollSource';

const MODULE_TO_VIEW: Record<string, AppView> = {
  'payroll-comp-upload': 'upload',
  'payroll-comp-mapping': 'mapping',
  'payroll-comp-summary': 'summary',
  'payroll-comp-matrix': 'matrix',
  'payroll-comp-columns': 'columns',
  'payroll-comp-missing': 'missing',
};

const VIEW_TO_MODULE: Record<AppView, string> = {
  upload: 'payroll-comp-upload',
  mapping: 'payroll-comp-mapping',
  summary: 'payroll-comp-summary',
  matrix: 'payroll-comp-matrix',
  columns: 'payroll-comp-columns',
  missing: 'payroll-comp-missing',
};

// Module-level session store so switching between sidebar sub-pages preserves uploaded file & comparison results
interface ComparisonSessionState {
  selectedYear: number;
  selectedMonth: number;
  manualFile: UploadedPayrollFile | null;
  hrFile: UploadedPayrollFile | null;
  hrIsFinalized: boolean;
  mapping: MappingConfig | null;
  duplicatesAcknowledged: boolean;
  result: ComparisonResult | null;
  selectedColumnId: string | null;
  selectedEmployeeId: string | null;
}

const now = new Date();
const sessionStore: ComparisonSessionState = {
  selectedYear: now.getFullYear(),
  selectedMonth: now.getMonth() + 1,
  manualFile: null,
  hrFile: null,
  hrIsFinalized: false,
  mapping: null,
  duplicatesAcknowledged: false,
  result: null,
  selectedColumnId: null,
  selectedEmployeeId: null,
};

export const PayrollComparisonModuleView: React.FC = () => {
  const { activeModuleId, setActiveModuleId, theme, language, employees, appSettings } = useApp();
  const isDark = theme === 'dark';
  const lang: Language = language === 'en' ? 'en' : 'ar';
  const activeView: AppView = MODULE_TO_VIEW[activeModuleId] || 'upload';

  const [selectedYear, setSelectedYear] = useState<number>(sessionStore.selectedYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(sessionStore.selectedMonth);
  const [manualFile, setManualFile] = useState<UploadedPayrollFile | null>(sessionStore.manualFile);
  const [hrFile, setHrFile] = useState<UploadedPayrollFile | null>(sessionStore.hrFile);
  const [hrIsFinalized, setHrIsFinalized] = useState<boolean>(sessionStore.hrIsFinalized);
  const [mapping, setMapping] = useState<MappingConfig | null>(sessionStore.mapping);
  const [duplicatesAcknowledged, setDuplicatesAcknowledged] = useState<boolean>(
    sessionStore.duplicatesAcknowledged
  );
  const [result, setResult] = useState<ComparisonResult | null>(sessionStore.result);
  const [selectedColumnId, setSelectedColumnId] = useState<string | null>(
    sessionStore.selectedColumnId
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    sessionStore.selectedEmployeeId
  );

  const [isLoadingManual, setIsLoadingManual] = useState(false);
  const [isLoadingHr, setIsLoadingHr] = useState(false);
  const [errorManual, setErrorManual] = useState<string | null>(null);
  const [errorHr, setErrorHr] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Keep singleton store in sync
  useEffect(() => {
    sessionStore.selectedYear = selectedYear;
    sessionStore.selectedMonth = selectedMonth;
    sessionStore.manualFile = manualFile;
    sessionStore.hrFile = hrFile;
    sessionStore.hrIsFinalized = hrIsFinalized;
    sessionStore.mapping = mapping;
    sessionStore.duplicatesAcknowledged = duplicatesAcknowledged;
    sessionStore.result = result;
    sessionStore.selectedColumnId = selectedColumnId;
    sessionStore.selectedEmployeeId = selectedEmployeeId;
  }, [
    selectedYear,
    selectedMonth,
    manualFile,
    hrFile,
    hrIsFinalized,
    mapping,
    duplicatesAcknowledged,
    result,
    selectedColumnId,
    selectedEmployeeId,
  ]);

  const rebuildMapping = (
    nextManual: UploadedPayrollFile | null,
    nextHr: UploadedPayrollFile | null,
    currentLang: Language = lang
  ) => {
    setDuplicatesAcknowledged(false);
    setResult(null);
    setSelectedColumnId(null);
    setSelectedEmployeeId(null);

    if (nextManual && nextHr) {
      setMapping(autoMatchColumns(nextManual.parsedSheet, nextHr.parsedSheet, currentLang));
    } else {
      setMapping(null);
    }
  };

  const loadHrPayroll = async (year: number, month: number, preserveMapping = false) => {
    setIsLoadingHr(true);
    setErrorHr(null);
    try {
      const { file, isFinalized } = await buildHrisSystemPayrollFile(employees || [], year, month, appSettings);
      sessionStore.hrFile = file;
      sessionStore.hrIsFinalized = isFinalized;
      setHrFile(file);
      setHrIsFinalized(isFinalized);
      if (!preserveMapping || !mapping) {
        rebuildMapping(manualFile, file);
      } else if (
        sessionStore.result &&
        manualFile &&
        mapping.manualIdColIndex !== null &&
        mapping.hrIdColIndex !== null
      ) {
        const refreshedResult = runPayrollComparison(manualFile, file, mapping);
        sessionStore.result = refreshedResult;
        setResult(refreshedResult);
      }
      return file;
    } catch (err: any) {
      setErrorHr(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر تحميل بيانات البيرول من النظام.'
            : 'Failed to load HRIS system payroll.')
      );
      return null;
    } finally {
      setIsLoadingHr(false);
    }
  };

  // Always refresh HRIS Payroll on mount (so edits made in Payroll screen reflect immediately)
  useEffect(() => {
    if ((employees || []).length > 0) {
      loadHrPayroll(selectedYear, selectedMonth, Boolean(mapping));
    }
    const onAdjUpdate = () => {
      if ((employees || []).length > 0) {
        loadHrPayroll(selectedYear, selectedMonth, Boolean(mapping));
      }
    };
    window.addEventListener('vitas_payroll_adjustments_updated', onAdjUpdate);
    return () => window.removeEventListener('vitas_payroll_adjustments_updated', onAdjUpdate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees?.length, selectedYear, selectedMonth]);

  const duplicateWarnings = useMemo(() => {
    if (!manualFile || !hrFile || !mapping) return [];
    const m = detectDuplicateIds(
      manualFile.parsedSheet,
      'manual',
      mapping.manualIdColIndex,
      mapping.manualNameColIndex,
      mapping.normalizeLeadingZeros
    );
    const h = detectDuplicateIds(
      hrFile.parsedSheet,
      'hr',
      mapping.hrIdColIndex,
      mapping.hrNameColIndex,
      mapping.normalizeLeadingZeros
    );
    return [...m, ...h];
  }, [manualFile, hrFile, mapping]);

  const handleSelectManualFile = async (file: File) => {
    setIsLoadingManual(true);
    setErrorManual(null);
    try {
      const parsed = await readPayrollFile(file, 'manual');
      setManualFile(parsed);
      rebuildMapping(parsed, hrFile);
    } catch {
      setErrorManual(
        lang === 'ar'
          ? 'تعذر قراءة ملف الإكسل المرفوع. تأكد من صحة الملف.'
          : 'Could not read the uploaded Excel file.'
      );
    } finally {
      setIsLoadingManual(false);
    }
  };

  const handleRemoveManualFile = () => {
    setManualFile(null);
    setErrorManual(null);
    rebuildMapping(null, hrFile);
  };

  const handleChangeManualSheet = (sheetName: string) => {
    if (!manualFile) return;
    const parsedSheet = parseSheetFromBuffer(manualFile.buffer, sheetName);
    const updated: UploadedPayrollFile = {
      ...manualFile,
      selectedSheet: sheetName,
      headerRowIndex: parsedSheet.headerRowIndex,
      parsedSheet,
    };
    setManualFile(updated);
    rebuildMapping(updated, hrFile);
  };

  const handleChangeManualHeaderRow = (rowIndex: number) => {
    if (!manualFile) return;
    const parsedSheet = parseSheetFromBuffer(
      manualFile.buffer,
      manualFile.selectedSheet,
      rowIndex
    );
    const updated: UploadedPayrollFile = {
      ...manualFile,
      headerRowIndex: parsedSheet.headerRowIndex,
      parsedSheet,
    };
    setManualFile(updated);
    rebuildMapping(updated, hrFile);
  };

  const handleChangePeriod = (year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
    loadHrPayroll(year, month);
  };

  const handleResetAutoMatch = () => {
    if (!manualFile || !hrFile) return;
    setMapping(autoMatchColumns(manualFile.parsedSheet, hrFile.parsedSheet, lang));
    setDuplicatesAcknowledged(false);
  };

  const handleCompare = async () => {
    if (!manualFile || !mapping) return;
    if (mapping.manualIdColIndex === null || mapping.hrIdColIndex === null) {
      setActiveModuleId(VIEW_TO_MODULE.mapping);
      return;
    }
    if (duplicateWarnings.length > 0 && !duplicatesAcknowledged) return;

    // Always rebuild fresh HRIS Payroll data right before comparing so any recent Payroll edits are included
    const freshHr = (await loadHrPayroll(selectedYear, selectedMonth, true)) || hrFile;
    if (!freshHr) return;

    const res = runPayrollComparison(manualFile, freshHr, mapping);
    const firstDiffCol = res.columnReports.find((r) => r.diffCount > 0);
    const nextColId = firstDiffCol?.mappingId ?? null;

    // Write synchronously to sessionStore before switching module view
    sessionStore.result = res;
    sessionStore.selectedColumnId = nextColId;
    sessionStore.selectedEmployeeId = null;

    setResult(res);
    setSelectedColumnId(nextColId);
    setSelectedEmployeeId(null);
    setActiveModuleId(VIEW_TO_MODULE.summary);
  };

  const handleExport = async () => {
    if (!result || isExporting) return;
    setIsExporting(true);
    try {
      await downloadComparisonExcel(result, lang);
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenColumnReport = (mappingId: string) => {
    sessionStore.selectedColumnId = mappingId;
    setSelectedColumnId(mappingId);
    setActiveModuleId(VIEW_TO_MODULE.columns);
  };

  const selectedEmployee = useMemo(() => {
    if (!result || !selectedEmployeeId) return null;
    return result.employees.find((e) => e.canonicalId === selectedEmployeeId) ?? null;
  }, [result, selectedEmployeeId]);

  const viewTitles: Record<AppView, { ar: string; en: string }> = {
    upload: {
      ar: 'رفع البيرول اليدوي والمقارنة مع النظام',
      en: 'Upload Manual Payroll & Compare with HRIS',
    },
    mapping: {
      ar: 'ربط ومطابقة الأعمدة',
      en: 'Column Mapping & Configuration',
    },
    summary: {
      ar: 'ملخص نتائج المقارنة',
      en: 'Comparison Summary',
    },
    matrix: {
      ar: 'مصفوفة مقارنة الموظفين',
      en: 'Employee Comparison Matrix',
    },
    columns: {
      ar: 'تقرير فروقات الأعمدة',
      en: 'Column Differences Report',
    },
    missing: {
      ar: 'الموظفون المفقودون بين الكشفين',
      en: 'Missing Employees',
    },
  };

  const needsUploadFirst =
    (activeView === 'mapping' && (!manualFile || !hrFile || !mapping)) ||
    (['summary', 'matrix', 'columns', 'missing'].includes(activeView) && !result);

  return (
    <div className="space-y-6">
      {/* HRIS-Styled Page Header */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark
            ? 'bg-[#0a0c10] border-white/10 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-500 to-sky-600 text-white flex items-center justify-center shadow-md shrink-0">
            <GitCompareArrows className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">
              {lang === 'ar' ? viewTitles[activeView].ar : viewTitles[activeView].en}
            </h1>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'ar'
                ? 'مقارنة مباشرة بين بيرول النظام الحالي وكشف الإكسل اليدوي بدون حفظ في قاعدة البيانات'
                : 'Direct comparison between built-in HRIS Payroll and uploaded manual Excel sheet'}
            </p>
          </div>
        </div>

        {result && (
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport}
            style={{ color: '#ffffff' }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 !text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>
              {isExporting
                ? lang === 'ar'
                  ? 'جاري التصدير...'
                  : 'Exporting...'
                : lang === 'ar'
                  ? 'تصدير تقرير المقارنة (Excel)'
                  : 'Export Comparison Excel'}
            </span>
          </button>
        )}
      </div>

      {/* Empty State Prompt if user jumps directly to a result page before comparing */}
      {needsUploadFirst ? (
        <div
          className={`rounded-2xl border p-10 text-center space-y-4 ${
            isDark
              ? 'bg-[#0a0c10] border-white/10 text-white'
              : 'bg-white border-slate-200 text-slate-900 shadow-sm'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold">
              {lang === 'ar'
                ? 'يرجى رفع ملف الإكسل اليدوي وتشغيل المقارنة أولاً'
                : 'Please upload the manual Excel sheet and run comparison first'}
            </h3>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'ar'
                ? 'اختر صفحة «رفع الإكسل والمقارنة» من القائمة الجانبية لرفع الملف والبدء.'
                : 'Select "Upload & Compare" from the sidebar to upload the manual file and start.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          {activeView === 'upload' && (
            <UploadPanel
              lang={lang}
              isDark={isDark}
              manualFile={manualFile}
              hrFile={hrFile}
              selectedYear={selectedYear}
              selectedMonth={selectedMonth}
              hrIsFinalized={hrIsFinalized}
              mapping={mapping}
              duplicateWarnings={duplicateWarnings}
              duplicatesAcknowledged={duplicatesAcknowledged}
              isLoadingManual={isLoadingManual}
              isLoadingHr={isLoadingHr}
              errorManual={errorManual}
              errorHr={errorHr}
              onSelectManualFile={handleSelectManualFile}
              onRemoveManualFile={handleRemoveManualFile}
              onChangeManualSheet={handleChangeManualSheet}
              onChangeManualHeaderRow={handleChangeManualHeaderRow}
              onChangePeriod={handleChangePeriod}
              onRefreshHr={() => loadHrPayroll(selectedYear, selectedMonth)}
              onAcknowledgeDuplicates={setDuplicatesAcknowledged}
              onCompare={handleCompare}
            />
          )}

          {activeView === 'mapping' && manualFile && hrFile && mapping && (
            <MappingPanel
              lang={lang}
              manualFile={manualFile}
              hrFile={hrFile}
              mapping={mapping}
              duplicateWarnings={duplicateWarnings}
              duplicatesAcknowledged={duplicatesAcknowledged}
              onChangeMapping={setMapping}
              onResetAutoMatch={handleResetAutoMatch}
              onAcknowledgeDuplicates={setDuplicatesAcknowledged}
              onBack={() => setActiveModuleId(VIEW_TO_MODULE.upload)}
              onCompare={handleCompare}
            />
          )}

          {activeView === 'summary' && result && (
            <SummaryView
              lang={lang}
              result={result}
              isExporting={isExporting}
              onOpenColumnReport={handleOpenColumnReport}
              onNavigate={(v) => setActiveModuleId(VIEW_TO_MODULE[v])}
              onExport={handleExport}
            />
          )}

          {activeView === 'columns' && result && (
            <ColumnDiffView
              lang={lang}
              result={result}
              selectedColumnId={selectedColumnId}
              onSelectColumn={setSelectedColumnId}
              onSelectEmployee={setSelectedEmployeeId}
            />
          )}

          {activeView === 'matrix' && result && (
            <EmployeeMatrixView
              lang={lang}
              result={result}
              onSelectEmployee={setSelectedEmployeeId}
            />
          )}

          {activeView === 'missing' && result && (
            <MissingEmployeesView
              lang={lang}
              result={result}
              onSelectEmployee={setSelectedEmployeeId}
            />
          )}
        </>
      )}

      {result && (
        <EmployeeDetailDrawer
          lang={lang}
          employee={selectedEmployee}
          result={result}
          onClose={() => setSelectedEmployeeId(null)}
        />
      )}
    </div>
  );
};
