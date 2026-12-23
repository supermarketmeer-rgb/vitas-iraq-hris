import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  ColumnMappingEntry,
  DuplicateIdWarning,
  FieldDataType,
  Language,
  MappingConfig,
  UploadedPayrollFile,
} from '../types/payroll';
import { getUnmappedColumns } from '../utils/comparisonEngine';

interface MappingPanelProps {
  lang: Language;
  manualFile: UploadedPayrollFile;
  hrFile: UploadedPayrollFile;
  mapping: MappingConfig;
  duplicateWarnings: DuplicateIdWarning[];
  duplicatesAcknowledged: boolean;
  onChangeMapping: (next: MappingConfig) => void;
  onResetAutoMatch: () => void;
  onAcknowledgeDuplicates: (val: boolean) => void;
  onBack: () => void;
  onCompare: () => void;
}

export function MappingPanel({
  lang,
  manualFile,
  hrFile,
  mapping,
  duplicateWarnings,
  duplicatesAcknowledged,
  onChangeMapping,
  onResetAutoMatch,
  onAcknowledgeDuplicates,
  onBack,
  onCompare,
}: MappingPanelProps) {
  const manualCols = manualFile.parsedSheet.columns;
  const hrCols = hrFile.parsedSheet.columns;
  const { unmappedManual, unmappedHr } = getUnmappedColumns(
    manualFile.parsedSheet,
    hrFile.parsedSheet,
    mapping,
  );

  const missingPrimaryKey =
    mapping.manualIdColIndex === null || mapping.hrIdColIndex === null;
  const enabledCompleteCols = mapping.columns.filter(
    (c) => c.enabled && c.manualColIndex !== null && c.hrColIndex !== null,
  );
  const hasDuplicates = duplicateWarnings.length > 0;
  const canRun =
    !missingPrimaryKey &&
    enabledCompleteCols.length > 0 &&
    (!hasDuplicates || duplicatesAcknowledged);

  const updateRow = (id: string, patch: Partial<ColumnMappingEntry>) => {
    const nextCols = mapping.columns.map((c) => {
      if (c.id !== id) return c;
      const updated = { ...c, ...patch, autoMatched: false };
      if (patch.manualColIndex !== undefined) {
        const mc = manualCols.find((x) => x.index === patch.manualColIndex);
        updated.manualHeader = mc?.header ?? null;
        if (mc && !c.label.trim()) updated.label = mc.header;
      }
      if (patch.hrColIndex !== undefined) {
        const hc = hrCols.find((x) => x.index === patch.hrColIndex);
        updated.hrHeader = hc?.header ?? null;
      }
      return updated;
    });
    onChangeMapping({ ...mapping, columns: nextCols });
  };

  const addRow = () => {
    const nextId = `custom_${Date.now()}`;
    onChangeMapping({
      ...mapping,
      columns: [
        ...mapping.columns,
        {
          id: nextId,
          label: '',
          manualColIndex: null,
          hrColIndex: null,
          manualHeader: null,
          hrHeader: null,
          dataType: 'number',
          enabled: true,
          autoMatched: false,
          confidence: 0,
        },
      ],
    });
  };

  const removeRow = (id: string) => {
    onChangeMapping({
      ...mapping,
      columns: mapping.columns.filter((c) => c.id !== id),
    });
  };

  const ForwardIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, 'mappingTitle')}
          </h1>
          <p className="text-sm text-slate-600">{t(lang, 'mappingSubtitle')}</p>
        </div>

        <button
          type="button"
          onClick={onResetAutoMatch}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t(lang, 'autoMatchReset')}</span>
        </button>
      </div>

      {/* Primary Key Selection Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900">
          {t(lang, 'primaryKeysTitle')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Employee ID Row */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-900">
              {t(lang, 'employeeIdField')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">{t(lang, 'manualColumn')}</span>
                <select
                  value={mapping.manualIdColIndex ?? ''}
                  onChange={(e) =>
                    onChangeMapping({
                      ...mapping,
                      manualIdColIndex: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className={`w-full h-10 px-3 text-sm rounded-lg border bg-white ${
                    mapping.manualIdColIndex === null
                      ? 'border-rose-400 text-rose-900'
                      : 'border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="">{t(lang, 'selectColumn')}</option>
                  {manualCols.map((c) => (
                    <option key={c.index} value={c.index}>
                      {c.header}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-500">{t(lang, 'hrColumn')}</span>
                <select
                  value={mapping.hrIdColIndex ?? ''}
                  onChange={(e) =>
                    onChangeMapping({
                      ...mapping,
                      hrIdColIndex: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className={`w-full h-10 px-3 text-sm rounded-lg border bg-white ${
                    mapping.hrIdColIndex === null
                      ? 'border-rose-400 text-rose-900'
                      : 'border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="">{t(lang, 'selectColumn')}</option>
                  {hrCols.map((c) => (
                    <option key={c.index} value={c.index}>
                      {c.header}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Employee Name Row */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-900">
              {t(lang, 'employeeNameField')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">{t(lang, 'manualColumn')}</span>
                <select
                  value={mapping.manualNameColIndex ?? ''}
                  onChange={(e) =>
                    onChangeMapping({
                      ...mapping,
                      manualNameColIndex: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                >
                  <option value="">{t(lang, 'noneOptional')}</option>
                  {manualCols.map((c) => (
                    <option key={c.index} value={c.index}>
                      {c.header}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-500">{t(lang, 'hrColumn')}</span>
                <select
                  value={mapping.hrNameColIndex ?? ''}
                  onChange={(e) =>
                    onChangeMapping({
                      ...mapping,
                      hrNameColIndex: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                >
                  <option value="">{t(lang, 'noneOptional')}</option>
                  {hrCols.map((c) => (
                    <option key={c.index} value={c.index}>
                      {c.header}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* Precision rules */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={mapping.ignoreDecimals}
                onChange={(e) =>
                  onChangeMapping({
                    ...mapping,
                    ignoreDecimals: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded border-slate-300 text-[#0f4c81] focus:ring-[#0f4c81]"
              />
              <span>{t(lang, 'ignoreDecimalsLabel')}</span>
            </label>

            <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={mapping.normalizeLeadingZeros}
                onChange={(e) =>
                  onChangeMapping({
                    ...mapping,
                    normalizeLeadingZeros: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded border-slate-300 text-[#0f4c81] focus:ring-[#0f4c81]"
              />
              <span>{t(lang, 'normalizeZerosLabel')}</span>
            </label>
          </div>

          <label className={`inline-flex items-center gap-2.5 text-sm text-slate-700 ${mapping.ignoreDecimals ? 'opacity-50' : ''}`}>
            <span>{t(lang, 'toleranceLabel')}:</span>
            <select
              disabled={mapping.ignoreDecimals}
              value={mapping.numericTolerance}
              onChange={(e) =>
                onChangeMapping({
                  ...mapping,
                  numericTolerance: Number(e.target.value),
                })
              }
              className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
            >
              <option value={0}>0 (exact)</option>
              <option value={0.001}>0.001</option>
              <option value={0.01}>0.01</option>
              <option value={0.1}>0.1</option>
              <option value={1}>1.0</option>
            </select>
          </label>
        </div>

        {missingPrimaryKey && (
          <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'keyMappingError')}</span>
          </div>
        )}
      </section>

      {/* Mapped Columns Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
            <span className="font-semibold text-slate-900">
              {t(lang, 'enabledColsSummary', {
                enabled: enabledCompleteCols.length,
                total: mapping.columns.length,
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0f4c81] bg-[#f0f7fc] hover:bg-[#e0eef9] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(lang, 'addMappingRow')}</span>
          </button>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 text-center w-16">{t(lang, 'includeCol')}</th>
                <th className="py-3 px-4 text-start">{t(lang, 'colReportName')}</th>
                <th className="py-3 px-4 text-start">{t(lang, 'manualColumn')}</th>
                <th className="py-3 px-4 text-start">{t(lang, 'hrColumn')}</th>
                <th className="py-3 px-4 text-start w-40">{t(lang, 'colDataType')}</th>
                <th className="py-3 px-4 text-center w-20">{t(lang, 'colStatus')}</th>
                <th className="py-3 px-4 text-center w-14">
                  <span className="sr-only">{t(lang, 'removeCol')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mapping.columns.map((row) => (
                <tr
                  key={row.id}
                  className={row.enabled ? 'bg-white hover:bg-slate-50/70' : 'bg-slate-50/60 opacity-65'}
                >
                  <td className="py-2.5 px-4 text-center">
                    <input
                      type="checkbox"
                      aria-label={row.label || row.id}
                      checked={row.enabled}
                      onChange={(e) => updateRow(row.id, { enabled: e.target.checked })}
                      className="w-4 h-4 rounded border-slate-300 text-[#0f4c81] focus:ring-[#0f4c81]"
                    />
                  </td>
                  <td className="py-2.5 px-4">
                    <input
                      type="text"
                      value={row.label}
                      placeholder={t(lang, 'colReportName')}
                      onChange={(e) => updateRow(row.id, { label: e.target.value })}
                      className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900 focus:border-[#0f4c81]"
                    />
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      value={row.manualColIndex ?? ''}
                      onChange={(e) =>
                        updateRow(row.id, {
                          manualColIndex: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                    >
                      <option value="">{t(lang, 'selectColumn')}</option>
                      {manualCols.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.header}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      value={row.hrColIndex ?? ''}
                      onChange={(e) =>
                        updateRow(row.id, {
                          hrColIndex: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                    >
                      <option value="">{t(lang, 'selectColumn')}</option>
                      {hrCols.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.header}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      value={row.dataType}
                      onChange={(e) =>
                        updateRow(row.id, { dataType: e.target.value as FieldDataType })
                      }
                      className="w-full h-9 px-2.5 text-xs font-medium border border-slate-200 rounded-md bg-white text-slate-800"
                    >
                      <option value="number">{t(lang, 'typeNumber')}</option>
                      <option value="date">{t(lang, 'typeDate')}</option>
                      <option value="text">{t(lang, 'typeText')}</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-4 text-center text-xs text-slate-500">
                    {row.autoMatched ? t(lang, 'statusAuto') : t(lang, 'statusManual')}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      aria-label={t(lang, 'removeCol')}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unmapped Columns Transparency Notice */}
      {(unmappedManual.length > 0 || unmappedHr.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">
              {t(lang, 'unmappedManualTitle')} ({unmappedManual.length})
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {unmappedManual.length > 0
                ? unmappedManual.map((c) => c.header).join(' · ')
                : t(lang, 'allColsMapped')}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">
              {t(lang, 'unmappedHrTitle')} ({unmappedHr.length})
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {unmappedHr.length > 0
                ? unmappedHr.map((c) => c.header).join(' · ')
                : t(lang, 'allColsMapped')}
            </p>
          </div>
        </div>
      )}

      {/* Duplicate acknowledgement if present */}
      {hasDuplicates && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              {t(lang, 'duplicatesDetectedInResult', { n: duplicateWarnings.length })}{' '}
              {t(lang, 'duplicateProceedHint')}
            </span>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-amber-950 whitespace-nowrap shrink-0 cursor-pointer">
            <input
              type="checkbox"
              checked={duplicatesAcknowledged}
              onChange={(e) => onAcknowledgeDuplicates(e.target.checked)}
              className="w-4 h-4 rounded border-amber-400 text-[#0f4c81]"
            />
            <span>{t(lang, 'acknowledgeDuplicates')}</span>
          </label>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-end gap-4 pt-2">
        <div className="flex items-center gap-3">
          {enabledCompleteCols.length === 0 && (
            <span className="text-xs text-rose-700">{t(lang, 'sameKeyNotice')}</span>
          )}
          <button
            type="button"
            disabled={!canRun}
            onClick={onCompare}
            style={{ color: '#ffffff' }}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold !text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-400 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap min-h-[42px] cursor-pointer"
          >
            <span>{t(lang, 'runComparison')}</span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
