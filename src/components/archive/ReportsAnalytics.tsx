import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';

interface ReportsAnalyticsProps {
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

export const ReportsAnalytics: React.FC<ReportsAnalyticsProps> = ({
  language,
  theme = 'light'
}) => {
  const { t, theme: appTheme } = useApp();
  const isDark = (theme || appTheme) === 'dark';
  const isAr = language === 'ar';

  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/archive/summary');
      if (res.ok) {
        setSummary(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const totals = summary?.totals || {};
  const byCategory: any[] = summary?.byCategory || [];
  const monthlyTrend: any[] = summary?.monthlyTrend || [];
  const maxCatCount = Math.max(1, ...byCategory.map(c => Number(c.count) || 0));
  const totalMB = ((Number(totals.total_bytes) || 0) / (1024 * 1024)).toFixed(2);

  const cardClass = isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t('إجمالي الوثائق المؤرشفة', 'Total Archived Docs'), value: totals.total_documents || 0, icon: 'folder_copy', color: 'text-teal-500' },
          { label: t('الموظفون المشمولون', 'Covered Employees'), value: totals.covered_employees || 0, icon: 'groups', color: 'text-blue-500' },
          { label: t('حجم التخزين (MB)', 'Storage Used (MB)'), value: `${totalMB} MB`, icon: 'cloud_done', color: 'text-indigo-500' },
          { label: t('تنبيهات الانتهاء (≤ 30 يوم + منتهية)', 'Expiry Alerts (≤30d + Expired)'), value: (Number(totals.expired_count) || 0) + (Number(totals.expiring_30_count) || 0), icon: 'notification_important', color: 'text-amber-500' }
        ].map((k, idx) => (
          <div key={idx} className={`p-5 rounded-2xl border ${cardClass}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`material-symbols-outlined text-2xl ${k.color}`}>{k.icon}</span>
              <span className={`text-2xl font-extrabold font-mono ${k.color}`}>{loading ? '—' : k.value}</span>
            </div>
            <div className="text-xs font-bold opacity-75">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Breakdown by Category & Monthly Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-7 p-6 rounded-3xl border ${cardClass}`}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-teal-500">bar_chart</span>
              <span>{t('توزيع الوثائق حسب التصنيف', 'Documents Distribution by Category')}</span>
            </h3>
            <button onClick={loadSummary} className="text-xs font-semibold text-teal-600 hover:underline cursor-pointer">
              {t('تحديث', 'Refresh')}
            </button>
          </div>
          <div className="space-y-3.5">
            {byCategory.map((c) => {
              const count = Number(c.count) || 0;
              const pct = Math.round((count / maxCatCount) * 100);
              return (
                <div key={c.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold">{isAr ? c.name_ar : c.name_en}</span>
                    <span className="font-mono font-bold opacity-80">{count}</span>
                  </div>
                  <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${count > 0 ? Math.max(pct, 4) : 0}%`, backgroundColor: c.color || '#0d9488' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`lg:col-span-5 p-6 rounded-3xl border ${cardClass}`}>
          <h3 className="text-base font-bold flex items-center gap-2 mb-5">
            <span className="material-symbols-outlined text-teal-500">timeline</span>
            <span>{t('حركة الأرشفة الشهرية (آخر 6 أشهر)', 'Monthly Archive Activity (Last 6 Months)')}</span>
          </h3>
          {monthlyTrend.length === 0 ? (
            <div className="text-center py-12 text-xs opacity-60">
              {t('ستظهر الإحصائيات الشهرية فور البدء برفع الوثائق', 'Monthly trends will appear as documents are uploaded')}
            </div>
          ) : (
            <div className="space-y-3">
              {monthlyTrend.map((m) => (
                <div key={m.month} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                  isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}>
                  <span className="font-mono font-bold">{m.month}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 font-mono font-bold">
                    {m.count} {t('وثيقة', 'docs')}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className={`mt-6 pt-4 border-t grid grid-cols-2 gap-3 text-xs ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
            <div>
              <span className="opacity-60 block">{t('سجلات التدقيق المسجلة', 'Audit Events Logged')}</span>
              <span className="font-mono font-extrabold text-base">{totals.audit_count || 0}</span>
            </div>
            <div>
              <span className="opacity-60 block">{t('مسارات العمل الفعالة', 'Active Workflows')}</span>
              <span className="font-mono font-extrabold text-base">{totals.active_workflows || 0}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
