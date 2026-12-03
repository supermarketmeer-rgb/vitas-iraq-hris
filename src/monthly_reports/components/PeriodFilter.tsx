import React from 'react';
import { Calendar, ChevronRight } from 'lucide-react';
import { FilterState, Language } from '../types/hr';
import { getAvailableMonths } from '../services/reportingEngine';

interface PeriodFilterProps {
  filters: FilterState;
  onFilterChange: (newFilters: Partial<FilterState>) => void;
  language: Language;
}

export const PeriodFilter: React.FC<PeriodFilterProps> = ({
  filters,
  onFilterChange,
  language
}) => {
  const isAr = language === 'ar';
  const availableMonths = getAvailableMonths();

  const getMonthBounds = (ym: string) => {
    const [yStr, mStr] = ym.split('-');
    const y = Number(yStr) || 2026;
    const m = Number(mStr) || 1;
    const lastDay = new Date(y, m, 0).getDate();
    return {
      fromDate: `${yStr}-${mStr}-01`,
      toDate: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`
    };
  };

  const presets = [
    { id: 'month', labelEn: 'This Month (Oct 2026)', labelAr: 'الشهر الحالي (تشرين الأول 2026)', month: '2026-10', year: '2026', fromDate: '2026-10-01', toDate: '2026-10-31' },
    { id: 'prev_month', labelEn: 'Previous Month (Sep 2026)', labelAr: 'الشهر السابق (أيلول 2026)', month: '2026-09', year: '2026', fromDate: '2026-09-01', toDate: '2026-09-30' },
    { id: 'q3', labelEn: 'Q3 2026', labelAr: 'الربع الثالث 2026', month: '2026-09', year: '2026', fromDate: '2026-07-01', toDate: '2026-09-30' },
    { id: 'q2', labelEn: 'Q2 2026', labelAr: 'الربع الثاني 2026', month: '2026-06', year: '2026', fromDate: '2026-04-01', toDate: '2026-06-30' },
    { id: 'ytd', labelEn: 'Year to Date 2026', labelAr: 'منذ بداية عام 2026', month: '2026-10', year: '2026', fromDate: '2026-01-01', toDate: '2026-12-31' },
    { id: 'prev_year', labelEn: 'FY 2025', labelAr: 'السنة المالية 2025', month: '2025-12', year: '2025', fromDate: '2025-01-01', toDate: '2025-12-31' },
    { id: 'custom', labelEn: 'Custom Range', labelAr: 'فترة مخصصة', month: filters.selectedMonth, year: filters.selectedYear, fromDate: filters.fromDate, toDate: filters.toDate }
  ];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            {isAr ? 'تحديد الفترة الزمنية للتقرير' : 'Reporting Period & Date Filters'}
          </h3>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
          {filters.selectedMonth}
        </span>
      </div>

      {/* Quick Preset Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
        {presets.map((preset) => {
          const isActive = filters.selectedMonth === preset.month && filters.periodType === preset.id;
          return (
            <button
              key={preset.id}
              onClick={() => {
                onFilterChange({
                  periodType: preset.id as any,
                  selectedMonth: preset.month,
                  selectedYear: preset.year,
                  fromDate: preset.fromDate,
                  toDate: preset.toDate
                });
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-slate-900 dark:bg-teal-600 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {isAr ? preset.labelAr : preset.labelEn}
            </button>
          );
        })}
      </div>

      {/* Selectors Grid: Month, Year, Custom Dates */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
        {/* Month Selector */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            {isAr ? 'الشهر المالي' : 'Fiscal Month'}
          </label>
          <select
            value={filters.selectedMonth}
            onChange={(e) => {
              const ym = e.target.value;
              const bounds = getMonthBounds(ym);
              onFilterChange({
                periodType: 'month',
                selectedMonth: ym,
                selectedYear: ym.slice(0, 4),
                fromDate: bounds.fromDate,
                toDate: bounds.toDate
              });
            }}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m} {m === '2026-10' ? (isAr ? '(الأحدث - تشرين 2026)' : '(Latest)') : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Year Selector */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            {isAr ? 'السنة المالية' : 'Fiscal Year'}
          </label>
          <select
            value={filters.selectedYear}
            onChange={(e) => {
              const yr = e.target.value;
              onFilterChange({
                periodType: 'year',
                selectedYear: yr,
                selectedMonth: `${yr}-10`,
                fromDate: `${yr}-01-01`,
                toDate: `${yr}-12-31`
              });
            }}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
          >
            <option value="2026">FY 2026</option>
            <option value="2025">FY 2025</option>
            <option value="2024">FY 2024</option>
          </select>
        </div>

        {/* From Date */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            {isAr ? 'من تاريخ' : 'From Date'}
          </label>
          <input
            type="date"
            value={filters.fromDate}
            onChange={(e) => {
              const val = e.target.value;
              onFilterChange({
                fromDate: val,
                periodType: 'custom',
                ...(val && /^\d{4}-\d{2}/.test(val) ? { selectedMonth: val.slice(0, 7), selectedYear: val.slice(0, 4) } : {})
              });
            }}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-1 focus:ring-teal-500"
          />
        </div>

        {/* To Date */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            {isAr ? 'إلى تاريخ' : 'To Date'}
          </label>
          <input
            type="date"
            value={filters.toDate}
            onChange={(e) => onFilterChange({ toDate: e.target.value, periodType: 'custom' })}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-1 focus:ring-teal-500"
          />
        </div>
      </div>
    </div>
  );
};
