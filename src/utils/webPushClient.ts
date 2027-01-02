/**
 * VITAS IRAQ HRMS - Web Push & App Badging Client Utility
 * Additive layer: does not alter existing HRIS notification mechanisms.
 */

const DEVICE_ID_STORAGE_KEY = 'vitas_hris_device_id';
const SUBSCRIBED_USER_KEY = 'vitas_hris_push_user';

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isAppBadgeSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof (navigator as any).setAppBadge === 'function';
}

export function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (!id) {
      id = `DEV-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return `DEV-${Date.now()}`;
  }
}

export function detectDeviceMetadata(): {
  deviceId: string;
  deviceName: string;
  platform: 'android' | 'ios' | 'windows' | 'desktop';
  browser: string;
} {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const deviceId = getOrCreateDeviceId();

  let platform: 'android' | 'ios' | 'windows' | 'desktop' = 'desktop';
  if (/android/i.test(ua)) platform = 'android';
  else if (/iPhone|iPad|iPod/i.test(ua)) platform = 'ios';
  else if (/Windows/i.test(ua)) platform = 'windows';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Google Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  const platformLabel =
    platform === 'android'
      ? 'Android'
      : platform === 'ios'
      ? 'iPhone / iPad'
      : platform === 'windows'
      ? 'Windows'
      : 'Desktop';

  return {
    deviceId,
    deviceName: `${platformLabel} (${browser})`,
    platform,
    browser,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerHrisServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch (err) {
    console.warn('[WEBPUSH] SW registration skipped/failed:', err);
    return null;
  }
}

let sharedAudioCtx: AudioContext | null = null;
let audioUnlockBound = false;
let lastChimeAt = 0;

function getUnlockedAudioContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (!audioUnlockBound && typeof window !== 'undefined') {
      audioUnlockBound = true;
      const unlock = () => {
        if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
          sharedAudioCtx.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function playNotificationChime(): void {
  try {
    const nowMs = Date.now();
    if (nowMs - lastChimeAt < 5000) return;
    lastChimeAt = nowMs;

    const ctx = getUnlockedAudioContext();
    if (!ctx) return;
    const triggerNotes = () => {
      const now = ctx.currentTime;
      const playTone = (freq: number, start: number, dur: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur);
      };
      playTone(880, now, 0.16);
      playTone(1174.66, now + 0.14, 0.24);
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(triggerNotes).catch(() => {});
    } else {
      triggerNotes();
    }
  } catch {}
}

export async function syncAppBadge(unreadCount: number): Promise<void> {
  const count = Math.max(0, Math.floor(Number(unreadCount) || 0));
  try {
    if (isAppBadgeSupported()) {
      if (count > 0) {
        await (navigator as any).setAppBadge(count);
      } else if (typeof (navigator as any).clearAppBadge === 'function') {
        await (navigator as any).clearAppBadge();
      } else {
        await (navigator as any).setAppBadge(0);
      }
    }
  } catch {
    // Graceful no-op when OS/browser blocks or lacks Badging API
  }

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: count > 0 ? 'SET_APP_BADGE' : 'CLEAR_APP_BADGE',
        count,
      });
    }
  } catch {}
}

export async function clearAppBadgeOnLogout(): Promise<void> {
  try {
    localStorage.removeItem(SUBSCRIBED_USER_KEY);
  } catch {}
  await syncAppBadge(0);
}

export async function fetchAuthoritativeUnreadCount(user: {
  userId: string;
  role?: string;
  branch?: string;
  username?: string;
}): Promise<number | null> {
  if (!user?.userId) return null;
  try {
    const params = new URLSearchParams({
      userId: String(user.userId),
      role: String(user.role || 'Employee'),
      branch: String(user.branch || ''),
      username: String(user.username || ''),
    });
    const res = await fetch(`/api/push/unread-count?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    const count = Number(data?.unreadCount ?? 0);
    await syncAppBadge(count);
    return count;
  } catch {
    return null;
  }
}

export async function subscribeToWebPush(user: {
  userId: string;
  role?: string;
  branch?: string;
}): Promise<{ success: boolean; error?: string; deviceId?: string }> {
  if (!isWebPushSupported()) {
    return { success: false, error: 'المتصفح الحالي لا يدعم إشعارات Web Push.' };
  }

  if (typeof window !== 'undefined' && !window.isSecureContext && window.location.hostname !== 'localhost') {
    return { success: false, error: 'يتطلب Web Push الاتصال عبر HTTPS.' };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { success: false, error: 'تم رفض إذن الإشعارات من المتصفح.' };
    }

    const reg = (await navigator.serviceWorker.ready) || (await registerHrisServiceWorker());
    if (!reg) {
      return { success: false, error: 'تعذر تفعيل Service Worker.' };
    }
    await reg.update().catch(() => {});

    const keyRes = await fetch('/api/push/vapid-public-key');
    const keyData = await keyRes.json();
    if (!keyRes.ok || !keyData?.publicKey) {
      return { success: false, error: 'تعذر جلب مفتاح VAPID العام من الخادم.' };
    }

    const appServerKey = urlBase64ToUint8Array(keyData.publicKey);
    let subscription = await reg.pushManager.getSubscription();
    if (subscription) {
      // Unsubscribe stale subscription if VAPID key changed to prevent 401/403 mismatch
      const existingKey = subscription.options?.applicationServerKey
        ? new Uint8Array(subscription.options.applicationServerKey)
        : null;
      const keyMatches =
        existingKey &&
        existingKey.length === appServerKey.length &&
        existingKey.every((v, idx) => v === appServerKey[idx]);
      if (!keyMatches) {
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }
    }
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey as BufferSource,
      });
    }

    const meta = detectDeviceMetadata();
    const subRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: String(user.userId),
        userRole: String(user.role || 'Employee'),
        branch: user.branch || null,
        deviceId: meta.deviceId,
        deviceName: meta.deviceName,
        platform: meta.platform,
        browser: meta.browser,
        subscription: subscription.toJSON(),
      }),
    });

    const subData = await subRes.json();
    if (!subRes.ok || !subData?.success) {
      return { success: false, error: subData?.error || 'فشل تسجيل الاشتراك في قاعدة البيانات.' };
    }

    try {
      localStorage.setItem(SUBSCRIBED_USER_KEY, String(user.userId));
    } catch {}

    return { success: true, deviceId: meta.deviceId };
  } catch (err: any) {
    return { success: false, error: err?.message || 'حدث خطأ أثناء تفعيل Web Push.' };
  }
}

export async function unsubscribePushDevice(userId: string, deviceId: string): Promise<boolean> {
  try {
    const currentDeviceId = getOrCreateDeviceId();
    if (deviceId === currentDeviceId && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) await sub.unsubscribe().catch(() => {});
    }
    const res = await fetch('/api/push/unsubscribe', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: String(userId), deviceId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
