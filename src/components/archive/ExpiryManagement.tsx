import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';

interface ExpiryManagementProps {
  onViewDocument: (doc: any) => void;
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

export const ExpiryManagement: React.FC<ExpiryManagementProps> = ({
  onViewDocument,
  language,
  theme = 'light'
}) => {
  const { t, theme: appTheme } = useApp();
  const isDark = (theme || appTheme) === 'dark';
  const isAr = language === 'ar';

  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'expired' | 'expiring_30' | 'expiring_90'>('all');

  const loadExpiries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/archive/documents?expiry_filter=has_expiry');
      if (res.ok) {
        const data = await res.json();
        const sorted = (Array.isArray(data) ? data : []).sort((a, b) => (a.days_until_expiry ?? 9999) - (b.days_until_expiry ?? 9999));
        setDocs(sorted);
      }
    } catch (e) {
      console.error('Expiry load error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExpiries();
  }, [loadExpiries]);

  const expiredList = docs.filter(d => d.days_until_expiry < 0);
  const soon30List = docs.filter(d => d.days_until_expiry >= 0 && d.days_until_expiry <= 30);
  const soon90List = docs.filter(d => d.days_until_expiry > 30 && d.days_until_expiry <= 90);

  const visibleDocs = filter === 'expired'
    ? expiredList
    : filter === 'expiring_30'
      ? soon30List
      : filter === 'expiring_90'
        ? soon90List
        : docs;

  const cardClass = isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { key: 'all', label: t('إجمالي الوثائق ذات الصلاحية', 'Total Tracked Documents'), count: docs.length, color: 'text-teal-500', bg: 'bg-teal-500/10 border-teal-500/30', icon: 'event_available' },
          { key: 'expired', label: t('منتهية الصلاحية', 'Expired Documents'), count: expiredList.length, color: 'text-rose-500', bg: 'bg-rose-500/10 border-rose-500/30', icon: 'error' },
          { key: 'expiring_30', label: t('تنتهي خلال 30 يوماً', 'Expiring in ≤ 30 Days'), count: soon30List.length, color: 'text-amber-500', bg: 'bg-amber-500/10 border-amber-500/30', icon: 'warning' },
          { key: 'expiring_90', label: t('تنتهي خلال 31–90 يوماً', 'Expiring in 31–90 Days'), count: soon90List.length, color: 'text-blue-500', bg: 'bg-blue-500/10 border-blue-500/30', icon: 'schedule' }
        ].map((kpi) => (
          <button
            key={kpi.key}
            onClick={() => setFilter(kpi.key as any)}
            className={`p-4 rounded-2xl border text-start transition cursor-pointer ${
              filter === kpi.key
                ? `${kpi.bg} ring-2 ring-teal-500/40`
                : cardClass
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`material-symbols-outlined text-2xl ${kpi.color}`}>{kpi.icon}</span>
              <span className={`text-2xl font-extrabold font-mono ${kpi.color}`}>{kpi.count}</span>
            </div>
            <div className="text-xs font-bold opacity-80">{kpi.label}</div>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className={`p-5 rounded-3xl border ${cardClass}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-teal-500">notifications_active</span>
            <span>{t('جدول متابعة تواريخ الانتهاء والتجديد', 'Expiration & Renewal Tracker')}</span>
          </h3>
          <button onClick={loadExpiries} className="text-xs font-semibold text-teal-600 hover:underline flex items-center gap-1 cursor-pointer">
            <span className="material-symbols-outlined text-sm">refresh</span>
            {t('تحديث', 'Refresh')}
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12 text-sm opacity-60">{t('جاري التحميل...', 'Loading expiry records...')}</div>
        ) : visibleDocs.length === 0 ? (
          <div className={`text-center py-14 rounded-2xl border ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
            <span className="material-symbols-outlined text-5xl mb-2 block text-emerald-500 opacity-75">verified</span>
            <p className="text-sm font-medium">{t('لا توجد وثائق ضمن هذه الفئة حالياً', 'No documents in this expiry bucket right now')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className={`border-b ${isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                  <th className="py-3 px-3 text-start font-bold">{t('الوثيقة', 'Document')}</th>
                  <th className="py-3 px-3 text-start font-bold">{t('الموظف', 'Employee')}</th>
                  <th className="py-3 px-3 text-start font-bold">{t('تاريخ الانتهاء', 'Expiry Date')}</th>
                  <th className="py-3 px-3 text-start font-bold">{t('الحالة / المتبقي', 'Status / Remaining')}</th>
                  <th className="py-3 px-3 text-end font-bold">{t('عرض', 'Action')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/5' : 'divide-slate-100'}`}>
                {visibleDocs.map((doc) => {
                  const days = doc.days_until_expiry;
                  const badgeClass = days < 0
                    ? 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                    : days <= 30
                      ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                      : 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30';
                  const badgeLabel = days < 0
                    ? t(`منتهية منذ ${Math.abs(days)} يوم`, `Expired ${Math.abs(days)}d ago`)
                    : days === 0
                      ? t('تنتهي اليوم', 'Expires Today')
                      : t(`متبقي ${days} يوم`, `${days} days left`);
                  return (
                    <tr key={doc.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                      <td className="py-3 px-3 font-bold">{doc.title}</td>
                      <td className="py-3 px-3">{doc.employee_name || t('عام', 'General')}</td>
                      <td className="py-3 px-3 font-mono font-semibold">{doc.expiry_date}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}>
                          {badgeLabel}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-end">
                        <button
                          onClick={() => onViewDocument(doc)}
                          className="px-3 py-1 rounded-lg bg-teal-600/15 text-teal-600 hover:bg-teal-600 hover:text-white font-bold transition cursor-pointer"
                        >
                          {t('معاينة', 'View')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
