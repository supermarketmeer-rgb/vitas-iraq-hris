import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';

interface WorkflowManagerProps {
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

const TRIGGER_EVENTS = [
  { value: 'document_uploaded', labelAr: 'عند رفع وثيقة جديدة', labelEn: 'On Document Uploaded' },
  { value: 'document_archived', labelAr: 'عند أرشفة وثيقة', labelEn: 'On Document Archived' },
  { value: 'document_expiring', labelAr: 'عند اقتراب انتهاء وثيقة', labelEn: 'On Document Expiring Soon' }
];

export const WorkflowManager: React.FC<WorkflowManagerProps> = ({
  language,
  theme = 'light'
}) => {
  const { t, theme: appTheme, currentUser } = useApp();
  const isDark = (theme || appTheme) === 'dark';
  const isAr = language === 'ar';

  const [workflows, setWorkflows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('document_uploaded');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<number | null>(null);

  const loadWorkflows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/archive/workflows');
      if (res.ok) {
        const data = await res.json();
        setWorkflows(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const userName = (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin';
      const res = await fetch('/api/archive/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          trigger_event: triggerEvent,
          webhook_url: webhookUrl.trim(),
          description: description.trim(),
          is_active: 1,
          user_name: userName
        })
      });
      if (res.ok) {
        setName('');
        setWebhookUrl('');
        setDescription('');
        loadWorkflows();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (wf: any) => {
    await fetch(`/api/archive/workflows/${wf.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: wf.is_active ? 0 : 1 })
    });
    loadWorkflows();
  };

  const handleTest = async (wf: any) => {
    setTestingId(wf.id);
    try {
      const userName = (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin';
      await fetch(`/api/archive/workflows/${wf.id}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_name: userName })
      });
      loadWorkflows();
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async (wf: any) => {
    if (!window.confirm(t(`حذف مسار العمل "${wf.name}"؟`, `Delete workflow "${wf.name}"?`))) return;
    await fetch(`/api/archive/workflows/${wf.id}`, { method: 'DELETE' });
    loadWorkflows();
  };

  const cardClass = isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inputClass = isDark
    ? 'w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-teal-500'
    : 'w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-teal-500 focus:bg-white';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={handleCreate} className={`lg:col-span-4 p-5 rounded-3xl border h-fit space-y-4 ${cardClass}`}>
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-teal-500">account_tree</span>
          <h3 className="text-base font-bold">{t('إنشاء مسار عمل / رابط n8n', 'New Workflow / n8n Webhook')}</h3>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">{t('اسم المسار *', 'Workflow Name *')}</label>
          <input type="text" required value={name} onChange={e => setName(e.target.value)} className={inputClass} placeholder={t('مثال: إشعار الإدارة عند رفع عقد جديد', 'e.g. Notify HR on New Contract')} />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('الحدث المشغّل', 'Trigger Event')}</label>
          <select value={triggerEvent} onChange={e => setTriggerEvent(e.target.value)} className={inputClass}>
            {TRIGGER_EVENTS.map(ev => (
              <option key={ev.value} value={ev.value}>{isAr ? ev.labelAr : ev.labelEn}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('رابط Webhook (n8n / Power Automate)', 'Webhook URL (n8n / Power Automate)')}</label>
          <input type="url" value={webhookUrl} onChange={e => setWebhookUrl(e.target.value)} className={inputClass} placeholder="https://n8n.yourdomain.com/webhook/..." />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('الوصف', 'Description')}</label>
          <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} className={inputClass} />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
        >
          {saving ? t('جاري الحفظ...', 'Saving...') : t('إضافة مسار العمل', 'Add Workflow')}
        </button>
      </form>

      <div className={`lg:col-span-8 p-5 rounded-3xl border ${cardClass}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-teal-500">hub</span>
            <span>{t('مسارات الأتمتة الفعّالة (n8n Webhooks)', 'Active Automation Workflows')}</span>
          </h3>
        </div>

        {loading ? (
          <div className="text-center py-12 text-sm opacity-60">{t('جاري التحميل...', 'Loading workflows...')}</div>
        ) : workflows.length === 0 ? (
          <div className={`text-center py-14 rounded-2xl border ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
            <span className="material-symbols-outlined text-5xl mb-2 block opacity-50">account_tree</span>
            <p className="text-sm font-medium">{t('لا توجد مسارات عمل مضافة بعد. أضف أول رابط n8n من النموذج الجانبي.', 'No workflows configured yet. Add your first n8n webhook on the side.')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {workflows.map((wf) => {
              const ev = TRIGGER_EVENTS.find(e => e.value === wf.trigger_event);
              return (
                <div key={wf.id} className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${wf.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                      <span className="font-bold text-sm">{wf.name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-600">
                        {ev ? (isAr ? ev.labelAr : ev.labelEn) : wf.trigger_event}
                      </span>
                    </div>
                    {wf.webhook_url && (
                      <div className="text-[11px] font-mono opacity-65 truncate mt-1">{wf.webhook_url}</div>
                    )}
                    {wf.last_status && (
                      <div className="text-[11px] mt-1 opacity-80">
                        {t('آخر حالة:', 'Last status:')} <span className="font-mono font-bold">{wf.last_status}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {wf.webhook_url && (
                      <button
                        onClick={() => handleTest(wf)}
                        disabled={testingId === wf.id}
                        className="px-3 py-1.5 rounded-lg bg-blue-600/15 text-blue-600 hover:bg-blue-600 hover:text-white text-xs font-bold transition cursor-pointer"
                      >
                        {testingId === wf.id ? '...' : t('اختبار', 'Test')}
                      </button>
                    )}
                    <button
                      onClick={() => handleToggle(wf)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        wf.is_active
                          ? 'bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25'
                          : 'bg-slate-500/15 text-slate-500 hover:bg-slate-500/25'
                      }`}
                    >
                      {wf.is_active ? t('مفعّل', 'Active') : t('متوقف', 'Paused')}
                    </button>
                    <button
                      onClick={() => handleDelete(wf)}
                      className={`p-1.5 rounded-lg cursor-pointer ${isDark ? 'text-rose-400 hover:bg-rose-500/20' : 'text-rose-600 hover:bg-rose-100'}`}
                    >
                      <span className="material-symbols-outlined text-base">delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
