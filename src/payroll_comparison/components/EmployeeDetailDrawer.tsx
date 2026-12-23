import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  ComparisonResult,
  EmployeeComparisonRow,
  Language,
} from '../types/payroll';
import { formatSignedNumber } from '../utils/normalizers';

interface EmployeeDetailDrawerProps {
  lang: Language;
  employee: EmployeeComparisonRow | null;
  result: ComparisonResult;
  onClose: () => void;
}

export function EmployeeDetailDrawer({
  lang,
  employee,
  result,
  onClose,
}: EmployeeDetailDrawerProps) {
  useEffect(() => {
    if (!employee) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [employee, onClose]);

  if (!employee) return null;

  const isMissing = employee.status === 'only_manual' || employee.status === 'only_hr';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'drawerTitle')}
    >
      <div
        className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div className="space-y-1 min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {employee.employeeName}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span dir="ltr">ID: {employee.displayId}</span>
              {employee.manualRowNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans">
                    {t(lang, 'manualRowRef', { n: employee.manualRowNumber })}
                  </span>
                </>
              )}
              {employee.hrRowNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans">
                    {t(lang, 'hrRowRef', { n: employee.hrRowNumber })}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'closeDrawer')}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 flex-1">
          {/* Status alerts */}
          {employee.status === 'matched' && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{t(lang, 'statusMatched')}</span>
            </div>
          )}

          {employee.status === 'only_manual' && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{t(lang, 'onlyInManualNotice')}</span>
            </div>
          )}

          {employee.status === 'only_hr' && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{t(lang, 'onlyInHrNotice')}</span>
            </div>
          )}

          {employee.nameMismatch && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">{t(lang, 'nameDiffWarning')}</p>
              <p>
                {t(lang, 'sourceManual')}: <span className="font-medium">{employee.manualName}</span>
                {' · '}
                {t(lang, 'sourceHr')}: <span className="font-medium">{employee.hrName}</span>
              </p>
            </div>
          )}

          {employee.hasDuplicateWarning && employee.duplicateRowsNote && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                {t(lang, 'duplicateWarningDetail')} {employee.duplicateRowsNote}
              </span>
            </div>
          )}

          {/* Field-by-field Comparison Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 text-start">{t(lang, 'fieldColumn')}</th>
                  <th className="py-3 px-3 text-end">{t(lang, 'tableManualValue')}</th>
                  <th className="py-3 px-3 text-end">{t(lang, 'tableHrValue')}</th>
                  <th className="py-3 px-3 text-end">{t(lang, 'tableDifference')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.activeMappings.map((col) => {
                  const cmp = employee.cells[col.id];
                  if (!cmp) return null;
                  const isBlankZero = cmp.status === 'blank_vs_zero';
                  const rowHighlight = isMissing
                    ? ''
                    : !cmp.isDifferent
                      ? ''
                      : isBlankZero
                        ? 'bg-amber-50/70'
                        : 'bg-rose-50/70';

                  return (
                    <tr key={col.id} className={rowHighlight}>
                      <td className="py-3 px-4 font-medium text-slate-800">{col.label}</td>
                      <td className="py-3 px-3 text-end font-mono tabular-nums text-xs text-slate-900" dir="ltr">
                        {employee.status === 'only_hr' ? (
                          <span className="text-slate-300">—</span>
                        ) : cmp.manual.isBlank ? (
                          <span className="font-sans text-amber-700 italic">
                            ({t(lang, 'blankLabel')})
                          </span>
                        ) : (
                          cmp.manual.displayValue
                        )}
                      </td>
                      <td className="py-3 px-3 text-end font-mono tabular-nums text-xs text-slate-900" dir="ltr">
                        {employee.status === 'only_manual' ? (
                          <span className="text-slate-300">—</span>
                        ) : cmp.hr.isBlank ? (
                          <span className="font-sans text-amber-700 italic">
                            ({t(lang, 'blankLabel')})
                          </span>
                        ) : (
                          cmp.hr.displayValue
                        )}
                      </td>
                      <td className="py-3 px-3 text-end font-mono tabular-nums text-xs font-semibold" dir="ltr">
                        {isMissing ? (
                          <span className="text-slate-400">—</span>
                        ) : !cmp.isDifferent ? (
                          <span className="font-sans text-emerald-700 font-normal">
                            {t(lang, 'statusMatched')}
                          </span>
                        ) : cmp.numericDiff !== null ? (
                          <div className="flex flex-col items-end">
                            <span className={isBlankZero ? 'text-amber-700' : 'text-rose-700'}>
                              {formatSignedNumber(cmp.numericDiff)}
                            </span>
                            {isBlankZero && (
                              <span className="font-sans text-[11px] font-normal text-amber-700">
                                {t(lang, 'zeroNote')}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-rose-700">≠</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end sticky bottom-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
          >
            {t(lang, 'closeDrawer')}
          </button>
        </div>
      </div>
    </div>
  );
}
