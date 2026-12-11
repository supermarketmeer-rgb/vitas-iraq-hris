import React, { useEffect, useState } from 'react';

interface AttendancePruneCardProps {
  language: string;
  isDark: boolean;
}

const formatIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getDateMonthsAgo = (months: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return formatIsoDate(d);
};

export const AttendancePruneCard: React.FC<AttendancePruneCardProps> = ({ language, isDark }) => {
  const isAr = language === 'ar';
  const t = (ar: string, en: string) => (isAr ? ar : en);

  const [beforeDate, setBeforeDate] = useState<string>(() => getDateMonthsAgo(12));
  const [preview, setPreview] = useState<{
    totalRows: number;
    matchingRows: number;
    oldestDate: string | null;
    newestDate: string | null;
  } | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isPruning, setIsPruning] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadPreview = async (targetDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return;
    setIsLoadingPreview(true);
    try {
      const res = await fetch(`/api/attendance/prune-preview?beforeDate=${encodeURIComponent(targetDate)}`);
      const data = await res.json();
      if (res.ok && data?.success) {
        setPreview({
          totalRows: Number(data.totalRows || 0),
          matchingRows: Number(data.matchingRows || 0),
          oldestDate: data.oldestDate || null,
          newestDate: data.newestDate || null,
        });
      }
    } catch {
      // keep silent on preview network error
    } finally {
      setIsLoadingPreview(false);
    }
  };

  useEffect(() => {
    void loadPreview(beforeDate);
  }, [beforeDate]);

  const handlePrune = async () => {
    setFeedback(null);
    const count = preview?.matchingRows ?? 0;
    if (count === 0) {
      setFeedback({
        type: 'error',
        text: t('لا توجد سجلات حضور أقدم من هذا التاريخ لحذفها.', 'No attendance records older than this date to delete.'),
      });
      return;
    }

    const confirmed = window.confirm(
      t(
        `هل أنت متأكد من حذف ${count.toLocaleString('en-US')} سجل حضور أقدم من تاريخ ${beforeDate}؟\n\nملاحظة: هذا الإجراء يحذف سجلات جدول الحضور فقط ولا يؤثر إطلاقاً على الموظفين أو الرواتب أو الإجازات.`,
        `Are you sure you want to permanently delete ${count.toLocaleString('en-US')} attendance records older than ${beforeDate}?\n\nNote: This only cleans the attendance table and does NOT affect employees, payroll, or leaves.`
      )
    );
    if (!confirmed) return;

    setIsPruning(true);
    try {
      const res = await fetch('/api/attendance/prune', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ beforeDate }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || t('فشلت عملية تنظيف سجلات الحضور', 'Failed to prune attendance records'));
      }
      setFeedback({
        type: 'success',
        text: data.message || t(`تم حذف ${data.deletedCount} سجل بنجاح.`, `Deleted ${data.deletedCount} records successfully.`),
      });
      await loadPreview(beforeDate);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || t('تعذر تنفيذ العملية', 'Operation failed'),
      });
    } finally {
      setIsPruning(false);
    }
  };

  return (
    <div
      className={`max-w-2xl mx-auto p-6 sm:p-8 rounded-2xl border mb-6 space-y-5 ${
        isDark
          ? 'bg-amber-500/5 border-amber-500/25 text-white'
          : 'bg-amber-50/60 border-amber-200 text-slate-900 shadow-sm'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-2xl text-amber-500">auto_delete</span>
        </div>
        <div>
          <h3 className={`text-lg font-bold ${isDark ? 'text-amber-300' : 'text-amber-900'}`}>
            {t('تنظيف سجلات الحضور القديمة (تحسين سرعة قاعدة البيانات)', 'Prune Old Attendance Records (Database Optimization)')}
          </h3>
          <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {t(
              'يحذف هذا الزر سجلات الحضور الأقدم من التاريخ المختار فقط للحفاظ على سرعة التطبيق، دون أي تأثير على الموظفين أو الرواتب أو الإجازات أو الدورة النشطة (محمي بحد أدنى 30 يوماً).',
              'Deletes only attendance records older than the selected cutoff date to keep the app fast. Does not affect employees, payroll, leaves, or the active 30-day cycle.'
            )}
          </p>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {t('اختيار سريع:', 'Quick presets:')}
        </span>
        {[
          { months: 6, label: t('أقدم من 6 أشهر', 'Older than 6 months') },
          { months: 12, label: t('أقدم من سنة', 'Older than 1 year') },
          { months: 24, label: t('أقدم من سنتين', 'Older than 2 years') },
        ].map((p) => {
          const target = getDateMonthsAgo(p.months);
          const isSelected = beforeDate === target;
          return (
            <button
              key={p.months}
              type="button"
              onClick={() => setBeforeDate(target)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-amber-600 border-amber-500 text-white shadow-xs'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-500/50'
                  : 'bg-white border-amber-200 text-slate-700 hover:bg-amber-100/50'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Cutoff Date Picker + Live Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {t('حذف سجلات الحضور الأقدم من تاريخ:', 'Delete attendance records before:')}
          </label>
          <input
            type="date"
            value={beforeDate}
            onChange={(e) => setBeforeDate(e.target.value)}
            className={`w-full px-3.5 py-2 rounded-xl border text-sm font-mono focus:outline-none focus:border-amber-500 ${
              isDark
                ? 'bg-[#0a0f1c] border-white/15 text-white'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          />
        </div>

        <div
          className={`p-3 rounded-xl border text-xs space-y-1 ${
            isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{t('إجمالي سجلات الحضور:', 'Total records:')}</span>
            <span className="font-mono font-bold">
              {isLoadingPreview ? '...' : (preview?.totalRows ?? 0).toLocaleString('en-US')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{t('السجلات التي ستُحذف:', 'Records to delete:')}</span>
            <span className="font-mono font-black text-amber-600 dark:text-amber-400">
              {isLoadingPreview ? '...' : (preview?.matchingRows ?? 0).toLocaleString('en-US')}
            </span>
          </div>
          {preview?.oldestDate && (
            <div className="flex items-center justify-between text-[11px]">
              <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>{t('أقدم سجل موجود:', 'Oldest record:')}</span>
              <span className="font-mono">{preview.oldestDate}</span>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handlePrune()}
          disabled={isPruning || isLoadingPreview || (preview?.matchingRows ?? 0) === 0}
          className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg">
            {isPruning ? 'progress_activity' : 'cleaning_services'}
          </span>
          <span>
            {isPruning
              ? t('جاري تنظيف السجلات...', 'Pruning records...')
              : t('تنظيف سجلات الحضور القديمة', 'Prune Old Attendance Records')}
          </span>
        </button>
      </div>
    </div>
  );
};
