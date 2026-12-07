import React, { useEffect, useMemo, useState } from 'react';
import { Layers, ArrowUpRight, ArrowDownRight, Minus, X, Info, RefreshCw } from 'lucide-react';
import { Language } from '../types/hr';
import { formatCurrencyIQD, formatNumber } from '../services/reportingEngine';

interface PeriodSnapshot {
  periodMonth: string;
  activeWorkforce: number;
  totalMonthlyPayroll: number;
  performanceIncentives: number;
  overtimeCompensation: number;
  annualTurnoverRate: number;
  isBaseline: boolean;
  updatedAt?: string;
}

interface PeriodComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
}

const MONTH_NAMES_AR = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'
];
const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const formatPeriodLabel = (ym: string, isAr: boolean): string => {
  const [yStr, mStr] = String(ym || '').split('-');
  const mIdx = Number(mStr) - 1;
  if (!yStr || isNaN(mIdx) || mIdx < 0 || mIdx > 11) return ym;
  return isAr
    ? `${MONTH_NAMES_AR[mIdx]} ${yStr} (${ym})`
    : `${MONTH_NAMES_EN[mIdx]} ${yStr} (${MONTH_NAMES_AR[mIdx]})`;
};

export const PeriodComparisonModal: React.FC<PeriodComparisonModalProps> = ({
  isOpen,
  onClose,
  language
}) => {
  const isAr = language === 'ar';

  const [snapshots, setSnapshots] = useState<PeriodSnapshot[]>([]);
  const [currentMonth, setCurrentMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [periodA, setPeriodA] = useState<string>('');
  const [periodB, setPeriodB] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const loadSnapshots = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/reports/period-snapshots');
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to load period snapshots');
      }
      const list: PeriodSnapshot[] = Array.isArray(data.snapshots) ? data.snapshots : [];
      setSnapshots(list);
      if (data.currentMonth) setCurrentMonth(data.currentMonth);
      if (list.length >= 1) {
        setPeriodA((prev) => (prev && list.some((s) => s.periodMonth === prev) ? prev : list[0].periodMonth));
      }
      if (list.length >= 2) {
        setPeriodB((prev) => (prev && list.some((s) => s.periodMonth === prev) ? prev : list[1].periodMonth));
      } else {
        setPeriodB('');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر تحميل بيانات الفترات' : 'Could not load period snapshots'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void loadSnapshots();
    }
  }, [isOpen]);

  const snapA = useMemo(
    () => snapshots.find((s) => s.periodMonth === periodA) || snapshots[0] || null,
    [snapshots, periodA]
  );
  const snapB = useMemo(
    () => (periodB ? snapshots.find((s) => s.periodMonth === periodB) || null : null),
    [snapshots, periodB]
  );

  const hasComparison = Boolean(snapA && snapB && snapA.periodMonth !== snapB.periodMonth);

  if (!isOpen) return null;

  const metrics = [
    {
      nameEn: 'Total Active Workforce',
      nameAr: 'إجمالي الكادر النشط',
      valA: snapA?.activeWorkforce ?? 0,
      valB: snapB?.activeWorkforce ?? null,
      type: 'num' as const,
      isPositiveGood: true
    },
    {
      nameEn: 'Total Monthly Payroll',
      nameAr: 'كتلة الرواتب الإجمالية',
      valA: snapA?.totalMonthlyPayroll ?? 0,
      valB: snapB?.totalMonthlyPayroll ?? null,
      type: 'currency' as const,
      isPositiveGood: false
    },
    {
      nameEn: 'Performance Incentives',
      nameAr: 'إجمالي الحوافز الشهرية',
      valA: snapA?.performanceIncentives ?? 0,
      valB: snapB?.performanceIncentives ?? null,
      type: 'currency' as const,
      isPositiveGood: true
    },
    {
      nameEn: 'Overtime Compensation',
      nameAr: 'أجور العمل الإضافي',
      valA: snapA?.overtimeCompensation ?? 0,
      valB: snapB?.overtimeCompensation ?? null,
      type: 'currency' as const,
      isPositiveGood: false
    },
    {
      nameEn: 'Annual Turnover Rate',
      nameAr: 'معدل دوران الموظفين',
      valA: snapA?.annualTurnoverRate ?? 0,
      valB: snapB?.annualTurnoverRate ?? null,
      type: 'percent' as const,
      isPositiveGood: false
    }
  ];

  const formatMetricVal = (val: number, type: 'num' | 'currency' | 'percent') => {
    if (type === 'currency') return formatCurrencyIQD(val);
    if (type === 'percent') return `${val.toFixed(1)}%`;
    return formatNumber(val);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full shadow-2xl p-6 space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isAr ? 'مقارنة الفترات والتحليل التناظري (Period Comparison)' : 'Period-over-Period Performance Comparison'}
              </h3>
              <p className="text-xs text-slate-500">
                {isAr ? 'بيانات حقيقية 100% من قاعدة البيانات والبيرول — بدون أرقام افتراضية' : '100% live database & payroll figures — zero simulated defaults'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => void loadSnapshots()}
              disabled={isLoading}
              title={isAr ? 'تحديث البيانات الحية' : 'Refresh live data'}
              className="p-1.5 text-slate-500 hover:text-teal-600 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Period Pickers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'الفترة الأساسية (الحالية)' : 'Target Period (Current)'}
            </label>
            <select
              value={periodA || currentMonth}
              onChange={(e) => setPeriodA(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 font-medium text-slate-900 dark:text-slate-100"
            >
              {snapshots.length > 0 ? (
                snapshots.map((s) => (
                  <option key={s.periodMonth} value={s.periodMonth}>
                    {formatPeriodLabel(s.periodMonth, isAr)}
                  </option>
                ))
              ) : (
                <option value={currentMonth}>{formatPeriodLabel(currentMonth, isAr)}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'فترة المقارنة (السابقة)' : 'Comparison Period (Base)'}
            </label>
            <select
              value={periodB}
              onChange={(e) => setPeriodB(e.target.value)}
              disabled={snapshots.length < 2}
              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 font-medium text-slate-900 dark:text-slate-100 disabled:opacity-60"
            >
              {snapshots.length < 2 ? (
                <option value="">
                  {isAr ? 'لا توجد فترة سابقة بعد (شهر البداية الفعلي)' : 'No prior period yet (Go-Live Baseline Month)'}
                </option>
              ) : (
                snapshots
                  .filter((s) => s.periodMonth !== periodA)
                  .map((s) => (
                    <option key={s.periodMonth} value={s.periodMonth}>
                      {formatPeriodLabel(s.periodMonth, isAr)}
                    </option>
                  ))
              )}
            </select>
          </div>
        </div>

        {/* Baseline Notice when only 1 real month exists */}
        {!isLoading && !errorMsg && snapshots.length < 2 && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-teal-200 bg-teal-50/80 dark:bg-teal-950/30 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <p className="leading-relaxed">
              {isAr
                ? `الشهر الحالي (${currentMonth}) هو شهر البداية الفعلي للتطبيق وتم حفظه كخط أساس حقيقي. ستبدأ المقارنة الشهرية الحقيقية تلقائياً ابتداءً من الشهر القادم بعد توفر بيانات شهرين فعليين.`
                : `Current month (${currentMonth}) is recorded as the live go-live baseline. Real period-over-period comparison will automatically begin next month once two actual periods exist.`}
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Metrics Variance Table */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="monthly-reports-table w-full text-xs text-left rtl:text-right border-collapse">
            <thead>
              <tr
                style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}
                className="bg-blue-900 text-white font-semibold border-b border-blue-950"
              >
                <th style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }} className="py-2.5 px-3">
                  {isAr ? 'المؤشر' : 'Metric'}
                </th>
                <th style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }} className="py-2.5 px-3 text-right font-mono">
                  {hasComparison ? `${snapB!.periodMonth} (${isAr ? 'السابق' : 'Prior'})` : (isAr ? 'السابق (غير متوفر)' : 'Prior (N/A)')}
                </th>
                <th style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }} className="py-2.5 px-3 text-right font-mono">
                  {snapA ? `${snapA.periodMonth} (${isAr ? 'الحالي' : 'Current'})` : currentMonth}
                </th>
                <th style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }} className="py-2.5 px-3 text-right font-mono">
                  {isAr ? 'الفارق المطلق' : 'Variance'}
                </th>
                <th style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }} className="py-2.5 px-3 text-right font-mono">
                  {isAr ? 'نسبة التغير' : '% Change'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {metrics.map((m, idx) => {
                const hasPrior = hasComparison && m.valB !== null;
                const diff = hasPrior ? m.valA - (m.valB as number) : 0;
                const pct = hasPrior && (m.valB as number) !== 0 ? (diff / (m.valB as number)) * 100 : 0;
                const isUp = diff > 0;
                const isDown = diff < 0;
                const isGood = m.isPositiveGood ? isUp : isDown;
                const trendColor =
                  !hasPrior || diff === 0
                    ? 'text-slate-400 dark:text-slate-500'
                    : isGood
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400';

                return (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                      {isAr ? m.nameAr : m.nameEn}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                      {hasPrior ? formatMetricVal(m.valB as number, m.type) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {isLoading ? '...' : formatMetricVal(m.valA, m.type)}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono font-medium ${trendColor}`}>
                      {hasPrior
                        ? `${diff > 0 ? '+' : ''}${formatMetricVal(diff, m.type)}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      {hasPrior ? (
                        <span className={`inline-flex items-center gap-1 ${trendColor}`}>
                          {isUp && <ArrowUpRight className="w-3.5 h-3.5" />}
                          {isDown && <ArrowDownRight className="w-3.5 h-3.5" />}
                          {!isUp && !isDown && <Minus className="w-3.5 h-3.5" />}
                          <span>{pct > 0 ? '+' : ''}{pct.toFixed(1)}%</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={onClose}
            style={{ backgroundColor: '#0f172a', color: '#ffffff' }}
            className="px-5 py-2 text-xs font-bold !text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
