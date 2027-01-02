import React, { useState, useEffect, useCallback } from 'react';
import { BellRing, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  isWebPushSupported,
  isAppBadgeSupported,
  getOrCreateDeviceId,
  subscribeToWebPush,
  unsubscribePushDevice,
  syncAppBadge,
  playNotificationChime,
} from '../utils/webPushClient';

interface MobilePushActivationCardProps {
  userId: string;
  role: string;
  branch?: string;
  unreadCount?: number;
  language: 'ar' | 'en';
  isDark: boolean;
}

export const MobilePushActivationCard: React.FC<MobilePushActivationCardProps> = ({
  userId,
  role,
  branch,
  unreadCount = 0,
  language,
  isDark,
}) => {
  const isAr = language === 'ar';
  const pushSupported = isWebPushSupported();
  const badgeSupported = isAppBadgeSupported();
  const deviceId = getOrCreateDeviceId();

  const [permission, setPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [isEnabled, setIsEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const checkDevice = useCallback(async () => {
    if (!userId) return;
    try {
      const [devRes, prefRes] = await Promise.all([
        fetch(`/api/push/devices?userId=${encodeURIComponent(userId)}`),
        fetch(`/api/push/preferences?userId=${encodeURIComponent(userId)}`),
      ]);
      let deviceActive = false;
      let prefActive = true;
      if (devRes.ok) {
        const list = await devRes.json();
        if (Array.isArray(list)) {
          deviceActive = list.some((d: any) => d.device_id === deviceId);
        }
      }
      if (prefRes.ok) {
        const pref = await prefRes.json();
        prefActive = Boolean(pref?.webPushEnabled ?? true);
      }
      const permGranted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
      setIsEnabled(deviceActive && prefActive && permGranted);
    } catch {}
  }, [userId, deviceId]);

  useEffect(() => {
    checkDevice();
  }, [checkDevice]);

  const handleToggleCheckbox = async (checked: boolean) => {
    if (!userId || busy) return;
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');

    if (checked) {
      const res = await subscribeToWebPush({ userId, role, branch });
      if (typeof Notification !== 'undefined') setPermission(Notification.permission);
      if (res.success) {
        await fetch('/api/push/preferences', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            webPushEnabled: true,
            allowMobile: true,
            allowDesktop: true,
            allowedTypes: ['leaves', 'payroll', 'contracts', 'tickets', 'appraisals', 'announcements'],
          }),
        }).catch(() => {});
        setIsEnabled(true);
        await syncAppBadge(unreadCount);
        playNotificationChime();
        setStatusMsg(isAr ? 'تم تفعيل التنبيهات والرسائل على هذا الجهاز' : 'Alerts & Messages enabled on this device');
      } else {
        setIsEnabled(false);
        setErrorMsg(res.error || (isAr ? 'تعذر تفعيل الإشعارات' : 'Failed to enable notifications'));
      }
    } else {
      await unsubscribePushDevice(userId, deviceId);
      await fetch('/api/push/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, webPushEnabled: false }),
      }).catch(() => {});
      setIsEnabled(false);
      await syncAppBadge(0);
      setStatusMsg(isAr ? 'تم إيقاف التنبيهات والرسائل على هذا الجهاز' : 'Alerts & Messages disabled on this device');
    }

    setBusy(false);
  };

  return (
    <div
      className={`p-4 rounded-2xl border space-y-3 text-xs ${
        isDark ? 'bg-slate-900/90 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-500 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-xs">
              {isAr ? 'تفعيل التنبيهات والرسائل الفورية (Web Push)' : 'Enable Push Alerts & Messages'}
            </div>
            <div className="text-[10.5px] text-slate-400">
              {isEnabled
                ? isAr
                  ? 'مفعّل — تصل التنبيهات مع الصوت والعداد حتى عند إغلاق التطبيق'
                  : 'Enabled — alerts with sound & badge arrive even when closed'
                : isAr
                ? 'أشّر للتفعيل أو أزل التأشير لإيقاف التنبيهات والرسائل'
                : 'Check to enable or uncheck to disable alerts & messages'}
            </div>
          </div>
        </div>

        <input
          type="checkbox"
          checked={isEnabled}
          disabled={busy || !pushSupported}
          onChange={(e) => handleToggleCheckbox(e.target.checked)}
          className="w-5 h-5 accent-teal-600 rounded cursor-pointer shrink-0 disabled:opacity-50"
        />
      </label>

      <div className="flex flex-wrap gap-1.5 text-[10px]">
        <span className={`px-2 py-0.5 rounded-full font-bold ${pushSupported ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}`}>
          Push: {pushSupported ? (isAr ? 'مدعوم' : 'Supported') : (isAr ? 'ثبّت التطبيق أولاً' : 'Install PWA first')}
        </span>
        <span className={`px-2 py-0.5 rounded-full font-bold ${badgeSupported ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}`}>
          Badge: {badgeSupported ? (isAr ? 'مدعوم' : 'Supported') : (isAr ? 'اختياري' : 'Optional')}
        </span>
        {permission === 'denied' && (
          <span className="px-2 py-0.5 rounded-full font-bold bg-rose-500/15 text-rose-500">
            {isAr ? 'الإذن محظور في المتصفح' : 'Blocked in browser'}
          </span>
        )}
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 font-bold text-[11px] flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 font-bold text-[11px] flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
