import React from 'react';
import { RotateCcw, RefreshCw } from 'lucide-react';
import { DEFAULT_FORMULA_CONFIG, FormulaConfig } from '../types/incentives';
import { AppLang, TRANSLATIONS } from '../utils/i18n';

interface FormulaSettingsPanelProps {
  lang: AppLang;
  config: FormulaConfig;
  onChangeConfig: (next: FormulaConfig) => void;
  onReapplyToTable: () => void;
  hasRows: boolean;
}

export const FormulaSettingsPanel: React.FC<FormulaSettingsPanelProps> = ({
  lang,
  config,
  onChangeConfig,
  onReapplyToTable,
  hasRows,
}) => {
  const t = TRANSLATIONS[lang].settings;

  const updateField = <K extends keyof FormulaConfig>(
    key: K,
    value: FormulaConfig[K]
  ) => {
    onChangeConfig({ ...config, [key]: value });
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t.title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onChangeConfig(DEFAULT_FORMULA_CONFIG)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.resetDefault}</span>
          </button>
          {hasRows && (
            <button
              type="button"
              onClick={onReapplyToTable}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.reapplyBtn}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t.rateLabel}
          </span>
          <input
            type="number"
            dir="ltr"
            value={config.exchangeRateIqd}
            onChange={(e) =>
              updateField('exchangeRateIqd', Number(e.target.value) || 0)
            }
            className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            {t.rateHint}
          </span>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t.metricLabel}
          </span>
          <select
            value={config.targetAchieverMetric}
            onChange={(e) =>
              updateField(
                'targetAchieverMetric',
                e.target.value as 'bonus' | 'incentive'
              )
            }
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="bonus">{t.metricBonusOption}</option>
            <option value="incentive">{t.metricIncentiveOption}</option>
          </select>
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            {t.metricHint}
          </span>
        </label>
      </div>
    </div>
  );
};
