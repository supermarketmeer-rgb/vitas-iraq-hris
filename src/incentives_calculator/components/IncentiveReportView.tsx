import React, { useMemo, useState } from 'react';
import {
  Download,
  Printer,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Search,
} from 'lucide-react';
import { IncentiveReportData, IncentiveRow } from '../types/incentives';
import { formatIqd, formatPct } from '../utils/formatters';
import { AppLang, TRANSLATIONS } from '../utils/i18n';

interface IncentiveReportViewProps {
  lang: AppLang;
  report: IncentiveReportData;
  rows: IncentiveRow[];
  onExportExcel: () => void;
  onBackToTable: () => void;
  onToggleBranchTarget?: (branch: string, currentAchieved: boolean) => void;
  targetFeedback?: string | null;
}

export const IncentiveReportView: React.FC<IncentiveReportViewProps> = ({
  lang,
  report,
  rows,
  onExportExcel,
  onBackToTable,
  onToggleBranchTarget,
  targetFeedback,
}) => {
  const [loFilter, setLoFilter] = useState('');
  const t = TRANSLATIONS[lang].report;
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const tableDir = lang === 'ar' ? 'rtl' : 'ltr';

  const filteredActiveLOs = useMemo(() => {
    const q = loFilter.trim().toLowerCase();
    if (!q) return report.activeLOs;
    return report.activeLOs.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.branch.toLowerCase().includes(q) ||
        r.badgeNo.toLowerCase().includes(q)
    );
  }, [report.activeLOs, loFilter]);

  if (rows.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t.emptyTitle}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t.emptyDesc}
        </p>
        <button
          type="button"
          onClick={onBackToTable}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t.backToTable}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 print:space-y-4 print-only-full">
      {/* Action Toolbar (Hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={onBackToTable}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t.editTable}</span>
        </button>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{t.printPdf}</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#217346] rounded-lg hover:bg-[#1a5c38] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t.exportExcelBtn}</span>
          </button>
        </div>
      </div>

      {/* Reference Sheet Title & Subtitle Banner (#1F3864 + #D9E1F2) */}
      <div className="rounded-lg overflow-hidden border border-[#1F3864] shadow-sm print-break-avoid">
        <div className="bg-[#1F3864] text-white px-6 py-3.5 text-center">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight">
            {t.title}
          </h1>
        </div>
        <div className="bg-[#D9E1F2] text-[#1F3864] px-6 py-2 text-center border-t border-[#B4C6E7]">
          <p className="text-xs font-medium italic">
            {t.subtitle}
          </p>
        </div>
      </div>

      {/* Top 5 KPI Summary Cards matching reference sheet strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 print:grid-cols-5 print:gap-2 print-break-avoid">
        <div className="bg-[#EFF6FF] dark:bg-slate-900 print:bg-[#EFF6FF] border border-[#BFDBFE] dark:border-slate-700 print:border-[#BFDBFE] border-b-2 rounded-md p-3.5 text-center space-y-1">
          <div className="text-xs font-bold text-[#1D4ED8] dark:text-blue-400 print:text-[#1D4ED8]">
            {t.kpiIncentives}
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-slate-100 print:text-slate-900 font-mono-num" dir="ltr">
            {formatIqd(report.kpis.totalIncentivesIqd)}{' '}
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 print:text-slate-600">IQD</span>
          </div>
        </div>

        <div className="bg-[#F0FDFA] dark:bg-slate-900 print:bg-[#F0FDFA] border border-[#99F6E4] dark:border-slate-700 print:border-[#99F6E4] border-b-2 rounded-md p-3.5 text-center space-y-1">
          <div className="text-xs font-bold text-[#0F766E] dark:text-teal-400 print:text-[#0F766E]">
            {t.kpiTransportation}
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-slate-100 print:text-slate-900 font-mono-num" dir="ltr">
            {formatIqd(report.kpis.totalTransportationIqd)}{' '}
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 print:text-slate-600">IQD</span>
          </div>
        </div>

        <div className="bg-[#FFFBEB] dark:bg-slate-900 print:bg-[#FFFBEB] border border-[#FCD34D] dark:border-slate-700 print:border-[#FCD34D] border-b-2 rounded-md p-3.5 text-center space-y-1">
          <div className="text-xs font-bold text-[#B45309] dark:text-amber-400 print:text-[#B45309]">
            {t.kpiBonus}
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-slate-100 print:text-slate-900 font-mono-num" dir="ltr">
            {formatIqd(report.kpis.totalBonusIqd)}{' '}
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 print:text-slate-600">IQD</span>
          </div>
        </div>

        <div className="bg-[#EDE9FE] dark:bg-indigo-950/60 print:bg-[#EDE9FE] border border-[#C4B5FD] dark:border-indigo-700 print:border-[#C4B5FD] border-b-2 rounded-md p-3.5 text-center space-y-1">
          <div className="text-xs font-bold text-[#5B21B6] dark:text-violet-300 print:text-[#5B21B6]">
            {t.kpiGrandTotal}
          </div>
          <div className="text-lg font-bold text-[#1E1B4B] dark:text-white print:text-[#1E1B4B] font-mono-num" dir="ltr">
            {formatIqd(report.kpis.grandTotalIqd)}{' '}
            <span className="text-xs font-semibold text-[#4C1D95] dark:text-violet-200 print:text-[#4C1D95]">IQD</span>
          </div>
        </div>

        <div className="bg-[#F1F5F9] dark:bg-slate-900 print:bg-[#F1F5F9] border border-[#CBD5E1] dark:border-slate-700 print:border-[#CBD5E1] border-b-2 rounded-md p-3.5 text-center space-y-1">
          <div className="text-xs font-bold text-[#1E293B] dark:text-slate-300 print:text-[#1E293B]">
            {t.kpiStaffCount}
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-slate-100 print:text-slate-900 tabular-nums">
            {report.kpis.staffCount} {t.staffUnit}
          </div>
        </div>
      </div>

      {/* Section 1: Role Breakdown (Navy Blue #2F5597 Banner) */}
      <section className="bg-white dark:bg-slate-900 print:bg-white border border-slate-300 dark:border-slate-700 print:border-slate-300 rounded-md overflow-hidden print-break-avoid">
        <div className="px-5 py-2.5 bg-[#2F5597] text-white text-center">
          <h2 className="text-sm font-bold">{t.sec1Title}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse" dir={tableDir}>
            <thead className="bg-[#D9E1F2] dark:bg-slate-800 print:bg-[#D9E1F2] border-b-2 border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7] text-xs text-[#1F3864] dark:text-slate-200 print:text-[#1F3864]">
              <tr>
                <th className="px-4 py-2 text-start font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">{t.sec1JobCategory}</th>
                <th className="px-4 py-2 text-center font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">{t.sec1Count}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">{t.sec1Incentives}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">{t.sec1Transport}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">{t.sec1Bonus}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">{t.sec1Total}</th>
                <th className="px-4 py-2 text-center font-bold">{t.sec1Share}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
              {report.roleBreakdown.map((item, idx) => (
                <tr
                  key={item.role}
                  className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/30 print:bg-slate-50/70' : 'bg-white dark:bg-slate-900 print:bg-white'}
                >
                  <td className="px-4 py-2 font-medium text-slate-900 dark:text-slate-100 print:text-slate-900 text-start border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                    {item.label}
                  </td>
                  <td className="px-4 py-2 text-center font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200">{item.count}</td>
                  <td className="px-4 py-2 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(item.incentiveIqd)}
                  </td>
                  <td className="px-4 py-2 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(item.transportationIqd)}
                  </td>
                  <td className="px-4 py-2 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(item.bonusIqd)}
                  </td>
                  <td className="px-4 py-2 text-end font-bold text-slate-900 dark:text-slate-100 print:text-slate-900 font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(item.totalIqd)}
                  </td>
                  <td className="px-4 py-2 text-center font-mono-num text-slate-700 dark:text-slate-300 print:text-slate-700" dir="ltr">
                    {formatPct(item.sharePct)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#E2E8F0] dark:bg-slate-800 print:bg-[#E2E8F0] border-t-2 border-slate-400 dark:border-slate-700 print:border-slate-400 font-bold text-slate-900 dark:text-slate-100 print:text-slate-900">
              <tr>
                <td className="px-4 py-2 text-start border-e border-slate-300 dark:border-slate-700 print:border-slate-300">{t.sec1GrandTotal}</td>
                <td className="px-4 py-2 text-center font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300">{report.kpis.staffCount}</td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300" dir="ltr">
                  {formatIqd(report.kpis.totalIncentivesIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300" dir="ltr">
                  {formatIqd(report.kpis.totalTransportationIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300" dir="ltr">
                  {formatIqd(report.kpis.totalBonusIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300" dir="ltr">
                  {formatIqd(report.kpis.grandTotalIqd)}
                </td>
                <td className="px-4 py-2 text-center font-mono-num" dir="ltr">100.0%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section 2: Branch Distribution (Forest Green #217346 Banner) */}
      <section className="bg-white dark:bg-slate-900 print:bg-white border border-slate-300 dark:border-slate-700 print:border-slate-300 rounded-md overflow-hidden print-break-avoid">
        <div className="px-5 py-2.5 bg-[#217346] text-white text-center">
          <h2 className="text-sm font-bold">{t.sec2Title}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse" dir={tableDir}>
            <thead className="bg-[#E2EFDA] dark:bg-emerald-950/50 print:bg-[#E2EFDA] border-b-2 border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E] text-xs text-[#1B4332] dark:text-emerald-200 print:text-[#1B4332]">
              <tr>
                <th className="px-4 py-2 text-start font-bold border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{t.sec2Branch}</th>
                <th className="px-4 py-2 text-center font-bold border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{t.sec2Count}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{t.sec2Incentives}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{t.sec2Transport}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{t.sec2Bonus}</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{t.sec2Total}</th>
                <th className="px-4 py-2 text-center font-bold">{t.sec2Share}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
              {report.branchDistribution.map((br, idx) => (
                <tr
                  key={br.branch}
                  className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/30 print:bg-slate-50/70' : 'bg-white dark:bg-slate-900 print:bg-white'}
                >
                  <td className="px-4 py-1.5 font-semibold text-slate-900 dark:text-slate-100 print:text-slate-900 text-start border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                    <span dir="ltr">{br.branch}</span>
                  </td>
                  <td className="px-4 py-1.5 text-center font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200">{br.count}</td>
                  <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(br.incentiveIqd)}
                  </td>
                  <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(br.transportationIqd)}
                  </td>
                  <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(br.bonusIqd)}
                  </td>
                  <td className="px-4 py-1.5 text-end font-bold text-slate-900 dark:text-slate-100 print:text-slate-900 font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                    {formatIqd(br.totalIqd)}
                  </td>
                  <td className="px-4 py-1.5 text-center font-mono-num text-slate-700 dark:text-slate-300 print:text-slate-700" dir="ltr">
                    {formatPct(br.sharePct)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#E2EFDA] dark:bg-emerald-950/60 print:bg-[#E2EFDA] border-t-2 border-[#70AD47] dark:border-emerald-700 print:border-[#70AD47] font-bold text-slate-900 dark:text-slate-100 print:text-slate-900">
              <tr>
                <td className="px-4 py-2 text-start border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{t.sec2GrandTotal}</td>
                <td className="px-4 py-2 text-center font-mono-num border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]">{report.kpis.staffCount}</td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]" dir="ltr">
                  {formatIqd(report.kpis.totalIncentivesIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]" dir="ltr">
                  {formatIqd(report.kpis.totalTransportationIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]" dir="ltr">
                  {formatIqd(report.kpis.totalBonusIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#A9D08E] dark:border-emerald-800 print:border-[#A9D08E]" dir="ltr">
                  {formatIqd(report.kpis.grandTotalIqd)}
                </td>
                <td className="px-4 py-2 text-center font-mono-num" dir="ltr">100.0%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section 3: Branch Target Achievement Status (Burnt Orange #C65911 Banner + Cream Rule Row) */}
      <section className="bg-white dark:bg-slate-900 print:bg-white border border-slate-300 dark:border-slate-700 print:border-slate-300 rounded-md overflow-hidden print-break-avoid">
        <div className="px-5 py-2.5 bg-[#C65911] text-white text-center">
          <h2 className="text-sm font-bold">{t.sec3Title}</h2>
        </div>
        <div className="px-5 py-1.5 bg-[#FFF2CC] dark:bg-amber-950/50 print:bg-[#FFF2CC] border-b border-[#F4B084] dark:border-amber-800 print:border-[#F4B084] text-center">
          <span className="text-xs font-medium italic text-[#7C2D12] dark:text-amber-200 print:text-[#7C2D12]">
            {t.sec3Rule}
          </span>
        </div>
        {targetFeedback && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 text-center print:hidden">
            {targetFeedback}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse" dir={tableDir}>
            <thead className="bg-[#FCE4D6] dark:bg-orange-950/40 print:bg-[#FCE4D6] border-b-2 border-[#F4B084] dark:border-orange-800 print:border-[#F4B084] text-xs text-[#7C2D12] dark:text-orange-200 print:text-[#7C2D12]">
              <tr>
                <th className="px-4 py-2 text-start font-bold border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">{t.sec3Office}</th>
                <th className="px-4 py-2 text-center font-bold border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">{t.sec3LoCount}</th>
                <th className="px-4 py-2 text-center font-bold border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">{t.sec3Threshold}</th>
                <th className="px-4 py-2 text-center font-bold border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">{t.sec3IncAchievers}</th>
                <th className="px-4 py-2 text-center font-bold border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">{t.sec3BonusAchievers}</th>
                <th className="px-4 py-2 text-center font-bold border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">{t.sec3Status}</th>
                <th className="px-4 py-2 text-center font-bold">{t.sec3Pct}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
              {report.branchTargets.map((bt, idx) => (
                <tr
                  key={bt.branch}
                  className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/30 print:bg-slate-50/70' : 'bg-white dark:bg-slate-900 print:bg-white'}
                >
                  <td className="px-4 py-1.5 font-semibold text-slate-900 dark:text-slate-100 print:text-slate-900 text-start border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                    <span dir="ltr">{bt.branch}</span>
                  </td>
                  <td className="px-4 py-1.5 text-center font-mono-num font-bold border-e border-slate-200 dark:border-slate-800 print:border-slate-200">{bt.loCount}</td>
                  <td className="px-4 py-1.5 text-center font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200">{bt.threshold}</td>
                  <td className="px-4 py-1.5 text-center font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200">{bt.incentiveAchievers}</td>
                  <td className="px-4 py-1.5 text-center font-mono-num font-bold border-e border-slate-200 dark:border-slate-800 print:border-slate-200">{bt.bonusAchievers}</td>
                  <td
                    className={`px-4 py-1.5 text-center border-e border-slate-200 dark:border-slate-800 print:border-slate-200 ${
                      bt.achieved
                        ? 'bg-[#E2EFDA] dark:bg-emerald-950/50 print:bg-[#E2EFDA] text-[#166534] dark:text-emerald-300 print:text-[#166534]'
                        : 'bg-[#FCE4D6] dark:bg-red-950/40 print:bg-[#FCE4D6] text-[#991B1B] dark:text-red-300 print:text-[#991B1B]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleBranchTarget?.(bt.branch, bt.achieved)}
                      title={
                        lang === 'ar'
                          ? 'اضغط لتبديل حالة التاركت (Achieved / Not Achieved) وإضافة أو حذف علاوات المكتب في البيرول تلقائياً'
                          : 'Click to toggle Achieved / Not Achieved and automatically add or remove office target bonuses in Payroll'
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-2xs print:shadow-none print:bg-transparent print:border-0 ${
                        bt.achieved
                          ? 'bg-emerald-600/15 hover:bg-emerald-600/25 text-[#166534] dark:text-emerald-300 border border-emerald-600/30'
                          : 'bg-rose-600/15 hover:bg-rose-600/25 text-[#991B1B] dark:text-red-300 border border-rose-600/30'
                      }`}
                    >
                      {bt.achieved ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{lang === 'ar' ? 'Achieved (حققت التاركت)' : 'Achieved'}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{lang === 'ar' ? 'Not Achieved (لم تحقق)' : 'Not Achieved'}</span>
                        </>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-1.5 text-center font-mono-num font-bold" dir="ltr">
                    {formatPct(bt.achievementPct)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#FCE4D6] dark:bg-orange-950/50 print:bg-[#FCE4D6] border-t-2 border-[#ED7D31] dark:border-orange-700 print:border-[#ED7D31] font-bold text-slate-900 dark:text-slate-100 print:text-slate-900">
              <tr>
                <td className="px-4 py-2 text-start border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">{t.sec3GrandTotal}</td>
                <td className="px-4 py-2 text-center font-mono-num border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">
                  {report.branchTargetTotals.totalLOs}
                </td>
                <td className="px-4 py-2 text-center font-mono-num border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">
                  {report.branchTargetTotals.totalThreshold}
                </td>
                <td className="px-4 py-2 text-center font-mono-num border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">
                  {report.branchTargetTotals.totalIncentiveAchievers}
                </td>
                <td className="px-4 py-2 text-center font-mono-num border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">
                  {report.branchTargetTotals.totalBonusAchievers}
                </td>
                <td className="px-4 py-2 text-center text-[#166534] dark:text-emerald-300 print:text-[#166534] border-e border-[#F4B084] dark:border-orange-800 print:border-[#F4B084]">
                  {t.sec3Summary(
                    report.branchTargetTotals.achievedBranchesCount,
                    report.branchTargetTotals.totalBranchesCount
                  )}
                </td>
                <td className="px-4 py-2 text-center font-mono-num" dir="ltr">
                  {formatPct(report.branchTargetTotals.overallAchievementPct)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section 4: Detailed Active Loan Officers (Royal Blue #305496 Banner) */}
      <section className="bg-white dark:bg-slate-900 print:bg-white border border-slate-300 dark:border-slate-700 print:border-slate-300 rounded-md overflow-hidden">
        <div className="px-5 py-2.5 bg-[#305496] text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="text-sm font-bold text-center sm:text-start flex-1">
            {t.sec4Title}
          </h2>
          <div className="relative no-print">
            <Search
              className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                lang === 'ar' ? 'right-3' : 'left-3'
              }`}
            />
            <input
              type="text"
              value={loFilter}
              onChange={(e) => setLoFilter(e.target.value)}
              placeholder={t.sec4FilterPlaceholder}
              className={`py-1 text-xs border border-[#8EA9DB] rounded bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-white/60 ${
                lang === 'ar' ? 'pr-8 pl-3' : 'pl-8 pr-3'
              }`}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse" dir={tableDir}>
            <thead className="bg-[#D9E1F2] dark:bg-slate-800 print:bg-[#D9E1F2] border-b-2 border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7] text-xs text-[#1F3864] dark:text-slate-200 print:text-[#1F3864]">
              <tr>
                <th className="px-4 py-2 text-center font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">Badge No</th>
                <th className="px-4 py-2 text-start font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">Office Name</th>
                <th className="px-4 py-2 text-start font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">Employee Name</th>
                <th className="px-4 py-2 text-start font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">Position</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">Incentive (IQD)</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">Transportation (IQD)</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">Bonus (IQD)</th>
                <th className="px-4 py-2 text-end font-bold">Total (IQD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
              {filteredActiveLOs.map((lo, idx) => {
                const rowTotal =
                  lo.proposalIncentiveIqd + lo.transportationIqd + lo.bonusIqd;
                return (
                  <tr
                    key={lo.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/30 print:bg-slate-50/70' : 'bg-white dark:bg-slate-900 print:bg-white'}
                  >
                    <td className="px-4 py-1.5 text-center font-mono-num text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{lo.badgeNo}</span>
                    </td>
                    <td className="px-4 py-1.5 text-start text-slate-800 dark:text-slate-200 print:text-slate-800 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{lo.branch}</span>
                    </td>
                    <td className="px-4 py-1.5 text-start font-medium text-slate-900 dark:text-slate-100 print:text-slate-900 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{lo.name}</span>
                    </td>
                    <td className="px-4 py-1.5 text-start text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{lo.positionLabel}</span>
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                      {formatIqd(lo.proposalIncentiveIqd)}
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                      {formatIqd(lo.transportationIqd)}
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                      {formatIqd(lo.bonusIqd)}
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num font-bold text-slate-900 dark:text-slate-100 print:text-slate-900" dir="ltr">
                      {formatIqd(rowTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-[#D9E1F2] dark:bg-slate-800 print:bg-[#D9E1F2] border-t-2 border-[#8EA9DB] dark:border-slate-700 print:border-[#8EA9DB] font-bold text-slate-900 dark:text-slate-100 print:text-slate-900">
              <tr>
                <td colSpan={4} className="px-4 py-2 text-start border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]">
                  {t.sec4Total(report.activeLOs.length)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]" dir="ltr">
                  {formatIqd(report.activeLOSTotals.incentiveIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]" dir="ltr">
                  {formatIqd(report.activeLOSTotals.transportationIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#B4C6E7] dark:border-slate-700 print:border-[#B4C6E7]" dir="ltr">
                  {formatIqd(report.activeLOSTotals.bonusIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num" dir="ltr">
                  {formatIqd(report.activeLOSTotals.totalIqd)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section 5: Detailed Supervisors (LOS - Deep Teal #115E59 Banner) */}
      <section className="bg-white dark:bg-slate-900 print:bg-white border border-slate-300 dark:border-slate-700 print:border-slate-300 rounded-md overflow-hidden print-break-avoid">
        <div className="px-5 py-2.5 bg-[#115E59] text-white text-center">
          <h2 className="text-sm font-bold">{t.sec5Title}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse" dir={tableDir}>
            <thead className="bg-[#CCFBF1] dark:bg-teal-950/50 print:bg-[#CCFBF1] border-b-2 border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4] text-xs text-[#134E4A] dark:text-teal-200 print:text-[#134E4A]">
              <tr>
                <th className="px-4 py-2 text-center font-bold border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">Badge No</th>
                <th className="px-4 py-2 text-start font-bold border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">Office Name</th>
                <th className="px-4 py-2 text-start font-bold border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">Employee Name</th>
                <th className="px-4 py-2 text-start font-bold border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">Position</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">Incentive (IQD)</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">Transportation (IQD)</th>
                <th className="px-4 py-2 text-end font-bold border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">Bonus (IQD)</th>
                <th className="px-4 py-2 text-end font-bold">Total (IQD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
              {report.supervisors.map((sup, idx) => {
                const rowTotal =
                  sup.proposalIncentiveIqd + sup.transportationIqd + sup.bonusIqd;
                return (
                  <tr
                    key={sup.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/30 print:bg-slate-50/70' : 'bg-white dark:bg-slate-900 print:bg-white'}
                  >
                    <td className="px-4 py-1.5 text-center font-mono-num text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{sup.badgeNo}</span>
                    </td>
                    <td className="px-4 py-1.5 text-start text-slate-800 dark:text-slate-200 print:text-slate-800 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{sup.branch}</span>
                    </td>
                    <td className="px-4 py-1.5 text-start font-medium text-slate-900 dark:text-slate-100 print:text-slate-900 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{sup.name}</span>
                    </td>
                    <td className="px-4 py-1.5 text-start text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                      <span dir="ltr">{sup.positionLabel}</span>
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                      {formatIqd(sup.proposalIncentiveIqd)}
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                      {formatIqd(sup.transportationIqd)}
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                      {formatIqd(sup.bonusIqd)}
                    </td>
                    <td className="px-4 py-1.5 text-end font-mono-num font-bold text-slate-900 dark:text-slate-100 print:text-slate-900" dir="ltr">
                      {formatIqd(rowTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 border-[#14B8A6] dark:border-teal-700 print:border-[#14B8A6] font-bold text-sm">
              <tr className="bg-[#E6FFFA] dark:bg-teal-950/60 print:bg-[#E6FFFA] text-slate-900 dark:text-slate-100 print:text-slate-900">
                <td colSpan={4} className="px-4 py-2 text-start border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]">
                  {t.sec5Total}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]" dir="ltr">
                  {formatIqd(report.supervisorTotals.incentiveIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]" dir="ltr">
                  {formatIqd(report.supervisorTotals.transportationIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num border-e border-[#5EEAD4] dark:border-teal-800 print:border-[#5EEAD4]" dir="ltr">
                  {formatIqd(report.supervisorTotals.bonusIqd)}
                </td>
                <td className="px-4 py-2 text-end font-mono-num" dir="ltr">
                  {formatIqd(report.supervisorTotals.totalIqd)}
                </td>
              </tr>
              {report.coAndSupport.length === 0 && (
                <tr className="bg-[#1F3864] text-white">
                  <td colSpan={4} className="px-4 py-2.5 text-start border-e border-[#305496]">
                    {t.sec5GrandTotalNoSupport}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num border-e border-[#305496]" dir="ltr">
                    {formatIqd(report.kpis.totalIncentivesIqd)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num border-e border-[#305496]" dir="ltr">
                    {formatIqd(report.kpis.totalTransportationIqd)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num border-e border-[#305496]" dir="ltr">
                    {formatIqd(report.kpis.totalBonusIqd)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num" dir="ltr">
                    {formatIqd(report.kpis.grandTotalIqd)}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section 6: Credit Coordinators (CO) & Collection/Support Staff */}
      {report.coAndSupport.length > 0 && (
        <section className="bg-white dark:bg-slate-900 print:bg-white border border-slate-300 dark:border-slate-700 print:border-slate-300 rounded-md overflow-hidden print-break-avoid">
          <div className="px-5 py-2.5 bg-[#334155] text-white text-center">
            <h2 className="text-sm font-bold">{t.sec6Title}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse" dir={tableDir}>
              <thead className="bg-[#E2E8F0] dark:bg-slate-800 print:bg-[#E2E8F0] border-b-2 border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8] text-xs text-[#1E293B] dark:text-slate-200 print:text-[#1E293B]">
                <tr>
                  <th className="px-4 py-2 text-center font-bold border-e border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8]">Badge No</th>
                  <th className="px-4 py-2 text-start font-bold border-e border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8]">Office Name</th>
                  <th className="px-4 py-2 text-start font-bold border-e border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8]">Employee Name</th>
                  <th className="px-4 py-2 text-start font-bold border-e border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8]">Position</th>
                  <th className="px-4 py-2 text-end font-bold border-e border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8]">Incentive (IQD)</th>
                  <th className="px-4 py-2 text-end font-bold border-e border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8]">Transportation (IQD)</th>
                  <th className="px-4 py-2 text-end font-bold border-e border-[#94A3B8] dark:border-slate-700 print:border-[#94A3B8]">Bonus (IQD)</th>
                  <th className="px-4 py-2 text-end font-bold">Total (IQD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
                {report.coAndSupport.map((emp, idx) => {
                  const rowTotal =
                    emp.proposalIncentiveIqd + emp.transportationIqd + emp.bonusIqd;
                  return (
                    <tr
                      key={emp.id}
                      className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/30 print:bg-slate-50/70' : 'bg-white dark:bg-slate-900 print:bg-white'}
                    >
                      <td className="px-4 py-1.5 text-center font-mono-num text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                        <span dir="ltr">{emp.badgeNo}</span>
                      </td>
                      <td className="px-4 py-1.5 text-start text-slate-800 dark:text-slate-200 print:text-slate-800 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                        <span dir="ltr">{emp.branch}</span>
                      </td>
                      <td className="px-4 py-1.5 text-start font-medium text-slate-900 dark:text-slate-100 print:text-slate-900 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                        <span dir="ltr">{emp.name}</span>
                      </td>
                      <td className="px-4 py-1.5 text-start text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 border-e border-slate-200 dark:border-slate-800 print:border-slate-200">
                        <span dir="ltr">{emp.positionLabel}</span>
                      </td>
                      <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                        {formatIqd(emp.proposalIncentiveIqd)}
                      </td>
                      <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                        {formatIqd(emp.transportationIqd)}
                      </td>
                      <td className="px-4 py-1.5 text-end font-mono-num border-e border-slate-200 dark:border-slate-800 print:border-slate-200" dir="ltr">
                        {formatIqd(emp.bonusIqd)}
                      </td>
                      <td className="px-4 py-1.5 text-end font-mono-num font-bold text-slate-900 dark:text-slate-100 print:text-slate-900" dir="ltr">
                        {formatIqd(rowTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-slate-400 dark:border-slate-700 print:border-slate-400 font-bold text-sm">
                <tr className="bg-[#E2E8F0] dark:bg-slate-800 print:bg-[#E2E8F0] text-slate-900 dark:text-slate-100 print:text-slate-900">
                  <td colSpan={4} className="px-4 py-2 text-start border-e border-slate-300 dark:border-slate-700 print:border-slate-300">
                    {t.sec6Total}
                  </td>
                  <td className="px-4 py-2 text-end font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300" dir="ltr">
                    {formatIqd(report.coAndSupportTotals.incentiveIqd)}
                  </td>
                  <td className="px-4 py-2 text-end font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300" dir="ltr">
                    {formatIqd(report.coAndSupportTotals.transportationIqd)}
                  </td>
                  <td className="px-4 py-2 text-end font-mono-num border-e border-slate-300 dark:border-slate-700 print:border-slate-300" dir="ltr">
                    {formatIqd(report.coAndSupportTotals.bonusIqd)}
                  </td>
                  <td className="px-4 py-2 text-end font-mono-num" dir="ltr">
                    {formatIqd(report.coAndSupportTotals.totalIqd)}
                  </td>
                </tr>
                <tr className="bg-[#1F3864] text-white">
                  <td colSpan={4} className="px-4 py-2.5 text-start border-e border-[#305496]">
                    {t.sec6GrandTotalAll}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num border-e border-[#305496]" dir="ltr">
                    {formatIqd(report.kpis.totalIncentivesIqd)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num border-e border-[#305496]" dir="ltr">
                    {formatIqd(report.kpis.totalTransportationIqd)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num border-e border-[#305496]" dir="ltr">
                    {formatIqd(report.kpis.totalBonusIqd)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono-num" dir="ltr">
                    {formatIqd(report.kpis.grandTotalIqd)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
