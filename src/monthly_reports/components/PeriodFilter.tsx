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
    const y = Number(yStr) || new Date().getFullYear();
    const m = Number(mStr) || 1;
    const lastDay = new Date(y, m, 0).getDate();
    return {
      fromDate: `${yStr}-${mStr}-01`,
      toDate: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`
    };
  };

  const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const AR_MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonthIdx = now.getMonth();
  const curYM = `${curYear}-${String(curMonthIdx + 1).padStart(2, '0')}`;
  const curBounds = getMonthBounds(curYM);

  const prevDate = new Date(curYear, curMonthIdx - 1, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonthIdx = prevDate.getMonth();
  const prevYM = `${prevYear}-${String(prevMonthIdx + 1).padStart(2, '0')}`;
  const prevBounds = getMonthBounds(prevYM);

  const presets = [
    {
      id: 'month',
      labelEn: `This Month (${EN_MONTHS[curMonthIdx]} ${curYear})`,
      labelAr: `الشهر الحالي (${AR_MONTHS[curMonthIdx]} ${curYear})`,
      month: curYM,
      year: String(curYear),
      fromDate: curBounds.fromDate,
      toDate: curBounds.toDate
    },
    {
      id: 'prev_month',
      labelEn: `Previous Month (${EN_MONTHS[prevMonthIdx]} ${prevYear})`,
      labelAr: `الشهر السابق (${AR_MONTHS[prevMonthIdx]} ${prevYear})`,
      month: prevYM,
      year: String(prevYear),
      fromDate: prevBounds.fromDate,
      toDate: prevBounds.toDate
    },
    { id: 'q4', labelEn: `Q4 ${curYear}`, labelAr: `الربع الرابع ${curYear}`, month: `${curYear}-12`, year: String(curYear), fromDate: `${curYear}-10-01`, toDate: `${curYear}-12-31` },
    { id: 'q3', labelEn: `Q3 ${curYear}`, labelAr: `الربع الثالث ${curYear}`, month: `${curYear}-09`, year: String(curYear), fromDate: `${curYear}-07-01`, toDate: `${curYear}-09-30` },
    { id: 'q2', labelEn: `Q2 ${curYear}`, labelAr: `الربع الثاني ${curYear}`, month: `${curYear}-06`, year: String(curYear), fromDate: `${curYear}-04-01`, toDate: `${curYear}-06-30` },
    { id: 'ytd', labelEn: `Year to Date ${curYear}`, labelAr: `منذ بداية عام ${curYear}`, month: curYM, year: String(curYear), fromDate: `${curYear}-01-01`, toDate: `${curYear}-12-31` },
    { id: 'prev_year', labelEn: `FY ${curYear - 1}`, labelAr: `السنة المالية ${curYear - 1}`, month: `${curYear - 1}-12`, year: String(curYear - 1), fromDate: `${curYear - 1}-01-01`, toDate: `${curYear - 1}-12-31` },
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
              style={isActive ? { backgroundColor: '#0d9488', color: '#ffffff' } : undefined}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors border ${
                isActive
                  ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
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
                {m} {m === curYM ? (isAr ? '(الشهر الحالي)' : '(Current)') : ''}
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
                selectedMonth: yr === String(curYear) ? curYM : `${yr}-12`,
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
