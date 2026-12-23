import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Search } from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  CellComparison,
  ComparisonResult,
  Language,
} from '../types/payroll';
import { formatNumber, formatSignedNumber } from '../utils/normalizers';

interface ColumnDiffViewProps {
  lang: Language;
  result: ComparisonResult;
  selectedColumnId: string | null;
  onSelectColumn: (mappingId: string) => void;
  onSelectEmployee: (canonicalId: string) => void;
}

type SortKey = 'id' | 'name' | 'manual' | 'hr' | 'diff';
type SortDir = 'asc' | 'desc';

function renderNoteLabel(cmp: CellComparison, lang: Language): string {
  switch (cmp.status) {
    case 'blank_vs_zero':
      return t(lang, 'zeroNote');
    case 'blank_vs_value':
      return t(lang, 'blankValueNote');
    case 'text_diff':
      return t(lang, 'textMismatchNote');
    case 'date_diff':
      return t(lang, 'dateMismatchNote');
    case 'type_mismatch':
      return t(lang, 'typeMismatchNote');
    default:
      return '';
  }
}

export function ColumnDiffView({
  lang,
  result,
  selectedColumnId,
  onSelectColumn,
  onSelectEmployee,
}: ColumnDiffViewProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('id');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const diffReports = useMemo(
    () => result.columnReports.filter((r) => r.diffCount > 0),
    [result.columnReports],
  );
  const matchedReports = useMemo(
    () => result.columnReports.filter((r) => r.diffCount === 0),
    [result.columnReports],
  );

  const activeReport =
    diffReports.find((r) => r.mappingId === selectedColumnId) ?? diffReports[0] ?? null;

  const filteredRows = useMemo(() => {
    if (!activeReport) return [];
    const q = search.trim().toLowerCase();
    let rows = activeReport.differences;
    if (q) {
      rows = rows.filter(
        (item) =>
          item.displayId.toLowerCase().includes(q) ||
          item.canonicalId.toLowerCase().includes(q) ||
          item.employeeName.toLowerCase().includes(q),
      );
    }

    const sorted = [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'id') {
        const aN = /^\d+$/.test(a.canonicalId);
        const bN = /^\d+$/.test(b.canonicalId);
        cmp = aN && bN
          ? Number(a.canonicalId) - Number(b.canonicalId)
          : a.canonicalId.localeCompare(b.canonicalId);
      } else if (sortKey === 'name') {
        cmp = a.employeeName.localeCompare(b.employeeName);
      } else if (sortKey === 'manual') {
        cmp =
          (a.comparison.manual.numberValue ?? -Infinity) -
          (b.comparison.manual.numberValue ?? -Infinity);
      } else if (sortKey === 'hr') {
        cmp =
          (a.comparison.hr.numberValue ?? -Infinity) -
          (b.comparison.hr.numberValue ?? -Infinity);
      } else if (sortKey === 'diff') {
        cmp =
          (a.comparison.numericDiff ?? -Infinity) -
          (b.comparison.numericDiff ?? -Infinity);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [activeReport, search, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'diff' ? 'desc' : 'asc');
    }
  };

  const totals = useMemo(() => {
    if (!activeReport) return null;
    const hasNumeric =
      activeReport.dataType === 'number' ||
      filteredRows.some((item) => item.comparison.numericDiff !== null);
    if (!hasNumeric) return null;
    let manualSum = 0;
    let hrSum = 0;
    let diffSum = 0;
    for (const item of filteredRows) {
      if (item.comparison.manual.numberValue !== null) {
        manualSum += item.comparison.manual.numberValue;
      }
      if (item.comparison.hr.numberValue !== null) {
        hrSum += item.comparison.hr.numberValue;
      }
      if (item.comparison.numericDiff !== null) {
        diffSum += item.comparison.numericDiff;
      }
    }
    return { manualSum, hrSum, diffSum };
  }, [activeReport, filteredRows]);

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 inline ms-1" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 inline ms-1" />
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t(lang, 'columnsTitle')}
        </h1>
        <p className="text-sm text-slate-600">{t(lang, 'columnsSubtitle')}</p>
      </div>

      {diffReports.length === 0 ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
          <p className="text-base font-semibold text-emerald-950">
            {t(lang, 'noColumnDiffs')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar listing columns with diffs */}
          <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h2 className="text-xs font-semibold text-slate-700">
                {t(lang, 'columnsWithDiffsOnly')} ({diffReports.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {diffReports.map((rep) => {
                const active = activeReport?.mappingId === rep.mappingId;
                return (
                  <button
                    key={rep.mappingId}
                    type="button"
                    onClick={() => onSelectColumn(rep.mappingId)}
                    className={`w-full px-4 py-3 text-start flex items-center justify-between gap-3 transition-colors ${
                      active
                        ? 'bg-[#f0f7fc] text-[#0b2545] font-semibold'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-sm truncate">{rep.label}</span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-rose-700 shrink-0">
                      {rep.diffCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {matchedReports.length > 0 && (
              <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-3 space-y-1.5">
                <h3 className="text-xs font-medium text-slate-500">
                  {t(lang, 'columnsMatched')} ({matchedReports.length})
                </h3>
                <p className="text-xs text-emerald-700 leading-relaxed">
                  {matchedReports.map((r) => r.label).join(' · ')}
                </p>
              </div>
            )}
          </aside>

          {/* Main Per-Column Difference Table */}
          {activeReport && (
            <section className="lg:col-span-9 bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* Report Header + Search */}
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <h2 className="text-lg font-bold text-slate-900">
                    {activeReport.label}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span dir="ltr">{activeReport.manualHeader} ↔ {activeReport.hrHeader}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t(lang, 'excludedMatchedNote', { n: activeReport.matchedCount })}
                    </span>
                  </div>
                </div>

                <div className="relative w-full sm:w-64 shrink-0">
                  <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t(lang, 'searchPlaceholder')}
                    className="w-full h-10 ps-9 pe-3 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#0f4c81]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto table-scroll">
                <table className="w-full text-sm border-collapse min-w-[680px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 text-start w-28">
                        <button type="button" onClick={() => toggleSort('id')} className="hover:text-slate-900 whitespace-nowrap">
                          {t(lang, 'tableEmpId')}
                          <SortIcon col="id" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-start">
                        <button type="button" onClick={() => toggleSort('name')} className="hover:text-slate-900 whitespace-nowrap">
                          {t(lang, 'tableEmpName')}
                          <SortIcon col="name" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-end">
                        <button type="button" onClick={() => toggleSort('manual')} className="hover:text-slate-900 whitespace-nowrap">
                          {t(lang, 'tableManualValue')}
                          <SortIcon col="manual" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-end">
                        <button type="button" onClick={() => toggleSort('hr')} className="hover:text-slate-900 whitespace-nowrap">
                          {t(lang, 'tableHrValue')}
                          <SortIcon col="hr" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-end">
                        <button type="button" onClick={() => toggleSort('diff')} className="hover:text-slate-900 whitespace-nowrap">
                          {t(lang, 'tableDifference')}
                          <SortIcon col="diff" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-start w-36">{t(lang, 'tableNote')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.map((item) => {
                      const cmp = item.comparison;
                      const isBlankZero = cmp.status === 'blank_vs_zero';
                      const note = renderNoteLabel(cmp, lang);
                      return (
                        <tr
                          key={item.canonicalId}
                          onClick={() => onSelectEmployee(item.canonicalId)}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-900" dir="ltr">
                            {item.displayId}
                          </td>
                          <td className="py-3 px-4 text-slate-800">{item.employeeName}</td>
                          <td className="py-3 px-4 text-end font-mono tabular-nums text-slate-900" dir="ltr">
                            {cmp.manual.isBlank ? (
                              <span className="font-sans text-xs text-amber-700 italic">
                                ({t(lang, 'blankLabel')})
                              </span>
                            ) : (
                              cmp.manual.displayValue
                            )}
                          </td>
                          <td className="py-3 px-4 text-end font-mono tabular-nums text-slate-900" dir="ltr">
                            {cmp.hr.isBlank ? (
                              <span className="font-sans text-xs text-amber-700 italic">
                                ({t(lang, 'blankLabel')})
                              </span>
                            ) : (
                              cmp.hr.displayValue
                            )}
                          </td>
                          <td
                            className={`py-3 px-4 text-end font-mono tabular-nums font-semibold ${
                              isBlankZero ? 'text-amber-700' : 'text-rose-700'
                            }`}
                            dir="ltr"
                          >
                            {cmp.numericDiff !== null
                              ? formatSignedNumber(cmp.numericDiff)
                              : '≠'}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {note ? (
                              <span className={isBlankZero ? 'text-amber-700 font-medium' : 'text-slate-600'}>
                                {note}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                          {t(lang, 'noResultsMatch')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {totals && filteredRows.length > 0 && (
                    <tfoot>
                      <tr className="bg-slate-50 border-t-2 border-slate-200 font-semibold text-slate-900">
                        <td colSpan={2} className="py-3 px-4 text-xs">
                          {t(lang, 'totalsRow')} ({filteredRows.length})
                        </td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums" dir="ltr">
                          {formatNumber(totals.manualSum)}
                        </td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums" dir="ltr">
                          {formatNumber(totals.hrSum)}
                        </td>
                        <td
                          className={`py-3 px-4 text-end font-mono tabular-nums ${
                            Math.abs(totals.diffSum) > 0 ? 'text-rose-700' : 'text-slate-700'
                          }`}
                          dir="ltr"
                        >
                          {formatSignedNumber(totals.diffSum)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {t(lang, 'rowsShown', {
                    shown: filteredRows.length,
                    total: activeReport.diffCount,
                  })}
                </span>
                <span>{t(lang, 'clickRowHint')}</span>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
