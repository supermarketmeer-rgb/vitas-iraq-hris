import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, X } from 'lucide-react';
import {
  isWebPushSupported,
  subscribeToWebPush,
  syncAppBadge,
  fetchAuthoritativeUnreadCount,
} from '../utils/webPushClient';

interface MobilePushBannerProps {
  userId: string;
  role: string;
  branch?: string;
  username?: string;
  unreadCount?: number;
  language: 'ar' | 'en';
  isDark: boolean;
}

export const MobilePushBanner: React.FC<MobilePushBannerProps> = ({
  userId,
  role,
  branch,
  username,
  unreadCount = 0,
  language,
  isDark,
}) => {
  const isAr = language === 'ar';
  const supported = isWebPushSupported();
  const [permission, setPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [subscribed, setSubscribed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    syncAppBadge(unreadCount);
  }, [unreadCount]);

  useEffect(() => {
    if (!userId) return;
    const handleOnline = () => {
      fetchAuthoritativeUnreadCount({ userId, role, branch, username });
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [userId, role, branch, username]);

  // If permission was already granted earlier, silently ensure subscription is registered for this user/device
  useEffect(() => {
    if (!supported || !userId || permission !== 'granted' || subscribed) return;
    subscribeToWebPush({ userId, role, branch }).then((res) => {
      if (res.success) setSubscribed(true);
    });
  }, [supported, userId, role, branch, permission, subscribed]);

  if (!supported || !userId || permission === 'granted' || dismissed || subscribed) {
    return null;
  }

  const handleEnable = async () => {
    setBusy(true);
    setMsg('');
    const res = await subscribeToWebPush({ userId, role, branch });
    setBusy(false);
    if (typeof Notification !== 'undefined') setPermission(Notification.permission);
    if (res.success) {
      setSubscribed(true);
      setMsg(isAr ? 'تم تفعيل الإشعارات والرسائل بنجاح' : 'Alerts & Messages enabled');
    } else if (res.error) {
      setMsg(res.error);
    }
  };

  return (
    <div
      className={`mx-3 mt-2 p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs shadow-sm ${
        isDark
          ? 'bg-teal-950/50 border-teal-500/40 text-teal-100'
          : 'bg-teal-50 border-teal-300 text-teal-900'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <BellRing className="w-4 h-4 text-teal-500 shrink-0" />
        <span className="font-semibold text-[11px] leading-snug">
          {msg ||
            (permission === 'denied'
              ? isAr
                ? 'تم حظر الإشعارات — يرجى السماح للإشعارات من إعدادات المتصفح/الهاتف'
                : 'Notifications blocked — please allow them in browser/phone settings'
              : isAr
                ? 'اضغط للسماح بالتنبيهات والرسائل حتى عند إغلاق التطبيق'
                : 'Allow Alerts & Messages even when app is closed')}
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {permission !== 'denied' && (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-[11px] flex items-center gap-1 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{busy ? '...' : isAr ? 'السماح للتنبيهات والرسائل' : 'Allow Alerts & Messages'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg opacity-60 hover:opacity-100"
          aria-label="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
