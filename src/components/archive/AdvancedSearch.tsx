import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';

interface AdvancedSearchProps {
  onViewDocument: (doc: any) => void;
  onArchiveDocument: (docId: string) => void;
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

export const AdvancedSearch: React.FC<AdvancedSearchProps> = ({
  onViewDocument,
  onArchiveDocument,
  language,
  theme = 'light'
}) => {
  const { t, theme: appTheme } = useApp();
  const isDark = (theme || appTheme) === 'dark';
  const isAr = language === 'ar';

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [status, setStatus] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/archive/categories')
      .then(r => r.ok ? r.json() : [])
      .then(data => setCategories(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (categoryId !== 'all') params.set('category_id', categoryId);
      if (status !== 'all') params.set('status', status);
      if (expiryFilter !== 'all') params.set('expiry_filter', expiryFilter);
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);

      const res = await fetch(`/api/archive/documents?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Search error:', e);
    } finally {
      setLoading(false);
    }
  }, [query, categoryId, status, expiryFilter, dateFrom, dateTo]);

  useEffect(() => {
    const timer = setTimeout(runSearch, 250);
    return () => clearTimeout(timer);
  }, [runSearch]);

  const cardClass = isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inputClass = isDark
    ? 'w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-teal-500'
    : 'w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-teal-500 focus:bg-white';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      {/* Filter Card */}
      <div className={`p-5 rounded-3xl border ${cardClass}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-teal-500 text-2xl">manage_search</span>
            <div>
              <h2 className="text-base font-bold">{t('محرك البحث المتقدم والفهرسة (OCR)', 'Advanced Search & Full-Text Engine')}</h2>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {t('ابحث في عناوين الوثائق، أسماء الموظفين، الوسوم، والنصوص المستخرجة بالمسح الضوئي', 'Search document titles, employees, badges, tags, and OCR text')}
              </p>
            </div>
          </div>
          <button
            onClick={() => { setQuery(''); setCategoryId('all'); setStatus('all'); setExpiryFilter('all'); setDateFrom(''); setDateTo(''); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            {t('مسح الفلاتر', 'Clear Filters')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('ابحث بالعنوان، اسم الموظف، الرقم الوظيفي، الوسوم، أو نص OCR...', 'Search title, employee, badge, tags, or OCR text...')}
              className={inputClass}
            />
          </div>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
            <option value="all">{t('كل التصنيفات', 'All Categories')}</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{isAr ? c.name_ar : c.name_en}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
            <option value="all">{t('كل الحالات', 'All Statuses')}</option>
            <option value="active">{t('نشط', 'Active')}</option>
            <option value="archived">{t('مؤرشف', 'Archived')}</option>
          </select>
          <select value={expiryFilter} onChange={(e) => setExpiryFilter(e.target.value)} className={inputClass}>
            <option value="all">{t('كل الصلاحيات', 'Any Expiry')}</option>
            <option value="expired">{t('منتهية الصلاحية', 'Expired')}</option>
            <option value="expiring_30">{t('تنتهي خلال 30 يوماً', 'Expiring ≤ 30 Days')}</option>
            <option value="expiring_90">{t('تنتهي خلال 90 يوماً', 'Expiring ≤ 90 Days')}</option>
            <option value="valid">{t('سارية الصلاحية', 'Valid')}</option>
          </select>
          <div className="flex items-center gap-1.5">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} title={t('من تاريخ', 'From date')} />
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className={`p-5 rounded-3xl border ${cardClass}`}>
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-bold">
            {t('نتائج البحث:', 'Search Results:')} <span className="text-teal-500 font-mono">{results.length}</span>
          </span>
          <button
            onClick={runSearch}
            className="flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">refresh</span>
            {t('تحديث', 'Refresh')}
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12 text-sm opacity-60">{t('جاري البحث...', 'Searching archive...')}</div>
        ) : results.length === 0 ? (
          <div className={`text-center py-14 rounded-2xl border ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
            <span className="material-symbols-outlined text-5xl mb-2 block opacity-50">search_off</span>
            <p className="text-sm font-medium">{t('لا توجد وثائق مطابقة لمعايير البحث الحالية', 'No documents match your current search filters')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className={`border-b ${isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                  <th className="py-3 px-3 text-start font-bold">{t('الوثيقة', 'Document')}</th>
                  <th className="py-3 px-3 text-start font-bold">{t('الموظف', 'Employee')}</th>
                  <th className="py-3 px-3 text-start font-bold">{t('التصنيف', 'Category')}</th>
                  <th className="py-3 px-3 text-start font-bold">{t('الانتهاء', 'Expiry')}</th>
                  <th className="py-3 px-3 text-start font-bold">{t('الحالة', 'Status')}</th>
                  <th className="py-3 px-3 text-end font-bold">{t('إجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/5' : 'divide-slate-100'}`}>
                {results.map((doc) => (
                  <tr key={doc.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                    <td className="py-3 px-3">
                      <div className="font-bold">{doc.title}</div>
                      <div className="opacity-60 text-[11px]">{doc.file_name}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold">{doc.employee_name || t('عام للشركة', 'Company General')}</div>
                      {doc.badge_no && <div className="opacity-60 font-mono text-[10px]">{doc.badge_no}</div>}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: doc.category_color || '#0d9488' }}
                      >
                        {isAr ? (doc.category_name_ar || 'عام') : (doc.category_name_en || 'General')}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      {doc.expiry_date || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        doc.status === 'archived' ? 'bg-slate-500/20 text-slate-500' : 'bg-emerald-500/15 text-emerald-600'
                      }`}>
                        {doc.status === 'archived' ? t('مؤرشف', 'Archived') : t('نشط', 'Active')}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onViewDocument(doc)}
                          className="px-2.5 py-1 rounded-lg bg-teal-600/15 text-teal-600 hover:bg-teal-600 hover:text-white font-bold transition cursor-pointer"
                        >
                          {t('عرض', 'View')}
                        </button>
                        <a
                          href={`/api/archive/documents/${doc.id}/file?download=1`}
                          className={`p-1.5 rounded-lg ${isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'}`}
                          title={t('تحميل', 'Download')}
                        >
                          <span className="material-symbols-outlined text-sm">download</span>
                        </a>
                        {doc.status !== 'archived' && (
                          <button
                            onClick={async () => { await onArchiveDocument(String(doc.id)); runSearch(); }}
                            className={`p-1.5 rounded-lg cursor-pointer ${isDark ? 'bg-slate-800 text-amber-400' : 'bg-amber-50 text-amber-700'}`}
                            title={t('أرشفة', 'Archive')}
                          >
                            <span className="material-symbols-outlined text-sm">archive</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
