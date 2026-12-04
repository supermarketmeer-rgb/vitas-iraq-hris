import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';

interface AuditLogsViewProps {
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

const ACTION_BADGES: Record<string, string> = {
  UPLOAD: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  VIEW: 'bg-blue-500/15 text-blue-600 border-blue-500/30',
  DOWNLOAD: 'bg-indigo-500/15 text-indigo-600 border-indigo-500/30',
  UPDATE: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  ARCHIVE: 'bg-slate-500/15 text-slate-600 border-slate-500/30',
  RESTORE: 'bg-teal-500/15 text-teal-600 border-teal-500/30',
  DELETE: 'bg-rose-500/15 text-rose-600 border-rose-500/30'
};

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({
  language,
  theme = 'light'
}) => {
  const { t, theme: appTheme } = useApp();
  const isDark = (theme || appTheme) === 'dark';
  const isAr = language === 'ar';

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (actionFilter !== 'all') params.set('action', actionFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await fetch(`/api/archive/audit-logs?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  }, [actionFilter, search]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 200);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  const cardClass = isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inputClass = isDark
    ? 'px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-teal-500'
    : 'px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-teal-500 focus:bg-white';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className={`p-6 rounded-3xl border space-y-5 ${cardClass}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
            isDark ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-teal-50 text-teal-700 border border-teal-200'
          }`}>
            <span className="material-symbols-outlined text-2xl">security</span>
          </div>
          <div>
            <h2 className="text-base font-bold">{t('سجل التدقيق وتتبع العمليات (Audit Logs)', 'Audit Logs & RBAC Tracking')}</h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {t('تتبع زمني تلقائي لجميع عمليات الرفع والمعاينة والتحميل والأرشفة والحذف', 'Automatic chronological tracking of every upload, preview, download, archive, and deletion')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('بحث بالمستخدم أو الوثيقة...', 'Search user or document...')}
            className={inputClass}
          />
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className={inputClass}>
            <option value="all">{t('كل العمليات', 'All Actions')}</option>
            <option value="UPLOAD">UPLOAD</option>
            <option value="VIEW">VIEW</option>
            <option value="DOWNLOAD">DOWNLOAD</option>
            <option value="ARCHIVE">ARCHIVE</option>
            <option value="RESTORE">RESTORE</option>
            <option value="DELETE">DELETE</option>
          </select>
          <button
            onClick={loadLogs}
            className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">refresh</span>
            <span>{t('تحديث', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm opacity-60">{t('جاري تحميل سجل التدقيق...', 'Loading audit logs...')}</div>
      ) : logs.length === 0 ? (
        <div className={`text-center py-14 rounded-2xl border ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
          <span className="material-symbols-outlined text-5xl mb-2 block opacity-50">history</span>
          <p className="text-sm font-medium">{t('لا توجد عمليات مسجلة بعد — سيتم تسجيل كل عملية رفع أو معاينة أو تحميل تلقائياً هنا.', 'No audit entries yet — every upload, preview, download, or edit is logged here automatically.')}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className={`border-b ${isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                <th className="py-3 px-3 text-start font-bold">{t('التوقيت', 'Timestamp')}</th>
                <th className="py-3 px-3 text-start font-bold">{t('المستخدم', 'User')}</th>
                <th className="py-3 px-3 text-start font-bold">{t('العملية', 'Action')}</th>
                <th className="py-3 px-3 text-start font-bold">{t('الوثيقة / الهدف', 'Document / Target')}</th>
                <th className="py-3 px-3 text-start font-bold">{t('التفاصيل', 'Details')}</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-white/5' : 'divide-slate-100'}`}>
              {logs.map((log) => (
                <tr key={log.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                  <td className="py-3 px-3 font-mono whitespace-nowrap opacity-75">
                    {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                  </td>
                  <td className="py-3 px-3 font-bold">{log.user_name || 'System'}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                      ACTION_BADGES[log.action] || 'bg-slate-500/15 text-slate-500 border-slate-500/30'
                    }`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-semibold">
                    {log.document_title || '—'}
                    {log.employee_name && <span className="opacity-60 text-[11px] block">{log.employee_name}</span>}
                  </td>
                  <td className="py-3 px-3 opacity-80">{log.details || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
