import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  DuplicateIdWarning,
  Language,
  MappingConfig,
  UploadedPayrollFile,
} from '../types/payroll';

interface UploadPanelProps {
  lang: Language;
  isDark: boolean;
  manualFile: UploadedPayrollFile | null;
  hrFile: UploadedPayrollFile | null;
  selectedYear: number;
  selectedMonth: number;
  hrIsFinalized: boolean;
  mapping: MappingConfig | null;
  duplicateWarnings: DuplicateIdWarning[];
  duplicatesAcknowledged: boolean;
  isLoadingManual: boolean;
  isLoadingHr: boolean;
  errorManual: string | null;
  errorHr: string | null;
  onSelectManualFile: (file: File) => void;
  onRemoveManualFile: () => void;
  onChangeManualSheet: (sheetName: string) => void;
  onChangeManualHeaderRow: (rowIndex: number) => void;
  onChangePeriod: (year: number, month: number) => void;
  onRefreshHr: () => void;
  onAcknowledgeDuplicates: (val: boolean) => void;
  onCompare: () => void;
}

function formatFileSize(bytes: number, lang: Language): string {
  if (bytes >= 1024 * 1024) {
    return t(lang, 'fileSizeMB', { n: (bytes / (1024 * 1024)).toFixed(2) });
  }
  return t(lang, 'fileSizeKB', { n: Math.max(1, Math.round(bytes / 1024)) });
}

const MONTH_NAMES_AR = [
  'كانون الثاني (1)',
  'شباط (2)',
  'آذار (3)',
  'نيسان (4)',
  'أيار (5)',
  'حزيران (6)',
  'تموز (7)',
  'آب (8)',
  'أيلول (9)',
  'تشرين الأول (10)',
  'تشرين الثاني (11)',
  'كانون الأول (12)',
];

const MONTH_NAMES_EN = [
  'January (1)',
  'February (2)',
  'March (3)',
  'April (4)',
  'May (5)',
  'June (6)',
  'July (7)',
  'August (8)',
  'September (9)',
  'October (10)',
  'November (11)',
  'December (12)',
];

export function UploadPanel({
  lang,
  isDark,
  manualFile,
  hrFile,
  selectedYear,
  selectedMonth,
  hrIsFinalized,
  mapping,
  duplicateWarnings,
  duplicatesAcknowledged,
  isLoadingManual,
  isLoadingHr,
  errorManual,
  errorHr,
  onSelectManualFile,
  onRemoveManualFile,
  onChangeManualSheet,
  onChangeManualHeaderRow,
  onChangePeriod,
  onRefreshHr,
  onAcknowledgeDuplicates,
  onCompare,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectManualFile(files[0]);
  };

  const bothReady = Boolean(manualFile && hrFile);
  const hasDuplicates = duplicateWarnings.length > 0;
  const missingPrimaryKey =
    mapping !== null &&
    (mapping.manualIdColIndex === null || mapping.hrIdColIndex === null);
  const canCompare =
    bothReady &&
    !missingPrimaryKey &&
    (!hasDuplicates || duplicatesAcknowledged);

  const ForwardIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const cardBg = isDark
    ? 'bg-[#0a0c10] border-white/10 text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const subText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputBg = isDark
    ? 'bg-[#06080d] border-white/15 text-white'
    : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Manual Excel Sheet Upload */}
        <section className={`border rounded-2xl p-6 flex flex-col justify-between gap-5 ${cardBg}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-bold">
                {lang === 'ar' ? 'ملف البيرول اليدوي (Excel)' : 'Manual Payroll Sheet (Excel)'}
              </h2>
              <p className={`text-xs mt-0.5 ${subText}`}>
                {lang === 'ar'
                  ? 'ارفع ملف الإكسل اليدوي (.xlsx / .xls) لمقارنته مع بيرول النظام الحالي'
                  : 'Upload the manual Excel sheet (.xlsx / .xls) to compare against HRIS Payroll'}
              </p>
            </div>
            {manualFile && (
              <button
                type="button"
                onClick={onRemoveManualFile}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors py-1.5 px-2.5 rounded-lg hover:bg-rose-500/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t(lang, 'removeFile')}</span>
              </button>
            )}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="sr-only"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {!manualFile ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFiles(e.dataTransfer.files);
              }}
              className={`min-h-[190px] border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors cursor-pointer ${
                dragging
                  ? 'border-teal-500 bg-teal-500/10'
                  : isDark
                    ? 'border-white/15 bg-white/[0.02] hover:border-teal-500/60 hover:bg-teal-500/5'
                    : 'border-slate-300 bg-slate-50/70 hover:border-teal-600 hover:bg-teal-50/40'
              }`}
            >
              <div className="w-11 h-11 rounded-full bg-teal-600/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  {isLoadingManual ? t(lang, 'loadingFile') : t(lang, 'dropHint')}
                </p>
                <p className={`text-xs ${subText}`}>{t(lang, 'fileTypesHint')}</p>
              </div>
              <span className="inline-flex items-center px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-xs">
                {t(lang, 'chooseFile')}
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className={`border rounded-xl p-4 flex items-center justify-between gap-3 ${
                  isDark
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-emerald-50/70 border-emerald-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate" dir="ltr">
                      {manualFile.fileName}
                    </p>
                    <p className={`text-xs mt-0.5 ${subText}`}>
                      {formatFileSize(manualFile.fileSize, lang)} ·{' '}
                      {t(lang, 'rowsCount', { n: manualFile.parsedSheet.records.length })} ·{' '}
                      {t(lang, 'colsCount', { n: manualFile.parsedSheet.columns.length })}
                    </p>
                  </div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={`text-xs font-semibold ${subText}`}>
                    {t(lang, 'selectSheet')}
                  </span>
                  <select
                    value={manualFile.selectedSheet}
                    onChange={(e) => onChangeManualSheet(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-xs font-medium focus:outline-none focus:border-teal-500 ${inputBg}`}
                  >
                    {manualFile.sheetNames.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className={`text-xs font-semibold ${subText}`}>
                    {t(lang, 'headerRow')}
                  </span>
                  <select
                    value={manualFile.headerRowIndex}
                    onChange={(e) => onChangeManualHeaderRow(Number(e.target.value))}
                    className={`w-full rounded-lg border px-3 py-2 text-xs font-medium focus:outline-none focus:border-teal-500 ${inputBg}`}
                  >
                    {Array.from(
                      { length: Math.min(10, manualFile.parsedSheet.rawRows.length) },
                      (_, i) => (
                        <option key={i} value={i}>
                          {t(lang, 'rowNumber', { n: i + 1 })}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>
            </div>
          )}

          {errorManual && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              {errorManual}
            </p>
          )}
        </section>

        {/* 2. HRIS System Payroll (Built-in, No Upload Needed) */}
        <section className={`border rounded-2xl p-6 flex flex-col justify-between gap-5 ${cardBg}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <span>
                  {lang === 'ar' ? 'بيرول النظام الحالي (HRIS)' : 'HRIS System Payroll'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    hrIsFinalized
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                  }`}
                >
                  {hrIsFinalized
                    ? lang === 'ar'
                      ? 'معتمد (Finalized)'
                      : 'Finalized'
                    : lang === 'ar'
                      ? 'مباشر (Live)'
                      : 'Live'}
                </span>
              </h2>
              <p className={`text-xs mt-0.5 ${subText}`}>
                {lang === 'ar'
                  ? 'يتم جلب بيانات البيرول مباشرة من النظام الحالي بدون الحاجة لرفع ملف'
                  : 'Loaded automatically from the current HRIS Payroll — no Excel upload required'}
              </p>
            </div>

            <button
              type="button"
              onClick={onRefreshHr}
              disabled={isLoadingHr}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                isDark
                  ? 'border-white/15 hover:bg-white/10 text-slate-200'
                  : 'border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHr ? 'animate-spin' : ''}`} />
              <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className={`text-xs font-semibold flex items-center gap-1 ${subText}`}>
                <Calendar className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'الشهر' : 'Month'}</span>
              </span>
              <select
                value={selectedMonth}
                onChange={(e) => onChangePeriod(selectedYear, Number(e.target.value))}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-bold focus:outline-none focus:border-teal-500 ${inputBg}`}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {lang === 'ar' ? MONTH_NAMES_AR[m - 1] : MONTH_NAMES_EN[m - 1]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className={`text-xs font-semibold ${subText}`}>
                {lang === 'ar' ? 'السنة' : 'Year'}
              </span>
              <select
                value={selectedYear}
                onChange={(e) => onChangePeriod(Number(e.target.value), selectedMonth)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-bold focus:outline-none focus:border-teal-500 ${inputBg}`}
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {hrFile ? (
            <div
              className={`border rounded-xl p-4 flex items-center justify-between gap-3 ${
                isDark
                  ? 'bg-sky-950/20 border-sky-500/30'
                  : 'bg-sky-50/70 border-sky-200'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-sky-600/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate" dir="ltr">
                    {hrFile.fileName}
                  </p>
                  <p className={`text-xs mt-0.5 ${subText}`}>
                    {t(lang, 'rowsCount', { n: hrFile.parsedSheet.records.length })} ·{' '}
                    {t(lang, 'colsCount', { n: hrFile.parsedSheet.columns.length })}
                  </p>
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-sky-600 shrink-0" />
            </div>
          ) : (
            <div className={`border rounded-xl p-6 text-center text-xs ${subText}`}>
              {isLoadingHr
                ? lang === 'ar'
                  ? 'جاري تحميل بيانات البيرول من النظام...'
                  : 'Loading HRIS Payroll data...'
                : lang === 'ar'
                  ? 'لا توجد بيانات لهذا الشهر.'
                  : 'No payroll data for this period.'}
            </div>
          )}

          {errorHr && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              {errorHr}
            </p>
          )}
        </section>
      </div>

      {/* Pre-comparison warnings */}
      {bothReady && (missingPrimaryKey || hasDuplicates) && (
        <div
          role="alert"
          className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                {t(lang, 'warningTitle')}
              </h3>
              {missingPrimaryKey && (
                <p className="text-xs text-amber-900 dark:text-amber-300">
                  {t(lang, 'primaryKeyMissing')}
                </p>
              )}
              {hasDuplicates && (
                <div className="space-y-2 text-xs text-amber-900 dark:text-amber-300">
                  <p>{t(lang, 'duplicateProceedHint')}</p>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={duplicatesAcknowledged}
                      onChange={(e) => onAcknowledgeDuplicates(e.target.checked)}
                      className="w-4 h-4 rounded border-amber-400 text-teal-600"
                    />
                    <span className="font-semibold">{t(lang, 'acknowledgeDuplicates')}</span>
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compare Action Strip */}
      {bothReady && (
        <div className={`border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {mapping
                  ? t(lang, 'enabledColsSummary', {
                      enabled: mapping.columns.filter(
                        (c) => c.enabled && c.manualColIndex !== null && c.hrColIndex !== null
                      ).length,
                      total: mapping.columns.length,
                    })
                  : ''}
              </span>
            </div>
            <p className={`text-xs ${subText}`}>{t(lang, 'quickCompareHint')}</p>
          </div>

          <button
            type="button"
            disabled={!canCompare}
            onClick={onCompare}
            style={{ color: '#ffffff' }}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold !text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-400 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap shadow-md cursor-pointer"
          >
            <span>{t(lang, 'startCompare')}</span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
