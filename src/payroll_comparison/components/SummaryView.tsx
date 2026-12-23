import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { t } from '../i18n/translations';
import type { AppView, ComparisonResult, Language } from '../types/payroll';
import { formatNumber, formatSignedNumber } from '../utils/normalizers';

interface SummaryViewProps {
  lang: Language;
  result: ComparisonResult;
  isExporting: boolean;
  onOpenColumnReport: (mappingId: string) => void;
  onNavigate: (view: AppView) => void;
  onExport: () => void;
}

export function SummaryView({
  lang,
  result,
  isExporting,
  onOpenColumnReport,
  onNavigate,
  onExport,
}: SummaryViewProps) {
  const [matchFilter, setMatchFilter] = useState<'all' | 'matched' | 'unmatched'>('all');
  const s = result.summary;
  const filteredColumnReports = result.columnReports.filter((rep) => {
    if (matchFilter === 'matched') return rep.diffCount === 0;
    if (matchFilter === 'unmatched') return rep.diffCount > 0;
    return true;
  });
  const ForwardIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const isPerfectMatch =
    s.employeesWithDiffsCount === 0 &&
    s.onlyInManualCount === 0 &&
    s.onlyInHrCount === 0 &&
    s.duplicateWarningsCount === 0;

  const kpis: {
    label: string;
    value: number;
    tone?: 'neutral' | 'match' | 'diff' | 'warn';
    onClick?: () => void;
  }[] = [
    { label: t(lang, 'kpiTotalManual'), value: s.totalManualEmployees, tone: 'neutral' },
    { label: t(lang, 'kpiTotalHr'), value: s.totalHrEmployees, tone: 'neutral' },
    {
      label: t(lang, 'kpiMatched'),
      value: s.matchedEmployeesCount,
      tone: 'match',
      onClick: () => onNavigate('matrix'),
    },
    {
      label: t(lang, 'kpiWithDiffs'),
      value: s.employeesWithDiffsCount,
      tone: s.employeesWithDiffsCount > 0 ? 'diff' : 'match',
      onClick: () => onNavigate('matrix'),
    },
    {
      label: t(lang, 'kpiOnlyManual'),
      value: s.onlyInManualCount,
      tone: s.onlyInManualCount > 0 ? 'warn' : 'neutral',
      onClick: () => onNavigate('missing'),
    },
    {
      label: t(lang, 'kpiOnlyHr'),
      value: s.onlyInHrCount,
      tone: s.onlyInHrCount > 0 ? 'warn' : 'neutral',
      onClick: () => onNavigate('missing'),
    },
    {
      label: t(lang, 'kpiTotalDiffs'),
      value: s.totalDifferencesCount,
      tone: s.totalDifferencesCount > 0 ? 'diff' : 'match',
      onClick: () => onNavigate('columns'),
    },
    {
      label: t(lang, 'kpiColsWithDiffs'),
      value: s.columnsWithDiffsCount,
      tone: s.columnsWithDiffsCount > 0 ? 'diff' : 'match',
      onClick: () => onNavigate('columns'),
    },
  ];

  const toneValueClass = (tone?: 'neutral' | 'match' | 'diff' | 'warn') => {
    switch (tone) {
      case 'match':
        return 'text-emerald-700';
      case 'diff':
        return 'text-rose-700';
      case 'warn':
        return 'text-amber-700';
      default:
        return 'text-slate-900';
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, 'summaryTitle')}
          </h1>
          <p className="text-sm text-slate-600">
            {t(lang, 'summarySubtitle', {
              manual: result.manualFileName,
              hr: result.hrFileName,
            })}
          </p>
        </div>

        <button
          type="button"
          disabled={isExporting}
          onClick={onExport}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0f4c81] hover:bg-[#0b3a63] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>{t(lang, 'exportExcel')}</span>
        </button>
      </div>

      {/* Perfect match callout */}
      {isPerfectMatch && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-emerald-950">
              {t(lang, 'perfectMatchTitle')}
            </h2>
            <p className="text-sm text-emerald-900">{t(lang, 'perfectMatchDesc')}</p>
          </div>
        </div>
      )}

      {/* Duplicate warning reminder */}
      {s.duplicateWarningsCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 text-sm text-amber-950">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
          <span>{t(lang, 'duplicatesDetectedInResult', { n: s.duplicateWarningsCount })}</span>
        </div>
      )}

      {/* 8 Requested KPIs in a clean hairline-divided grid */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200">
          {kpis.slice(0, 4).map((kpi) => {
            const Comp = kpi.onClick ? 'button' : 'div';
            return (
              <Comp
                key={kpi.label}
                type={kpi.onClick ? 'button' : undefined}
                onClick={kpi.onClick}
                className={`p-5 sm:p-6 text-start transition-colors ${
                  kpi.onClick ? 'hover:bg-slate-50' : ''
                }`}
              >
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <p
                  className={`mt-2 text-3xl font-bold font-mono tabular-nums tracking-tight ${toneValueClass(kpi.tone)}`}
                  dir="ltr"
                >
                  {formatNumber(kpi.value, 0)}
                </p>
              </Comp>
            );
          })}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-200 divide-y lg:divide-y-0 divide-x divide-slate-200">
          {kpis.slice(4, 8).map((kpi) => {
            const Comp = kpi.onClick ? 'button' : 'div';
            return (
              <Comp
                key={kpi.label}
                type={kpi.onClick ? 'button' : undefined}
                onClick={kpi.onClick}
                className={`p-5 sm:p-6 text-start transition-colors ${
                  kpi.onClick ? 'hover:bg-slate-50' : ''
                }`}
              >
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <p
                  className={`mt-2 text-3xl font-bold font-mono tabular-nums tracking-tight ${toneValueClass(kpi.tone)}`}
                  dir="ltr"
                >
                  {formatNumber(kpi.value, 0)}
                </p>
              </Comp>
            );
          })}
        </div>
      </section>

      {/* Column-by-column Variance Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            {t(lang, 'financialOverviewTitle')}
          </h2>
          <select
            value={matchFilter}
            onChange={(e) => setMatchFilter(e.target.value as 'all' | 'matched' | 'unmatched')}
            aria-label={lang === 'ar' ? 'تصفية حسب التطابق' : 'Filter by match status'}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-600 cursor-pointer"
          >
            <option value="all">{lang === 'ar' ? 'الكل (All)' : 'All'}</option>
            <option value="matched">{lang === 'ar' ? 'Matched (متطابق)' : 'Matched'}</option>
            <option value="unmatched">{lang === 'ar' ? 'Unmatched (غير متطابق)' : 'Unmatched'}</option>
          </select>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5 text-start">{t(lang, 'colName')}</th>
                <th className="py-3 px-4 text-end">{t(lang, 'matchedCount')}</th>
                <th className="py-3 px-4 text-end">{t(lang, 'diffCount')}</th>
                <th className="py-3 px-4 text-end">{t(lang, 'manualTotal')}</th>
                <th className="py-3 px-4 text-end">{t(lang, 'hrTotal')}</th>
                <th className="py-3 px-4 text-end">{t(lang, 'netDifference')}</th>
                <th className="py-3 px-5 text-end w-36">{t(lang, 'viewReport')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredColumnReports.map((rep) => {
                const hasDiff = rep.diffCount > 0;
                return (
                  <tr
                    key={rep.mappingId}
                    onClick={() => hasDiff && onOpenColumnReport(rep.mappingId)}
                    className={`transition-colors ${
                      hasDiff ? 'hover:bg-slate-50 cursor-pointer' : 'text-slate-500'
                    }`}
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-900">{rep.label}</div>
                      <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5" dir="ltr">
                        <span>{rep.manualHeader}</span>
                        <span aria-hidden="true">↔</span>
                        <span>{rep.hrHeader}</span>
                      </div>
                      {rep.blankVsZeroCount > 0 && (
                        <div className="text-xs text-amber-700 mt-0.5">
                          {t(lang, 'blankZeroSummaryNote', { n: rep.blankVsZeroCount })}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono tabular-nums text-emerald-700" dir="ltr">
                      {formatNumber(rep.matchedCount, 0)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-end font-mono tabular-nums font-semibold ${
                        hasDiff ? 'text-rose-700' : 'text-slate-400'
                      }`}
                      dir="ltr"
                    >
                      {formatNumber(rep.diffCount, 0)}
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono tabular-nums text-slate-800" dir="ltr">
                      {rep.manualTotal !== null ? formatNumber(rep.manualTotal) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono tabular-nums text-slate-800" dir="ltr">
                      {rep.hrTotal !== null ? formatNumber(rep.hrTotal) : '—'}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-end font-mono tabular-nums font-semibold ${
                        rep.totalDiff !== null && Math.abs(rep.totalDiff) > 0
                          ? 'text-rose-700'
                          : 'text-slate-400'
                      }`}
                      dir="ltr"
                    >
                      {rep.totalDiff !== null ? formatSignedNumber(rep.totalDiff) : '—'}
                    </td>
                    <td className="py-3.5 px-5 text-end">
                      {hasDiff ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenColumnReport(rep.mappingId);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c81] hover:underline whitespace-nowrap"
                        >
                          <span>{t(lang, 'hasDiffsCount', { n: rep.diffCount })}</span>
                          <ForwardIcon className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-emerald-700">
                          {t(lang, 'noDiffsBadge')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unmapped columns transparency notice */}
      {(s.unmappedManualColumns.length > 0 || s.unmappedHrColumns.length > 0) && (
        <div className="bg-slate-100/80 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1.5">
          <p className="font-semibold text-slate-800">{t(lang, 'unmappedSummaryWarning')}</p>
          {s.unmappedManualColumns.length > 0 && (
            <p>
              <span className="font-medium text-slate-700">{t(lang, 'sourceManual')}:</span>{' '}
              {s.unmappedManualColumns.map((c) => c.header).join(' · ')}
            </p>
          )}
          {s.unmappedHrColumns.length > 0 && (
            <p>
              <span className="font-medium text-slate-700">{t(lang, 'sourceHr')}:</span>{' '}
              {s.unmappedHrColumns.map((c) => c.header).join(' · ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
