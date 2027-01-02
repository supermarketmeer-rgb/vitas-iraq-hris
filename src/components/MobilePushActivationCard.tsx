import React, { useState, useEffect, useCallback } from 'react';
import { BellRing, CheckCircle2, Send, AlertCircle } from 'lucide-react';
import {
  isWebPushSupported,
  isAppBadgeSupported,
  getOrCreateDeviceId,
  subscribeToWebPush,
  syncAppBadge,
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
  const [isRegistered, setIsRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const checkDevice = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(`/api/push/devices?userId=${encodeURIComponent(userId)}`);
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) {
          setIsRegistered(list.some((d: any) => d.device_id === deviceId));
        }
      }
    } catch {}
  }, [userId, deviceId]);

  useEffect(() => {
    checkDevice();
  }, [checkDevice]);

  const handleActivate = async () => {
    if (!userId) return;
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    const res = await subscribeToWebPush({ userId, role, branch });
    setBusy(false);
    if (typeof Notification !== 'undefined') setPermission(Notification.permission);
    if (res.success) {
      setIsRegistered(true);
      await syncAppBadge(unreadCount);
      setStatusMsg(isAr ? 'تم تفعيل التنبيهات والرسائل على هذا الجهاز بنجاح' : 'Alerts & Messages activated on this device');
    } else {
      setErrorMsg(res.error || (isAr ? 'تعذر تفعيل الإشعارات' : 'Failed to activate notifications'));
    }
  };

  const handleTest = async () => {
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
      if (res.ok && data?.success && Number(data.sent || 0) > 0) {
        await syncAppBadge(Math.max(1, unreadCount));
        setStatusMsg(
          isAr
            ? `تم إرسال الإشعار بنجاح إلى ${data.sent} جهاز`
            : `Test notification delivered to ${data.sent} device(s)`
        );
      } else {
        setErrorMsg(
          data?.lastError ||
            data?.error ||
            (isAr
              ? `لم يتم التسليم (الأجهزة المطابقة: ${data?.matchedSubs ?? 0}، الفاشلة: ${data?.failed ?? 0}). اضغط "تحديث اشتراك الإشعارات"`
              : `Not delivered (matched: ${data?.matchedSubs ?? 0}, failed: ${data?.failed ?? 0}). Tap Refresh Subscription`)
        );
      }
    } catch {
      setErrorMsg(isAr ? 'خطأ في الاتصال بالخادم' : 'Server connection error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`p-4 rounded-2xl border space-y-3 text-xs ${
        isDark ? 'bg-slate-900/90 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-500 flex items-center justify-center">
            <BellRing className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs">
              {isAr ? 'التنبيهات والرسائل الفورية (Web Push)' : 'Push Alerts & Badge Counter'}
            </h4>
            <p className="text-[10.5px] text-slate-400">
              {isRegistered && permission === 'granted'
                ? isAr
                  ? '✅ هذا الجهاز مفعّل لاستقبال الإشعارات حتى عند إغلاق التطبيق'
                  : '✅ Device registered for background alerts & badge'
                : isAr
                ? 'اضغط للسماح بالتنبيهات والرسائل وتحديث العداد على الأيقونة'
                : 'Tap to allow Alerts & Messages and icon badge counter'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[10px]">
        <span className={`px-2 py-0.5 rounded-full font-bold ${pushSupported ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}`}>
          Push: {pushSupported ? (isAr ? 'مدعوم' : 'Supported') : (isAr ? 'ثبّت التطبيق أولاً' : 'Install PWA first')}
        </span>
        <span className={`px-2 py-0.5 rounded-full font-bold ${badgeSupported ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}`}>
          Badge: {badgeSupported ? (isAr ? 'مدعوم' : 'Supported') : (isAr ? 'اختياري' : 'Optional')}
        </span>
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

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={handleActivate}
          className="flex-1 min-w-[160px] py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
        >
          <BellRing className="w-3.5 h-3.5" />
          <span>
            {isRegistered && permission === 'granted'
              ? isAr
                ? 'تحديث اشتراك الإشعارات'
                : 'Refresh Notification Subscription'
              : isAr
              ? 'السماح للتنبيهات والرسائل'
              : 'Allow Alerts & Messages'}
          </span>
        </button>

        {isRegistered && permission === 'granted' && (
          <button
            type="button"
            disabled={busy}
            onClick={handleTest}
            className={`py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
              isDark ? 'border-teal-500/40 text-teal-300 hover:bg-teal-500/10' : 'border-teal-500 text-teal-700 hover:bg-teal-50'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isAr ? 'اختبار' : 'Test'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
