import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';

interface CategoriesSettingsProps {
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

export const CategoriesSettings: React.FC<CategoriesSettingsProps> = ({
  language,
  theme = 'light'
}) => {
  const { t, theme: appTheme, currentUser } = useApp();
  const isDark = (theme || appTheme) === 'dark';
  const isAr = language === 'ar';

  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [code, setCode] = useState('');
  const [color, setColor] = useState('#0d9488');
  const [retentionDays, setRetentionDays] = useState(1825);
  const [requiresExpiry, setRequiresExpiry] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/archive/categories');
      if (res.ok) {
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() && !nameEn.trim()) return;
    setSaving(true);
    try {
      const userName = (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin';
      const res = await fetch('/api/archive/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name_ar: nameAr.trim() || nameEn.trim(),
          name_en: nameEn.trim() || nameAr.trim(),
          code: code.trim() || undefined,
          color,
          retention_days: retentionDays,
          requires_expiry: requiresExpiry ? 1 : 0,
          user_name: userName
        })
      });
      if (res.ok) {
        setNameAr('');
        setNameEn('');
        setCode('');
        setRetentionDays(1825);
        setRequiresExpiry(false);
        loadCategories();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: any) => {
    if (!window.confirm(t(`حذف التصنيف "${cat.name_ar}"؟ (لن تُحذف الوثائق المرتبطة به)`, `Delete category "${cat.name_en}"? (Linked documents will remain safe)`))) return;
    const userName = (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin';
    await fetch(`/api/archive/categories/${cat.id}?user_name=${encodeURIComponent(userName)}`, { method: 'DELETE' });
    loadCategories();
  };

  const cardClass = isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inputClass = isDark
    ? 'w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-teal-500'
    : 'w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-teal-500 focus:bg-white';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Add Category Form */}
      <form onSubmit={handleAdd} className={`lg:col-span-4 p-5 rounded-3xl border h-fit space-y-4 ${cardClass}`}>
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-teal-500">add_circle</span>
          <h3 className="text-base font-bold">{t('إضافة تصنيف أرشفة جديد', 'Add Archive Category')}</h3>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">{t('الاسم بالعربية *', 'Arabic Name *')}</label>
          <input type="text" required value={nameAr} onChange={e => setNameAr(e.target.value)} className={inputClass} placeholder="مثال: كتب الشكر والتقدير" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('الاسم بالإنجليزية *', 'English Name *')}</label>
          <input type="text" required value={nameEn} onChange={e => setNameEn(e.target.value)} className={inputClass} placeholder="e.g. Appreciation Letters" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">{t('الرمز', 'Code')}</label>
            <input type="text" value={code} onChange={e => setCode(e.target.value)} className={inputClass} placeholder="APPR" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">{t('اللون', 'Color')}</label>
            <input type="color" value={color} onChange={e => setColor(e.target.value)} className="w-full h-9 rounded-xl cursor-pointer border-0 bg-transparent" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('فترة الحفظ (بالأيام)', 'Retention Period (Days)')}</label>
          <input type="number" min={30} value={retentionDays} onChange={e => setRetentionDays(Number(e.target.value))} className={inputClass} />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={requiresExpiry} onChange={e => setRequiresExpiry(e.target.checked)} className="rounded" />
          <span>{t('يتطلب متابعة تاريخ انتهاء', 'Requires Expiry Date Tracking')}</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
        >
          {saving ? t('جاري الحفظ...', 'Saving...') : t('حفظ التصنيف', 'Save Category')}
        </button>
      </form>

      {/* Categories List */}
      <div className={`lg:col-span-8 p-5 rounded-3xl border ${cardClass}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-teal-500">category</span>
            <span>{t('تصنيفات الأرشفة المعتمدة', 'Configured Archive Categories')}</span>
            <span className="text-xs font-mono opacity-60">({categories.length})</span>
          </h3>
        </div>

        {loading ? (
          <div className="text-center py-12 text-sm opacity-60">{t('جاري التحميل...', 'Loading categories...')}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                  isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color || '#0d9488' }}
                  >
                    <span className="material-symbols-outlined text-lg">{cat.icon || 'folder'}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{isAr ? cat.name_ar : cat.name_en}</div>
                    <div className="text-[11px] opacity-65 flex items-center gap-2">
                      <span className="font-mono">{cat.code}</span>
                      <span>·</span>
                      <span>{cat.doc_count || 0} {t('وثيقة', 'docs')}</span>
                      <span>·</span>
                      <span>{Math.round((cat.retention_days || 1825) / 365)} {t('سنوات', 'yrs')}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(cat)}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${isDark ? 'hover:bg-rose-500/20 text-rose-400' : 'hover:bg-rose-100 text-rose-600'}`}
                  title={t('حذف', 'Delete')}
                >
                  <span className="material-symbols-outlined text-base">delete</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
