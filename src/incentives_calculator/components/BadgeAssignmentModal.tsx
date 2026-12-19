import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  KeyRound,
  Search,
  X,
} from 'lucide-react';
import { normalizeBadgeKey } from '../utils/badgeRegistry';
import { AppLang, TRANSLATIONS } from '../utils/i18n';

export interface BadgeAssignmentItem {
  id: string;
  name: string;
  subtitle: string;
  badgeNo: string;
}

interface BadgeAssignmentModalProps {
  lang: AppLang;
  sourceLabel: string;
  items: BadgeAssignmentItem[];
  knownBadgeKeys: Set<string>;
  warnDuplicates?: boolean;
  onSave: (badgeMap: Record<string, string>) => void;
  onClose: () => void;
}

export const BadgeAssignmentModal: React.FC<BadgeAssignmentModalProps> = ({
  lang,
  sourceLabel,
  items,
  knownBadgeKeys,
  warnDuplicates = true,
  onSave,
  onClose,
}) => {
  const t = TRANSLATIONS[lang].badgeModal;

  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const item of items) {
      init[item.id] = item.badgeNo || '';
    }
    return init;
  });

  const initialMissingCount = useMemo(
    () => items.filter((it) => !it.badgeNo.trim()).length,
    [items]
  );

  const [filterMode, setFilterMode] = useState<'missing' | 'all'>(() =>
    initialMissingCount > 0 && initialMissingCount < items.length
      ? 'missing'
      : 'all'
  );
  const [search, setSearch] = useState('');
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const stats = useMemo(() => {
    let filled = 0;
    let missing = 0;
    let matchedKnown = 0;
    const badgeCounts = new Map<string, number>();

    for (const item of items) {
      const val = (drafts[item.id] ?? '').trim();
      const bKey = normalizeBadgeKey(val);
      if (bKey) {
        filled++;
        if (knownBadgeKeys.has(bKey)) matchedKnown++;
        badgeCounts.set(bKey, (badgeCounts.get(bKey) || 0) + 1);
      } else {
        missing++;
      }
    }

    const duplicateKeys = new Set<string>();
    if (warnDuplicates) {
      for (const [k, cnt] of badgeCounts.entries()) {
        if (cnt > 1) duplicateKeys.add(k);
      }
    }

    return { filled, missing, matchedKnown, duplicateKeys };
  }, [items, drafts, knownBadgeKeys, warnDuplicates]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      // Keep rows that were originally missing visible while typing in "Missing" tab
      // so entering the first character never unmounts the focused input.
      if (filterMode === 'missing' && item.badgeNo.trim()) return false;
      const val = (drafts[item.id] ?? '').trim();
      if (q) {
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          val.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, drafts, filterMode, search]);

  const handleChange = (id: string, value: string) => {
    setDrafts((prev) => ({ ...prev, [id]: value }));
  };

  const handlePaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    visibleIndex: number
  ) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted || !/[\r\n\t]/.test(pasted)) return;

    const lines = pasted
      .split(/\r?\n/)
      .map((line) => line.split('\t')[0].trim());
    // Strip trailing empty line from Excel copy
    while (lines.length > 0 && lines[lines.length - 1] === '') {
      lines.pop();
    }
    if (lines.length <= 1) return;

    e.preventDefault();
    setDrafts((prev) => {
      const next = { ...prev };
      for (
        let offset = 0;
        offset < lines.length && visibleIndex + offset < visibleItems.length;
        offset++
      ) {
        const targetItem = visibleItems[visibleIndex + offset];
        next[targetItem.id] = lines[offset];
      }
      return next;
    });
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    visibleIndex: number
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextItem = visibleItems[visibleIndex + 1];
      if (nextItem) {
        inputRefs.current[nextItem.id]?.focus();
        inputRefs.current[nextItem.id]?.select();
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: Record<string, string> = {};
    for (const item of items) {
      cleaned[item.id] = (drafts[item.id] ?? '').trim();
    }
    onSave(cleaned);
  };

  const modalContent = (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="incentives-calc-root fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/80 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                {t.title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t.subtitle(sourceLabel)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
            aria-label={t.closeLater}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary & Controls Strip */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold font-mono-num">
              {t.countFilled(stats.filled, items.length)}
            </span>
            {stats.missing > 0 ? (
              <span className="px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold font-mono-num">
                {t.countMissing(stats.missing)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t.allCompleted}</span>
              </span>
            )}
            {stats.duplicateKeys.size > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{t.duplicateWarning(stats.duplicateKeys.size)}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                  lang === 'ar' ? 'right-2.5' : 'left-2.5'
                }`}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className={`py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg w-48 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                  lang === 'ar' ? 'pr-8 pl-2.5' : 'pl-8 pr-2.5'
                }`}
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setFilterMode('missing')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filterMode === 'missing'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.filterMissing(stats.missing)}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filterMode === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.filterAll(items.length)}
              </button>
            </div>
          </div>
        </div>

        {/* Paste Hint */}
        <div className="px-5 py-2 bg-teal-50/60 dark:bg-teal-950/20 border-b border-slate-200 dark:border-slate-800 text-[11px] text-teal-900 dark:text-teal-300">
          {t.pasteTip}
        </div>

        {/* Rows List */}
        <div className="flex-1 overflow-y-auto">
          {visibleItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.noRowsMatch}
            </div>
          ) : (
            <table
              className="w-full text-xs sm:text-sm border-collapse"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="w-12 px-3 py-2.5 text-center font-semibold">#</th>
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {t.colName}
                  </th>
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {t.colDetails}
                  </th>
                  <th className="w-44 px-3 py-2.5 text-start font-semibold">
                    Badge No
                  </th>
                  <th className="w-36 px-3 py-2.5 text-center font-semibold">
                    {t.colStatus}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {visibleItems.map((item, vIdx) => {
                  const val = drafts[item.id] ?? '';
                  const trimmed = val.trim();
                  const bKey = normalizeBadgeKey(trimmed);
                  const isDup = Boolean(bKey && stats.duplicateKeys.has(bKey));
                  const isKnown = Boolean(bKey && knownBadgeKeys.has(bKey));

                  return (
                    <tr
                      key={item.id}
                      className={
                        isDup
                          ? 'bg-red-50/50 dark:bg-red-950/20'
                          : !trimmed
                            ? 'bg-amber-50/30 dark:bg-amber-950/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="px-3 py-2 text-center font-mono-num text-slate-500 dark:text-slate-400">
                        {vIdx + 1}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </td>
                      <td
                        className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400 font-mono-num"
                        dir="ltr"
                      >
                        {item.subtitle}
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          ref={(el) => {
                            inputRefs.current[item.id] = el;
                          }}
                          type="text"
                          dir="ltr"
                          value={val}
                          placeholder={t.badgePlaceholder}
                          onChange={(e) => handleChange(item.id, e.target.value)}
                          onPaste={(e) => handlePaste(e, vIdx)}
                          onKeyDown={(e) => handleKeyDown(e, vIdx)}
                          className={`w-full px-2.5 py-1.5 text-xs font-mono-num rounded-md border bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                            isDup
                              ? 'border-red-500 focus:ring-red-500'
                              : trimmed
                                ? 'border-teal-500/70 focus:ring-teal-600'
                                : 'border-amber-400 dark:border-amber-600 focus:ring-amber-500'
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {!trimmed ? (
                          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                            {t.statusMissing}
                          </span>
                        ) : isDup ? (
                          <span className="text-[11px] font-semibold text-red-700 dark:text-red-400">
                            {t.statusDuplicate}
                          </span>
                        ) : isKnown ? (
                          <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                            {t.statusMatched}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            {t.statusNew}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t.footerNote}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {t.closeLater}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t.saveBtn}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
