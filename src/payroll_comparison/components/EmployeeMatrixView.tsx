import { useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import { t } from '../i18n/translations';
import type { ComparisonResult, Language } from '../types/payroll';
import { formatSignedNumber } from '../utils/normalizers';

interface EmployeeMatrixViewProps {
  lang: Language;
  result: ComparisonResult;
  onSelectEmployee: (canonicalId: string) => void;
}

type MatrixFilter =
  | 'all'
  | 'with_diffs'
  | 'multi_diffs'
  | 'financial_only'
  | 'matched'
  | 'only_manual'
  | 'only_hr';

export function EmployeeMatrixView({
  lang,
  result,
  onSelectEmployee,
}: EmployeeMatrixViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MatrixFilter>('all');
  const [columnFilter, setColumnFilter] = useState<string>('all');

  const filterButtons: { id: MatrixFilter; label: string }[] = [
    { id: 'all', label: t(lang, 'filterAll') },
    { id: 'with_diffs', label: t(lang, 'filterWithDiffs') },
    { id: 'multi_diffs', label: t(lang, 'filterMultiDiffs') },
    { id: 'financial_only', label: t(lang, 'filterFinancialOnly') },
    { id: 'matched', label: t(lang, 'filterMatched') },
    { id: 'only_manual', label: t(lang, 'filterOnlyManual') },
    { id: 'only_hr', label: t(lang, 'filterOnlyHr') },
  ];

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();

    return result.employees.filter((emp) => {
      if (q) {
        const hit =
          emp.displayId.toLowerCase().includes(q) ||
          emp.canonicalId.toLowerCase().includes(q) ||
          emp.employeeName.toLowerCase().includes(q) ||
          (emp.hrName && emp.hrName.toLowerCase().includes(q));
        if (!hit) return false;
      }

      if (filter === 'with_diffs' && emp.status !== 'different') return false;
      if (filter === 'multi_diffs' && !(emp.status === 'different' && emp.diffCount >= 2)) {
        return false;
      }
      if (filter === 'financial_only' && emp.financialDiffCount === 0) return false;
      if (filter === 'matched' && emp.status !== 'matched') return false;
      if (filter === 'only_manual' && emp.status !== 'only_manual') return false;
      if (filter === 'only_hr' && emp.status !== 'only_hr') return false;

      if (columnFilter !== 'all') {
        const cell = emp.cells[columnFilter];
        if (!cell || !cell.isDifferent || emp.status !== 'different') return false;
      }

      return true;
    });
  }, [result.employees, search, filter, columnFilter]);

  const visibleColumns =
    columnFilter === 'all'
      ? result.activeMappings
      : result.activeMappings.filter((m) => m.id === columnFilter);

  const resetFilters = () => {
    setSearch('');
    setFilter('all');
    setColumnFilter('all');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, 'matrixTitle')}
          </h1>
          <p className="text-sm text-slate-600">{t(lang, 'matrixSubtitle')}</p>
        </div>

        {/* Clean color + text legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-rose-100 border border-rose-300" aria-hidden="true" />
            <span>{t(lang, 'legendDiff')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-100 border border-amber-300" aria-hidden="true" />
            <span>{t(lang, 'legendBlankZero')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-white border border-slate-200" aria-hidden="true" />
            <span>{t(lang, 'legendMatched')}</span>
          </span>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'searchPlaceholder')}
              className="w-full h-10 ps-9 pe-3 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#0f4c81]"
            />
          </div>

          <select
            aria-label={t(lang, 'filterByColumn')}
            value={columnFilter}
            onChange={(e) => setColumnFilter(e.target.value)}
            className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 md:w-64 shrink-0"
          >
            <option value="all">{t(lang, 'allColumnsOption')}</option>
            {result.columnReports.map((rep) => (
              <option key={rep.mappingId} value={rep.mappingId}>
                {rep.label} ({rep.diffCount})
              </option>
            ))}
          </select>
        </div>

        {/* Interactive segmented filter buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => {
            const active = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                  active
                    ? 'bg-[#0f4c81] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Wide Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 text-start sticky start-0 bg-slate-50 z-10 min-w-[110px]">
                  {t(lang, 'tableEmpId')}
                </th>
                <th className="py-3 px-4 text-start min-w-[180px]">
                  {t(lang, 'tableEmpName')}
                </th>
                <th className="py-3 px-3 text-center min-w-[110px]">
                  {t(lang, 'matrixStatus')}
                </th>
                {visibleColumns.map((col) => (
                  <th key={col.id} className="py-3 px-3.5 text-end whitespace-nowrap min-w-[125px]">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEmployees.map((emp) => {
                const isMissing = emp.status === 'only_manual' || emp.status === 'only_hr';
                return (
                  <tr
                    key={emp.canonicalId}
                    onClick={() => onSelectEmployee(emp.canonicalId)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-900 sticky start-0 bg-white group-hover:bg-slate-50" dir="ltr">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{emp.displayId}</span>
                        {emp.hasDuplicateWarning && (
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-amber-600 shrink-0"
                            aria-label={t(lang, 'duplicateIdLabel')}
                          />
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                      {emp.employeeName}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap text-xs font-medium">
                      {emp.status === 'matched' && (
                        <span className="text-emerald-700">{t(lang, 'statusMatched')}</span>
                      )}
                      {emp.status === 'different' && (
                        <span className="text-rose-700 font-semibold">
                          {t(lang, 'statusDiffs', { n: emp.diffCount })}
                        </span>
                      )}
                      {emp.status === 'only_manual' && (
                        <span className="text-amber-700 font-semibold">
                          {t(lang, 'statusOnlyManual')}
                        </span>
                      )}
                      {emp.status === 'only_hr' && (
                        <span className="text-amber-700 font-semibold">
                          {t(lang, 'statusOnlyHr')}
                        </span>
                      )}
                    </td>

                    {visibleColumns.map((col) => {
                      const cmp = emp.cells[col.id];
                      if (!cmp) {
                        return (
                          <td key={col.id} className="py-3 px-3.5 text-end text-slate-300">
                            —
                          </td>
                        );
                      }

                      if (isMissing) {
                        const sideVal = emp.status === 'only_manual' ? cmp.manual : cmp.hr;
                        return (
                          <td
                            key={col.id}
                            className="py-3 px-3.5 text-end font-mono tabular-nums text-xs text-slate-600 bg-amber-50/40"
                            dir="ltr"
                          >
                            {sideVal.isBlank ? `(${t(lang, 'blankLabel')})` : sideVal.displayValue}
                          </td>
                        );
                      }

                      if (!cmp.isDifferent) {
                        return (
                          <td
                            key={col.id}
                            className="py-3 px-3.5 text-end font-mono tabular-nums text-xs text-slate-600"
                            dir="ltr"
                          >
                            {cmp.manual.isBlank ? '—' : cmp.manual.displayValue}
                          </td>
                        );
                      }

                      const isBlankZero = cmp.status === 'blank_vs_zero';
                      return (
                        <td
                          key={col.id}
                          className={`py-2.5 px-3.5 text-end font-mono tabular-nums ${
                            isBlankZero
                              ? 'bg-amber-50 text-amber-900'
                              : 'bg-rose-50 text-rose-900'
                          }`}
                          dir="ltr"
                        >
                          <div className="text-xs font-semibold">
                            {cmp.numericDiff !== null
                              ? formatSignedNumber(cmp.numericDiff)
                              : '≠'}
                          </div>
                          {isBlankZero && (
                            <div className="text-[10px] font-sans font-medium opacity-90">
                              {t(lang, 'zeroNote')}
                            </div>
                          )}
                          <div className="text-[11px] opacity-80">
                            {cmp.manual.isBlank ? t(lang, 'blankLabel') : cmp.manual.displayValue}
                            {' / '}
                            {cmp.hr.isBlank ? t(lang, 'blankLabel') : cmp.hr.displayValue}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {filteredEmployees.length === 0 && (
                <tr>
                  <td
                    colSpan={3 + visibleColumns.length}
                    className="py-12 text-center space-y-3"
                  >
                    <p className="text-sm text-slate-500">{t(lang, 'noResultsMatch')}</p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-xs font-semibold text-[#0f4c81] hover:underline"
                    >
                      {t(lang, 'resetFilters')}
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {t(lang, 'showingEmployees', {
              shown: filteredEmployees.length,
              total: result.employees.length,
            })}
          </span>
          <span>{t(lang, 'clickRowHint')}</span>
        </div>
      </section>
    </div>
  );
}
