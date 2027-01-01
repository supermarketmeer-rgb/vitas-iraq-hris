import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import {
  isWebPushSupported,
  isAppBadgeSupported,
  getOrCreateDeviceId,
  subscribeToWebPush,
  unsubscribePushDevice,
  syncAppBadge,
} from '../utils/webPushClient';

interface RegisteredDevice {
  id: number;
  device_id: string;
  device_name: string;
  platform: string;
  browser: string;
  last_seen_at: string;
  last_synced_unread_count?: number;
  last_synced_at?: string;
}

const PUSH_EVENT_TYPES = [
  { key: 'leaves', ar: 'طلبات واعتماد الإجازات والغياب', en: 'Leave & Absence Approvals' },
  { key: 'payroll', ar: 'إشعارات الرواتب والمكافآت', en: 'Payroll & Compensation Alerts' },
  { key: 'contracts', ar: 'تنبيهات العقود والتجديد', en: 'Contract & Renewal Alerts' },
  { key: 'tickets', ar: 'تذاكر الدعم والشكاوى', en: 'Support Tickets & Grievances' },
  { key: 'appraisals', ar: 'تقييمات الأداء والمقابلات', en: 'Performance Appraisals' },
  { key: 'announcements', ar: 'التعاميم والأوامر الإدارية', en: 'Announcements & Decisions' },
];

export const WebPushSettingsPanel: React.FC = () => {
  const { currentUser, language, theme } = useApp();
  const isDark = theme === 'dark';
  const isEn = language === 'en';
  const t = (ar: string, en: string) => (isEn ? en : ar);

  const userId = String(currentUser?.id || currentUser?.username || '');
  const currentDeviceId = getOrCreateDeviceId();
  const pushSupported = isWebPushSupported();
  const badgeSupported = isAppBadgeSupported();

  const [prefs, setPrefs] = useState({
    webPushEnabled: true,
    allowMobile: true,
    allowDesktop: true,
    allowedTypes: PUSH_EVENT_TYPES.map((x) => x.key),
  });
  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!userId) return;
    try {
      const [prefRes, devRes] = await Promise.all([
        fetch(`/api/push/preferences?userId=${encodeURIComponent(userId)}`),
        fetch(`/api/push/devices?userId=${encodeURIComponent(userId)}`),
      ]);
      if (prefRes.ok) {
        const p = await prefRes.json();
        setPrefs({
          webPushEnabled: Boolean(p.webPushEnabled),
          allowMobile: Boolean(p.allowMobile),
          allowDesktop: Boolean(p.allowDesktop),
          allowedTypes: Array.isArray(p.allowedTypes) ? p.allowedTypes : PUSH_EVENT_TYPES.map((x) => x.key),
        });
      }
      if (devRes.ok) {
        const d = await devRes.json();
        if (Array.isArray(d)) setDevices(d);
      }
    } catch {}
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const savePreferences = async (nextPrefs: typeof prefs) => {
    setPrefs(nextPrefs);
    if (!userId) return;
    try {
      await fetch('/api/push/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, ...nextPrefs }),
      });
      setStatusMsg(t('تم حفظ تفضيلات Web Push بنجاح.', 'Web Push preferences saved.'));
      setErrorMsg('');
    } catch {
      setErrorMsg(t('تعذر حفظ التفضيلات.', 'Failed to save preferences.'));
    }
  };

  const handleSubscribeDevice = async () => {
    if (!userId) return;
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    const res = await subscribeToWebPush({
      userId,
      role: currentUser?.role || 'Employee',
      branch: (currentUser as any)?.branch || '',
    });
    setBusy(false);
    if (res.success) {
      setStatusMsg(t('تم تفعيل إشعارات Web Push وتسجيل هذا الجهاز بنجاح.', 'Web Push enabled and this device registered.'));
      await loadData();
    } else {
      setErrorMsg(res.error || t('فشل تفعيل Web Push.', 'Failed to enable Web Push.'));
    }
  };

  const handleUnsubscribeDevice = async (deviceId: string) => {
    if (!userId) return;
    setBusy(true);
    const ok = await unsubscribePushDevice(userId, deviceId);
    setBusy(false);
    if (ok) {
      setStatusMsg(t('تم إلغاء تسجيل الجهاز.', 'Device unsubscribed.'));
      await loadData();
    }
  };

  const handleSendTestPush = async () => {
    if (!userId) return;
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        await syncAppBadge(1);
        setStatusMsg(
          t(
            `تم إرسال إشعار Web Push تجريبي (تم الإرسال إلى ${data.sent ?? 0} جهاز).`,
            `Test Web Push dispatched (${data.sent ?? 0} device(s)).`
          )
        );
        await loadData();
      } else {
        setErrorMsg(data?.error || t('فشل إرسال الإشعار التجريبي.', 'Failed to send test push.'));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || t('خطأ في الاتصال.', 'Connection error.'));
    } finally {
      setBusy(false);
    }
  };

  const toggleType = (key: string) => {
    const exists = prefs.allowedTypes.includes(key);
    const nextTypes = exists
      ? prefs.allowedTypes.filter((k) => k !== key)
      : [...prefs.allowedTypes, key];
    savePreferences({ ...prefs, allowedTypes: nextTypes });
  };

  const isThisDeviceRegistered = devices.some((d) => d.device_id === currentDeviceId);

  return (
    <div
      className={`p-6 rounded-3xl border shadow-xl space-y-5 text-xs ${
        isDark ? 'bg-[#111827] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-white/10">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-teal-600">phonelink_ring</span>
            <span>{t('إشعارات Web Push وعداد أيقونة التطبيق', 'Web Push & App Icon Badge Counter')}</span>
          </h3>
          <p className="text-slate-500 text-xs mt-0.5">
            {t(
              'استقبال الإشعارات الفورية ومزامنة عداد غير المقروء على الهاتف والكمبيوتر حتى عند إغلاق التطبيق',
              'Receive real-time push alerts & sync unread badge counter across mobile and desktop even when closed'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSubscribeDevice}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-sm">notifications_active</span>
            <span>
              {isThisDeviceRegistered
                ? t('تحديث تسجيل هذا الجهاز', 'Refresh This Device')
                : t('تفعيل الإشعارات على هذا الجهاز', 'Enable on This Device')}
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleSendTestPush}
            className="px-3.5 py-2 rounded-xl border border-teal-500/40 text-teal-600 dark:text-teal-300 hover:bg-teal-500/10 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-sm">send</span>
            <span>{t('اختبار Web Push', 'Test Web Push')}</span>
          </button>
        </div>
      </div>

      {/* Capability Badges */}
      <div className="flex flex-wrap gap-2 text-[11px]">
        <span className={`px-2.5 py-1 rounded-full font-bold ${pushSupported ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-rose-500/15 text-rose-500'}`}>
          Web Push API: {pushSupported ? t('مدعوم', 'Supported') : t('غير مدعوم', 'Unsupported')}
        </span>
        <span className={`px-2.5 py-1 rounded-full font-bold ${badgeSupported ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'}`}>
          App Badging API: {badgeSupported ? t('مدعوم', 'Supported') : t('غير مدعوم (يعمل Push فقط)', 'Not supported (Push still works)')}
        </span>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 font-bold">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 font-bold">
          {errorMsg}
        </div>
      )}

      {/* Channel Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { key: 'webPushEnabled' as const, label: t('تفعيل Web Push', 'Enable Web Push'), icon: 'notifications' },
          { key: 'allowMobile' as const, label: t('السماح بإشعارات الهاتف', 'Allow Mobile Push'), icon: 'smartphone' },
          { key: 'allowDesktop' as const, label: t('السماح بإشعارات الكمبيوتر', 'Allow Desktop Push'), icon: 'computer' },
        ].map((item) => {
          const active = prefs[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => savePreferences({ ...prefs, [item.key]: !active })}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-right transition-all ${
                active
                  ? isDark
                    ? 'bg-teal-950/25 border-teal-500/40'
                    : 'bg-teal-50 border-teal-400'
                  : isDark
                  ? 'bg-[#0a0c10] border-white/10 opacity-60'
                  : 'bg-slate-50 border-slate-200 opacity-60'
              }`}
            >
              <span className="flex items-center gap-2 font-bold">
                <span className="material-symbols-outlined text-base text-teal-500">{item.icon}</span>
                <span>{item.label}</span>
              </span>
              <span className={`w-5 h-5 rounded-md flex items-center justify-center text-white font-bold ${active ? 'bg-teal-600' : 'bg-slate-400'}`}>
                {active ? '✓' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Allowed Types */}
      <div className="space-y-2">
        <h4 className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
          {t('أنواع الإشعارات المستلمة عبر Web Push', 'Subscribed Notification Types')}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {PUSH_EVENT_TYPES.map((ev) => {
            const checked = prefs.allowedTypes.includes(ev.key);
            return (
              <label
                key={ev.key}
                className={`p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                  isDark ? 'bg-[#0a0c10] border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleType(ev.key)}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                <span className="font-semibold">{t(ev.ar, ev.en)}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Registered Devices List */}
      <div className="space-y-2">
        <h4 className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
          {t(`الأجهزة المسجلة لحسابك (${devices.length})`, `Registered Devices (${devices.length})`)}
        </h4>
        {devices.length === 0 ? (
          <p className="text-slate-400 py-2">
            {t('لا توجد أجهزة مسجلة حتى الآن. اضغط على "تفعيل الإشعارات على هذا الجهاز".', 'No registered devices yet.')}
          </p>
        ) : (
          <div className="space-y-2">
            {devices.map((dev) => {
              const isCurrent = dev.device_id === currentDeviceId;
              return (
                <div
                  key={dev.device_id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                    isDark ? 'bg-[#0a0c10] border-white/10' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="material-symbols-outlined text-lg text-teal-500">
                      {dev.platform === 'android' || dev.platform === 'ios' ? 'smartphone' : 'laptop_windows'}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold flex items-center gap-2">
                        <span className="truncate">{dev.device_name}</span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-teal-500/20 text-teal-500 font-bold">
                            {t('هذا الجهاز', 'Current')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-400 font-mono">
                        {dev.platform.toUpperCase()} • {t('العداد المتزامن:', 'Synced Badge:')} {dev.last_synced_unread_count ?? 0}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleUnsubscribeDevice(dev.device_id)}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-bold text-[11px] shrink-0"
                  >
                    {t('إلغاء التسجيل', 'Unsubscribe')}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
