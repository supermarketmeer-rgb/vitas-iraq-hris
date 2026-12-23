import { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { t } from '../i18n/translations';
import type { ComparisonResult, Language } from '../types/payroll';

interface MissingEmployeesViewProps {
  lang: Language;
  result: ComparisonResult;
  onSelectEmployee: (canonicalId: string) => void;
}

export function MissingEmployeesView({
  lang,
  result,
  onSelectEmployee,
}: MissingEmployeesViewProps) {
  const [tab, setTab] = useState<'manual' | 'hr'>(
    result.onlyInManual.length > 0 ? 'manual' : 'hr',
  );
  const [search, setSearch] = useState('');

  const list = tab === 'manual' ? result.onlyInManual : result.onlyInHr;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (e) =>
        e.displayId.toLowerCase().includes(q) ||
        e.canonicalId.toLowerCase().includes(q) ||
        e.employeeName.toLowerCase().includes(q),
    );
  }, [list, search]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t(lang, 'missingTitle')}
        </h1>
        <p className="text-sm text-slate-600">{t(lang, 'missingSubtitle')}</p>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('manual')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'manual'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(lang, 'onlyManualTab')} ({result.onlyInManual.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('hr')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'hr'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(lang, 'onlyHrTab')} ({result.onlyInHr.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'searchPlaceholder')}
            className="w-full h-10 ps-9 pe-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-[#0f4c81]"
          />
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {list.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
            <p className="text-sm font-medium text-slate-800">
              {tab === 'manual' ? t(lang, 'noMissingManual') : t(lang, 'noMissingHr')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-sm border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 text-start w-28">{t(lang, 'tableEmpId')}</th>
                  <th className="py-3 px-4 text-start min-w-[180px]">{t(lang, 'tableEmpName')}</th>
                  <th className="py-3 px-3 text-center w-20">{t(lang, 'sourceRow')}</th>
                  {result.activeMappings.map((col) => (
                    <th key={col.id} className="py-3 px-3.5 text-end whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((emp) => {
                  const isManual = tab === 'manual';
                  return (
                    <tr
                      key={emp.canonicalId}
                      onClick={() => onSelectEmployee(emp.canonicalId)}
                      className="hover:bg-amber-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-900" dir="ltr">
                        {emp.displayId}
                      </td>
                      <td className="py-3 px-4 text-slate-800">{emp.employeeName}</td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500" dir="ltr">
                        {(isManual ? emp.manualRowNumber : emp.hrRowNumber) ?? '—'}
                      </td>
                      {result.activeMappings.map((col) => {
                        const cmp = emp.cells[col.id];
                        const val = cmp ? (isManual ? cmp.manual : cmp.hr) : null;
                        return (
                          <td key={col.id} className="py-3 px-3.5 text-end font-mono tabular-nums text-xs text-slate-700" dir="ltr">
                            {!val || val.isBlank ? '—' : val.displayValue}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={3 + result.activeMappings.length}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      {t(lang, 'noResultsMatch')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
