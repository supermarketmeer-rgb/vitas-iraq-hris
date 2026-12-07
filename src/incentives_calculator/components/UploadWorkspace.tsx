import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  FileBarChart2,
  TableProperties,
} from 'lucide-react';
import { EmployeeRole, FormulaConfig } from '../types/incentives';
import { formatIqd } from '../utils/formatters';
import { AppLang, TRANSLATIONS } from '../utils/i18n';

interface UploadWorkspaceProps {
  lang: AppLang;
  fileName: string | null;
  sheetName: string | null;
  totalRowsCount: number;
  roleCounts: Record<EmployeeRole, number>;
  detectedExchangeRate: number | null;
  matchedExistingCount?: number;
  addedNewCount?: number;
  excludedDriversSlcCount?: number;
  isProcessing: boolean;
  errorMessage: string | null;
  config: FormulaConfig;
  onUploadFinalIncentive: (file: File) => Promise<void>;
  onProceedToTable: () => void;
  onProceedToReport: () => void;
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  lang,
  fileName,
  sheetName,
  totalRowsCount,
  roleCounts,
  detectedExchangeRate,
  matchedExistingCount,
  addedNewCount,
  excludedDriversSlcCount,
  isProcessing,
  errorMessage,
  config,
  onUploadFinalIncentive,
  onProceedToTable,
  onProceedToReport,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const t = TRANSLATIONS[lang].upload;
  const ForwardArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await onUploadFinalIncentive(file);
  };

  const hasData = totalRowsCount > 0;

  return (
    <div className="space-y-6">
      {/* Intro Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {t.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.subtitlePrefix}{' '}
            <span
              className="font-mono-num font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded"
              dir="ltr"
            >
              Final Incentive
            </span>{' '}
            {t.subtitleMiddle}{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {t.subtitleReportName}
            </span>{' '}
            {t.subtitleSuffix}
          </p>
        </div>

        {hasData && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onProceedToTable}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <TableProperties className="w-4 h-4" />
              <span>{t.reviewTable}</span>
            </button>
            <button
              type="button"
              onClick={onProceedToReport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileBarChart2 className="w-4 h-4" />
              <span>{t.viewReport}</span>
              <ForwardArrow className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-4 flex items-center gap-3 text-sm text-red-800 dark:text-red-300">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Primary Final Incentive Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`bg-white dark:bg-slate-900 border-2 rounded-lg p-6 transition-colors ${
          isDragging
            ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/30'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-4 flex-1">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {t.dropzoneTag}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {t.dropzoneTitle}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.dropzoneDescPrefix}{' '}
                  <span
                    className="font-mono-num text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded"
                    dir="ltr"
                  >
                    Badge No · Branch · LO-Remove Space · Proposal Incentive · Transportation · Proposal Incentive ( IQD) · Transportation ( IQD) · Bonus ( IQD)
                  </span>{' '}
                  {t.dropzoneDescMiddle}{' '}
                  <span className="font-semibold">Final Incentive</span>{' '}
                  {t.dropzoneDescSuffix}
                </p>
              </div>
            </div>

            {fileName ? (
              <div className="p-4 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div
                        className="text-sm font-semibold text-emerald-950 dark:text-emerald-200 truncate"
                        dir="ltr"
                      >
                        {fileName} {sheetName ? `— [${sheetName}]` : ''}
                      </div>
                      <div className="text-xs text-emerald-800 dark:text-emerald-300">
                        {t.importedCount(totalRowsCount)} ·{' '}
                        {detectedExchangeRate
                          ? t.detectedRate(formatIqd(detectedExchangeRate))
                          : t.activeRate(formatIqd(config.exchangeRateIqd))}
                      </div>
                      {typeof matchedExistingCount === 'number' &&
                        matchedExistingCount > 0 && (
                          <div className="text-xs font-medium text-teal-800 dark:text-teal-300 mt-0.5">
                            {t.monthlySyncSummary(
                              matchedExistingCount,
                              addedNewCount ?? 0
                            )}
                          </div>
                        )}
                      {typeof excludedDriversSlcCount === 'number' &&
                        excludedDriversSlcCount > 0 && (
                          <div className="text-xs font-medium text-amber-800 dark:text-amber-300 mt-0.5">
                            {t.excludedDriversSlcSummary(excludedDriversSlcCount)}
                          </div>
                        )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-emerald-200/70 dark:border-emerald-900/70 text-xs">
                  <div className="bg-white/80 dark:bg-slate-900/80 rounded px-3 py-2 border border-emerald-100 dark:border-emerald-900">
                    <div className="text-slate-500 dark:text-slate-400">{t.roles.lo}</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num">
                      {roleCounts.LO}
                    </div>
                  </div>
                  <div className="bg-white/80 dark:bg-slate-900/80 rounded px-3 py-2 border border-emerald-100 dark:border-emerald-900">
                    <div className="text-slate-500 dark:text-slate-400">{t.roles.los}</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num">
                      {roleCounts.LOS}
                    </div>
                  </div>
                  <div className="bg-white/80 dark:bg-slate-900/80 rounded px-3 py-2 border border-emerald-100 dark:border-emerald-900">
                    <div className="text-slate-500 dark:text-slate-400">{t.roles.co}</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num">
                      {roleCounts.CO}
                    </div>
                  </div>
                  <div className="bg-white/80 dark:bg-slate-900/80 rounded px-3 py-2 border border-emerald-100 dark:border-emerald-900">
                    <div className="text-slate-500 dark:text-slate-400">{t.roles.support}</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num">
                      {roleCounts.SUPPORT}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-center text-sm text-slate-500 dark:text-slate-400">
                {t.dropPlaceholder}
              </div>
            )}
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.xlsm,.xlsb,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadFinalIncentive(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isProcessing}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>{fileName ? t.updateBtn : t.uploadBtn}</span>
            </button>
            <span
              className="text-xs text-slate-500 dark:text-slate-400 font-mono-num text-center"
              dir="ltr"
            >
              .xlsx · .xls · .xlsm · .csv
            </span>
          </div>
        </div>
      </div>

      {/* Rules Summary */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          {t.rulesTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              {t.rule1Title}
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
              {t.rule1Desc}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              {t.rule2Title}
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
              {t.rule2Desc}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              {t.rule3Title}
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
              {t.rule3Desc}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
