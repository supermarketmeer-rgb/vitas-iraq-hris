import React, { useState, useMemo } from 'react';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Columns3, 
  ChevronLeft, 
  ChevronRight, 
  Download,
  Check
} from 'lucide-react';
import { ReportDefinition, Language } from '../types/hr';
import { formatCurrencyIQD, formatNumber, formatPercent } from '../services/reportingEngine';
import { getLocalizedDepartment, getLocalizedJobTitle } from '../../utils/nameHelper';
import { getBranchName } from '../../utils/branchHelper';

const BILINGUAL_ENUM_MAP: Record<string, { en: string; ar: string }> = {
  male: { en: 'Male', ar: 'ذكر' },
  'ذكر': { en: 'Male', ar: 'ذكر' },
  female: { en: 'Female', ar: 'أنثى' },
  'أنثى': { en: 'Female', ar: 'أنثى' },
  'انثى': { en: 'Female', ar: 'أنثى' },
  yes: { en: 'Yes', ar: 'نعم' },
  y: { en: 'Yes', ar: 'نعم' },
  'نعم': { en: 'Yes', ar: 'نعم' },
  no: { en: 'No', ar: 'لا' },
  n: { en: 'No', ar: 'لا' },
  'لا': { en: 'No', ar: 'لا' },
  field: { en: 'Field', ar: 'ميداني' },
  'ميداني': { en: 'Field', ar: 'ميداني' },
  line: { en: 'Line', ar: 'إداري' },
  'إداري': { en: 'Line', ar: 'إداري' },
  'field job': { en: 'Field Job', ar: 'عمل ميداني' },
  'عمل ميداني': { en: 'Field Job', ar: 'عمل ميداني' },
  'office job': { en: 'Office Job', ar: 'عمل مكتبي' },
  'عمل مكتبي': { en: 'Office Job', ar: 'عمل مكتبي' },
  'main office': { en: 'Main Office', ar: 'الإدارة العامة' },
  'الإدارة العامة': { en: 'Main Office', ar: 'الإدارة العامة' },
  'الادارة العامة': { en: 'Main Office', ar: 'الإدارة العامة' },
  branch: { en: 'Branch', ar: 'فرع' },
  'فرع': { en: 'Branch', ar: 'فرع' },
  'senior management': { en: 'Senior Management', ar: 'الإدارة العليا' },
  'الإدارة العليا': { en: 'Senior Management', ar: 'الإدارة العليا' },
  'middle management': { en: 'Middle Management', ar: 'الإدارة الوسطى' },
  'الإدارة الوسطى': { en: 'Middle Management', ar: 'الإدارة الوسطى' },
  'non management': { en: 'Non Management', ar: 'غير إداري' },
  'غير إداري': { en: 'Non Management', ar: 'غير إداري' },
  iraq: { en: 'Iraqi', ar: 'عراقي' },
  iraqi: { en: 'Iraqi', ar: 'عراقي' },
  'عراقي': { en: 'Iraqi', ar: 'عراقي' },
  'العراقية': { en: 'Iraqi', ar: 'عراقي' },
  'العراق': { en: 'Iraqi', ar: 'عراقي' },
  'موظف': { en: 'Employee', ar: 'موظف' },
  employee: { en: 'Employee', ar: 'موظف' },
  active: { en: 'Active', ar: 'نشط' },
  'نشط': { en: 'Active', ar: 'نشط' },
  terminated: { en: 'Terminated', ar: 'منتهية خدمته' },
  'منتهية خدمته': { en: 'Terminated', ar: 'منتهية خدمته' },
  'n/a': { en: 'N/A', ar: 'غير محدد' },
  'غير محدد': { en: 'N/A', ar: 'غير محدد' },
  married: { en: 'Married', ar: 'متأهل' },
  'متأهل': { en: 'Married', ar: 'متأهل' },
  'متزوج': { en: 'Married', ar: 'متأهل' },
  single: { en: 'Single', ar: 'أعزب' },
  'أعزب': { en: 'Single', ar: 'أعزب' },
  divorced: { en: 'Divorced', ar: 'مطلق' },
  'مطلق': { en: 'Divorced', ar: 'مطلق' },
  widowed: { en: 'Widowed', ar: 'أرمل' },
  'أرمل': { en: 'Widowed', ar: 'أرمل' },
};

function resolveLocalizedValue(row: any, colKey: string, isAr: boolean): any {
  const langSuffix = isAr ? 'Ar' : 'En';
  const langKey = `${colKey}${langSuffix}`;
  const lang = isAr ? 'ar' : 'en';
  const raw = row[colKey];
  const preferred = (row[langKey] !== undefined && row[langKey] !== null && row[langKey] !== '')
    ? row[langKey]
    : raw;

  if (preferred === null || preferred === undefined || preferred === '' || typeof preferred === 'number') {
    return preferred;
  }

  const str = String(preferred).trim();

  if (colKey === 'office' || colKey === 'branch') {
    return getBranchName(row.officeAr || str, row.officeEn || str, lang);
  }
  if (colKey === 'department') {
    const localized = getLocalizedDepartment(str, lang);
    // If preferred had untranslated text in the other language, try the base raw field too
    if (localized === str && raw && String(raw).trim() !== str) {
      return getLocalizedDepartment(String(raw).trim(), lang);
    }
    return localized;
  }
  if (colKey === 'position' || colKey === 'position1' || colKey === 'position2' || colKey === 'microfinPosition' || colKey === 'microfinHeadcount') {
    return getLocalizedJobTitle(str, lang);
  }

  const enumHit = BILINGUAL_ENUM_MAP[str.toLowerCase()];
  if (enumHit) {
    return isAr ? enumHit.ar : enumHit.en;
  }

  return preferred;
}

function isDeductionColumn(colKey: string): boolean {
  const k = colKey.toLowerCase();
  return (
    k.includes('deduct') ||
    k.includes('tax') ||
    k.includes('loan') ||
    k.includes('absence') ||
    k.includes('socialsecurity') ||
    k.includes('insurance')
  );
}

function isHighlightTotalColumn(colKey: string): boolean {
  const k = colKey.toLowerCase();
  return (
    k.includes('gross') ||
    k.includes('net') ||
    k === 'salary' ||
    k === 'monthlysalary' ||
    k === 'basicsalary' ||
    k === 'currentbasicsalary' ||
    k === 'totalcost'
  );
}

interface DataTableProps {
  report: ReportDefinition;
  data: any[];
  selectedColumns: string[];
  onToggleColumn: (colKey: string) => void;
  onResetColumns: () => void;
  onSelectAllColumns?: () => void;
  language: Language;
  isDark?: boolean;
}

export const DataTable: React.FC<DataTableProps> = ({
  report,
  data,
  selectedColumns,
  onToggleColumn,
  onResetColumns,
  onSelectAllColumns,
  language,
  isDark = false
}) => {
  const isAr = language === 'ar';
  const [sortKey, setSortKey] = useState<string>(report.defaultSort?.key || '');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(report.defaultSort?.direction || 'asc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [isColumnDropdownOpen, setIsColumnDropdownOpen] = useState(false);

  // Active column definitions
  const activeColumns = useMemo(() => {
    return selectedColumns
      .map(key => report.columns.find(c => c.key === key))
      .filter(Boolean) as typeof report.columns;
  }, [report, selectedColumns]);

  // Handle column sorting
  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  // Sorted data
  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    return [...data].sort((a, b) => {
      let valA = resolveLocalizedValue(a, sortKey, isAr);
      let valB = resolveLocalizedValue(b, sortKey, isAr);

      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortDir === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [data, sortKey, sortDir, isAr]);

  // Pagination calculation
  const totalRecords = sortedData.length;
  const effectivePageSize = pageSize === -1 ? totalRecords : pageSize;
  const totalPages = Math.ceil(totalRecords / (effectivePageSize || 1)) || 1;
  const paginatedData = useMemo(() => {
    if (pageSize === -1) return sortedData;
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  // Summary Totals Row
  const columnTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    activeColumns.forEach(col => {
      if (col.type === 'currency' || col.type === 'number') {
        const sum = data.reduce((acc, row) => {
          const raw = row[col.key];
          const num = typeof raw === 'number' ? raw : (parseFloat(String(raw).replace(/[^0-9.-]/g, '')) || 0);
          return acc + (isNaN(num) ? 0 : num);
        }, 0);
        totals[col.key] = sum;
      }
    });
    return totals;
  }, [data, activeColumns]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden flex flex-col">
      
      {/* Table Toolbar */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
        
        {/* Left: Record count */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {isAr ? 'نتائج التقرير:' : 'Report Records:'}
          </span>
          <span className="text-xs px-2 py-0.5 rounded-md font-mono font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
            {formatNumber(totalRecords)} {isAr ? 'سجل' : 'rows'}
          </span>
        </div>

        {/* Right: Controls & Column Selector */}
        <div className="flex items-center gap-2.5">
          
          {/* Page Size Selector */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span className="hidden sm:inline">{isAr ? 'عرض:' : 'Show:'}</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="-1">{isAr ? 'الكل (All)' : 'All'}</option>
            </select>
          </div>

          {/* Show / Hide Columns Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsColumnDropdownOpen(!isColumnDropdownOpen)}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors shadow-2xs"
            >
              <Columns3 className="w-3.5 h-3.5 text-slate-500" />
              <span>{isAr ? 'الأعمدة' : 'Columns'}</span>
              <span className="text-[10px] px-1.5 rounded-full bg-slate-200 dark:bg-slate-700 font-mono">
                {activeColumns.length}
              </span>
            </button>

            {isColumnDropdownOpen && (
              <div className="absolute z-30 top-full mt-1 right-0 rtl:right-auto rtl:left-0 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-2.5 text-xs animate-in fade-in zoom-in-95 duration-100">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {isAr ? 'إظهار / إخفاء الأعمدة' : 'Customize Columns'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onSelectAllColumns || onResetColumns}
                      className="text-[11px] text-teal-600 dark:text-teal-400 hover:underline font-semibold"
                    >
                      {isAr ? 'تحديد الكل' : 'Select All'}
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <button
                      type="button"
                      onClick={onResetColumns}
                      className="text-[11px] text-slate-500 hover:underline"
                    >
                      {isAr ? 'استعادة الافتراضي' : 'Reset'}
                    </button>
                  </div>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1 custom-scrollbar pr-1">
                  {report.columns.map(col => {
                    const isChecked = selectedColumns.includes(col.key);
                    return (
                      <label
                        key={col.key}
                        className="flex items-center gap-2 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleColumn(col.key)}
                          className="rounded text-teal-600 focus:ring-teal-500"
                        />
                        <span className="text-slate-700 dark:text-slate-300">
                          {isAr ? (col.headerAr || col.headerEn) : col.headerEn}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Main Table Viewport — Matching Payroll Master Table Design */}
      <div className={`overflow-x-auto custom-scrollbar ${isDark ? 'bg-[#0a0c10]' : 'bg-white'}`}>
        <table className={`monthly-reports-table w-full ${isAr ? 'text-right' : 'text-left'} border-collapse text-xs`}>
          <thead className="sticky top-0 z-20 shadow-md" style={{ backgroundColor: '#0284c7' }}>
            <tr
              style={{ backgroundColor: '#0284c7', color: '#ffffff' }}
              className="select-none font-bold text-white text-xs whitespace-nowrap"
            >
              {activeColumns.map((col) => {
                const isSorted = sortKey === col.key;
                const isNumeric = col.type === 'currency' || col.type === 'number' || col.type === 'percent';
                const isIndexCol = col.key === 'num' || col.key === 'sn';
                return (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    style={{
                      minWidth: col.width || 110,
                      backgroundColor: '#0284c7',
                      color: '#ffffff'
                    }}
                    className={`p-3 cursor-pointer whitespace-nowrap font-bold border-r border-sky-600/40 text-white transition-colors hover:bg-sky-700 ${
                      isIndexCol ? 'text-center' : isNumeric ? (isAr ? 'text-left' : 'text-right') : (isAr ? 'text-right' : 'text-left')
                    }`}
                  >
                    <div className={`flex items-center gap-1.5 ${isIndexCol ? 'justify-center' : isNumeric ? (isAr ? 'justify-start' : 'justify-end') : 'justify-start'}`}>
                      <span
                        style={{ color: '#ffffff' }}
                        className="font-bold tracking-wide text-white"
                      >
                        {isAr ? (col.headerAr || col.headerEn) : col.headerEn}
                      </span>
                      <span
                        style={{ color: '#ffffff' }}
                        className="text-white"
                      >
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-white" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-white" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-75 hover:opacity-100 text-white" />
                        )}
                      </span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className={`divide-y text-xs font-normal ${isDark ? 'divide-white/5 text-slate-200 bg-[#0a0c10]' : 'divide-slate-200 text-slate-900 bg-white'}`}>
            {paginatedData.map((row, rowIdx) => {
              // ── HQ Report: row-level colour coding ──
              const isHqReport = report.id === 'hq_report';
              const hqIsResigned = isHqReport && !!row.isResigned;
              const hqIsNewHire  = isHqReport && !!row.isNewHire && !hqIsResigned;

              // row style (overrides default when flagged)
              const rowStyle: React.CSSProperties = hqIsResigned
                ? { backgroundColor: '#dc2626', color: '#ffffff' }
                : hqIsNewHire
                ? { backgroundColor: '#0d9488', color: '#ffffff' }
                : {};

              const rowClassName = hqIsResigned
                ? 'report-row-resigned transition-colors font-sans text-xs'
                : hqIsNewHire
                ? 'report-row-newhire transition-colors font-sans text-xs'
                : `transition-colors font-sans text-xs ${
                    isDark ? 'hover:bg-teal-500/10' : 'hover:bg-slate-100 bg-white text-slate-900'
                  }`;

              return (
                <tr
                  key={row.id || rowIdx}
                  className={rowClassName}
                  style={rowStyle}
                >
                  {activeColumns.map((col) => {
                    const rawVal = resolveLocalizedValue(row, col.key, isAr);
                    const isNumeric = col.type === 'currency' || col.type === 'number' || col.type === 'percent';
                    const isIndexCol = col.key === 'num' || col.key === 'sn';
                    const isBadgeCol = col.key === 'empId' || col.key === 'employeeCode' || col.key === 'badgeNo' || col.key === 'badge_no';
                    const isNameCol = col.key === 'name' || col.key === 'fullName' || col.key === 'employeeName';
                    const isBranchCol = col.key === 'office' || col.key === 'branch';
                    const isDedCol = isNumeric && isDeductionColumn(col.key);
                    const isTotalCol = isNumeric && isHighlightTotalColumn(col.key);

                    // ── Roster Report: cell-level colour coding ──
                    const isRosterReport = report.id === 'roster_report';
                    const isNewHireCell = isRosterReport && col.key === 'newHire';
                    const isTerminatedCell = isRosterReport && col.key === 'terminated';
                    const flagValue = String(row[col.key] || '').trim().toUpperCase();
                    const isFlagYes = flagValue === 'Y' || flagValue === 'YES';

                    let cellStyle: React.CSSProperties = {};
                    let cellClass = '';

                    if (hqIsResigned || hqIsNewHire) {
                      cellStyle = { backgroundColor: 'transparent', color: 'inherit' };
                    } else if (isNewHireCell && isFlagYes) {
                      cellStyle = { backgroundColor: '#0d9488', color: '#ffffff' };
                      cellClass = 'report-cell-newhire';
                    } else if (isTerminatedCell && isFlagYes) {
                      cellStyle = { backgroundColor: '#dc2626', color: '#ffffff' };
                      cellClass = 'report-cell-terminated';
                    }

                    let formattedVal: any = rawVal;
                    if (col.type === 'currency') {
                      formattedVal = formatCurrencyIQD(rawVal);
                    } else if (col.type === 'number') {
                      formattedVal = formatNumber(rawVal);
                    } else if (col.type === 'percent') {
                      formattedVal = typeof rawVal === 'number' ? formatPercent(rawVal) : rawVal;
                    } else if (col.type === 'date' && rawVal) {
                      formattedVal = String(rawVal).substring(0, 10);
                    }

                    // For roster flag cells show localized 'Yes'/'نعم' or '—'
                    if (isNewHireCell || isTerminatedCell) {
                      formattedVal = isFlagYes ? (isAr ? 'نعم' : 'Yes') : '—';
                    }

                    // Payroll-matched column font & border classes
                    const borderClass = isDark ? 'border-white/5' : 'border-slate-200';
                    let colColorClass = isDark ? 'text-slate-200' : 'text-slate-900';
                    if (hqIsResigned || hqIsNewHire) {
                      colColorClass = 'font-medium';
                    } else if (isIndexCol) {
                      colColorClass = isDark ? 'text-slate-400 bg-slate-900/50 font-mono text-center' : 'text-slate-700 bg-slate-100 font-mono text-center';
                    } else if (isBadgeCol) {
                      colColorClass = isDark ? 'text-amber-300 font-mono font-bold' : 'text-amber-800 font-mono font-bold';
                    } else if (isNameCol) {
                      colColorClass = isDark ? 'text-white font-semibold' : 'text-slate-900 font-semibold';
                    } else if (isBranchCol) {
                      colColorClass = isDark ? 'text-sky-200' : 'text-slate-900';
                    } else if (isDedCol) {
                      colColorClass = `payroll-deduction-cell font-mono font-semibold ${isDark ? 'text-red-400' : 'text-red-600'}`;
                    } else if (isTotalCol) {
                      colColorClass = `font-mono font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`;
                    }

                    // Child DOB coloring: >= 18 years automatically in dark red bold, < 18 years in normal black
                    if (/^child[1-6]Dob$/i.test(col.key) && formattedVal && formattedVal !== '—' && formattedVal !== '-') {
                      const dobMatch = String(formattedVal).match(/^(\d{4})-(\d{2})-(\d{2})/);
                      if (dobMatch) {
                        const dobDate = new Date(Number(dobMatch[1]), Number(dobMatch[2]) - 1, Number(dobMatch[3]));
                        const today = new Date();
                        let ageYears = today.getFullYear() - dobDate.getFullYear();
                        const mDiff = today.getMonth() - dobDate.getMonth();
                        if (mDiff < 0 || (mDiff === 0 && today.getDate() < dobDate.getDate())) {
                          ageYears--;
                        }
                        if (ageYears >= 18) {
                          colColorClass = `payroll-deduction-cell font-mono font-bold ${isDark ? 'text-red-400' : 'text-red-600'}`;
                          cellStyle = { ...cellStyle, color: isDark ? '#f87171' : '#dc2626', fontWeight: 700 };
                        } else {
                          cellStyle = { ...cellStyle, color: isDark ? '#e2e8f0' : '#0f172a', fontWeight: 400 };
                        }
                      }
                    }

                    return (
                      <td
                        key={col.key}
                        style={cellStyle}
                        className={`p-3 border-r whitespace-nowrap ${borderClass} ${cellClass} ${colColorClass} ${
                          isNumeric && !isIndexCol ? `${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums font-medium` : ''
                        }`}
                      >
                        {formattedVal !== undefined && formattedVal !== null && formattedVal !== '' ? (
                          formattedVal
                        ) : (
                          <span className={hqIsResigned || hqIsNewHire ? 'opacity-50' : 'text-slate-300 dark:text-slate-600'}>-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {paginatedData.length === 0 && (
              <tr>
                <td colSpan={activeColumns.length} className="text-center py-12 text-slate-500 dark:text-slate-400">
                  <div className="max-w-sm mx-auto space-y-1">
                    <p className="font-semibold text-sm">{isAr ? 'لا توجد بيانات مطابقة' : 'No Matching Records Found'}</p>
                    <p className="text-xs">{isAr ? 'يرجى تجربة تعديل الفلاتر أو مسح كلمات البحث' : 'Try adjusting your filters or clearing search criteria.'}</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>

          {/* Grand Totals Summary Row — Matching Payroll Footer */}
          {paginatedData.length > 0 && Object.keys(columnTotals).length > 0 && (
            <tfoot>
              <tr className={`font-bold border-t-2 ${isDark ? 'bg-[#0f172a] border-white/20 text-white' : 'bg-slate-100 border-slate-300 text-slate-900'}`}>
                {activeColumns.map((col, idx) => {
                  const hasTotal = columnTotals[col.key] !== undefined && col.key !== 'num' && col.key !== 'sn';
                  const isDedCol = isDeductionColumn(col.key);
                  const borderClass = isDark ? 'border-white/10' : 'border-slate-300';

                  if (idx === 0) {
                    return (
                      <td key={col.key} className={`p-3 border-r ${borderClass} whitespace-nowrap uppercase tracking-wider text-xs`}>
                        {isAr ? 'الإجمالي العام' : 'Grand Total'}
                      </td>
                    );
                  }

                  if (hasTotal) {
                    return (
                      <td
                        key={col.key}
                        className={`p-3 border-r ${borderClass} whitespace-nowrap ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums text-xs font-bold ${
                          isDedCol
                            ? `payroll-deduction-cell ${isDark ? 'text-red-400' : 'text-red-600'}`
                            : isDark ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      >
                        {col.type === 'currency' ? formatCurrencyIQD(columnTotals[col.key]) : formatNumber(columnTotals[col.key])}
                      </td>
                    );
                  }

                  return <td key={col.key} className={`p-3 border-r ${borderClass}`}></td>;
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-900/50">
        <div>
          {isAr ? (
            <span>
              عرض الصفحة <span className="font-semibold font-mono text-slate-900 dark:text-white">{currentPage}</span> من <span className="font-semibold font-mono text-slate-900 dark:text-white">{totalPages}</span>
            </span>
          ) : (
            <span>
              Showing Page <span className="font-semibold font-mono text-slate-900 dark:text-white">{currentPage}</span> of <span className="font-semibold font-mono text-slate-900 dark:text-white">{totalPages}</span>
            </span>
          )}
        </div>

        {/* Prev / Next controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
          </button>

          <span className="px-2 font-mono font-medium">
            {currentPage} / {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>
      </div>
    </div>
  );
};
