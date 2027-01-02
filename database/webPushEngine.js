/**
 * VITAS IRAQ HRMS - Web Push & App Badge Engine
 * Integrates cleanly on top of the existing system_notifications architecture
 * using web-push (VAPID), MySQL persistence, strict RBAC, and privacy-preserving payloads.
 */
import crypto from 'crypto';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const webPush = require('web-push');

let tablesInitialized = false;
let vapidConfigured = false;
let cachedPublicKey = '';
let cachedPrivateKey = '';

function hashEndpoint(endpoint) {
  return crypto.createHash('sha256').update(String(endpoint || '')).digest('hex');
}

export async function ensureWebPushTables(query) {
  if (tablesInitialized) return;
  await query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(100) NOT NULL,
      user_role VARCHAR(100) NOT NULL DEFAULT 'Employee',
      branch VARCHAR(150) NULL,
      device_id VARCHAR(150) NOT NULL,
      device_name VARCHAR(200) NOT NULL DEFAULT 'Unknown Device',
      platform VARCHAR(50) NOT NULL DEFAULT 'other',
      browser VARCHAR(100) NULL,
      endpoint TEXT NOT NULL,
      endpoint_hash VARCHAR(64) NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      last_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_push_endpoint_hash (endpoint_hash),
      INDEX idx_push_user_active (user_id, is_active),
      INDEX idx_push_device (device_id)
    )
  `).catch(() => {});

  await query(`
    CREATE TABLE IF NOT EXISTS push_user_preferences (
      user_id VARCHAR(100) PRIMARY KEY,
      web_push_enabled TINYINT(1) NOT NULL DEFAULT 1,
      allow_mobile TINYINT(1) NOT NULL DEFAULT 1,
      allow_desktop TINYINT(1) NOT NULL DEFAULT 1,
      allowed_types_json TEXT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `).catch(() => {});

  await query(`
    CREATE TABLE IF NOT EXISTS push_delivery_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      notification_id VARCHAR(100) NOT NULL,
      subscription_id INT NULL,
      user_id VARCHAR(100) NOT NULL,
      device_id VARCHAR(150) NULL,
      status VARCHAR(40) NOT NULL,
      http_status INT NULL,
      error_message VARCHAR(500) NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_push_log_user (user_id),
      INDEX idx_push_log_notif (notification_id)
    )
  `).catch(() => {});

  await query(`
    CREATE TABLE IF NOT EXISTS device_notification_status (
      user_id VARCHAR(100) NOT NULL,
      device_id VARCHAR(150) NOT NULL,
      last_synced_unread_count INT NOT NULL DEFAULT 0,
      last_synced_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, device_id)
    )
  `).catch(() => {});

  tablesInitialized = true;
}

export async function ensureVapidKeys(query) {
  if (vapidConfigured && cachedPublicKey && cachedPrivateKey) {
    return { publicKey: cachedPublicKey, privateKey: cachedPrivateKey };
  }

  let pub = process.env.WEBPUSH_VAPID_PUBLIC || '';
  let priv = process.env.WEBPUSH_VAPID_PRIVATE || '';
  const subject = process.env.WEBPUSH_VAPID_SUBJECT || 'mailto:hr@vitasiraq.com';

  if ((!pub || !priv) && query) {
    try {
      const rows = await query(
        "SELECT setting_key, setting_value FROM app_settings WHERE setting_key IN ('webpush_vapid_public', 'webpush_vapid_private')"
      ).catch(() => []);
      for (const r of rows || []) {
        if (r.setting_key === 'webpush_vapid_public' && r.setting_value) pub = String(r.setting_value).trim();
        if (r.setting_key === 'webpush_vapid_private' && r.setting_value) priv = String(r.setting_value).trim();
      }
    } catch {}
  }

  if (!pub || !priv) {
    const keys = webPush.generateVAPIDKeys();
    pub = keys.publicKey;
    priv = keys.privateKey;
    if (query) {
      await query(
        `INSERT INTO app_settings (setting_key, setting_value, updated_at)
         VALUES ('webpush_vapid_public', ?, NOW()), ('webpush_vapid_private', ?, NOW())
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()`,
        [pub, priv]
      ).catch(() => {});
    }
  }

  webPush.setVapidDetails(subject, pub, priv);
  cachedPublicKey = pub;
  cachedPrivateKey = priv;
  vapidConfigured = true;
  return { publicKey: pub, privateKey: priv };
}

export function isNotificationAuthorizedForUser(notif, user) {
  const uid = String(user?.userId || user?.id || '').trim().toLowerCase();
  const uname = String(user?.username || '').trim().toLowerCase();
  const role = String(user?.role || '').trim().toLowerCase();
  const branch = String(user?.branch || '').trim().toLowerCase();

  // Direct user target takes strict precedence (never leak another user's private notification)
  const notifUserRaw = String(notif?.user_id || '').trim().toLowerCase();
  if (notifUserRaw) {
    const targetIds = notifUserRaw.split(',').map(s => s.trim()).filter(Boolean);
    return targetIds.some(t => t === uid || (uname && t === uname));
  }

  const aud = String(notif?.target_audience || 'all').trim().toLowerCase();
  if (!aud || aud === 'all') return true;

  if (aud.includes('payroll') || aud.includes('رواتب')) {
    return role.includes('payroll') || role.includes('finance') || role === 'admin' || role === 'hr manager' || role === 'general manager';
  }
  if (aud.includes('hr') || aud.includes('موارد')) {
    return role.includes('hr') || role.includes('موارد') || role === 'admin' || role === 'general manager';
  }
  if (aud.includes('admin') || aud.includes('مدير عام')) {
    return role === 'admin' || role === 'general manager';
  }
  if (aud.startsWith('branch:')) {
    const targetBranch = aud.replace('branch:', '').trim();
    return Boolean(branch && (branch === targetBranch || branch.includes(targetBranch)));
  }
  if (aud.includes('manager') || aud.includes('supervisor') || aud.includes('مدير')) {
    return role.includes('manager') || role.includes('supervisor') || role.includes('مدير') || role.includes('مشرف') || role === 'admin' || role.includes('hr');
  }

  return role === 'admin' || role === 'hr manager' || aud === role || aud === uid;
}

export function classifyNotificationCategory(notif) {
  const link = String(notif?.link_url || '').toLowerCase();
  const title = `${notif?.title || ''} ${notif?.message || ''}`.toLowerCase();
  if (link.includes('payroll') || title.includes('راتب') || title.includes('رواتب') || title.includes('payroll')) return 'payroll';
  if (link.includes('leave') || link.includes('attendance') || title.includes('إجاز') || title.includes('غياب') || title.includes('leave')) return 'leaves';
  if (link.includes('contract') || title.includes('عقد') || title.includes('عقود') || title.includes('contract')) return 'contracts';
  if (link.includes('ticket') || link.includes('support') || title.includes('تذكرة') || title.includes('دعم')) return 'tickets';
  if (link.includes('appraisal') || link.includes('eval') || title.includes('تقييم') || title.includes('مقابلة')) return 'appraisals';
  return 'announcements';
}

export function sanitizePushPayload(notif, unreadCount) {
  const category = classifyNotificationCategory(notif);
  // Security rule (Section 9): Never include salary numbers or sensitive personal data in Push payload
  const safeBodyByCategory = {
    payroll: 'لديك تحديث أو إشعار متعلق بالرواتب. افتح النظام للاطلاع بعد تسجيل الدخول.',
    contracts: 'لديك إشعار متعلق بالعقود الإدارية. افتح النظام للاطلاع على التفاصيل.',
    leaves: 'لديك تحديث بخصوص طلبات الإجازات والحضور.',
    tickets: 'لديك تحديث جديد في مركز الدعم والتذاكر.',
    appraisals: 'لديك إشعار متعلق بتقييم الأداء.',
    announcements: 'لديك إشعار إداري جديد من نظام الموارد البشرية.'
  };

  const moduleUrl = notif?.link_url ? `/?module=${encodeURIComponent(notif.link_url)}` : '/';

  return {
    notificationId: String(notif?.id || `NTF-${Date.now()}`),
    title: String(notif?.title || 'إشعار جديد - VITAS IRAQ HRMS').slice(0, 100),
    body: safeBodyByCategory[category] || safeBodyByCategory.announcements,
    url: moduleUrl,
    moduleId: notif?.link_url || null,
    category,
    unreadCount: Math.max(0, Number(unreadCount) || 0),
    tag: String(notif?.id || `NTF-${Date.now()}`),
    timestamp: new Date().toISOString()
  };
}

export async function getUnreadCountForUser(query, user) {
  try {
    const rows = await query(
      `SELECT id, title, message, target_audience, user_id, link_url, is_read
       FROM system_notifications
       WHERE is_read = 0
       ORDER BY created_at DESC
       LIMIT 500`
    ).catch(() => []);
    const authorized = (rows || []).filter(n => isNotificationAuthorizedForUser(n, user));
    return authorized.length;
  } catch {
    return 0;
  }
}

export const DEFAULT_ALLOWED_PUSH_TYPES = ['leaves', 'payroll', 'contracts', 'tickets', 'appraisals', 'announcements'];

export async function getUserPushPreferences(query, userId) {
  await ensureWebPushTables(query);
  const uid = String(userId || '').trim();
  const rows = await query(
    `SELECT * FROM push_user_preferences WHERE user_id = ? LIMIT 1`,
    [uid]
  ).catch(() => []);
  const row = rows && rows[0];
  let allowedTypes = [...DEFAULT_ALLOWED_PUSH_TYPES];
  if (row?.allowed_types_json) {
    try {
      const parsed = JSON.parse(row.allowed_types_json);
      if (Array.isArray(parsed) && parsed.length > 0) allowedTypes = parsed;
    } catch {}
  }
  return {
    userId: uid,
    webPushEnabled: row ? Boolean(row.web_push_enabled) : true,
    allowMobile: row ? Boolean(row.allow_mobile) : true,
    allowDesktop: row ? Boolean(row.allow_desktop) : true,
    allowedTypes
  };
}

export async function upsertPushSubscription(query, payload) {
  await ensureWebPushTables(query);
  await ensureVapidKeys(query);

  const {
    userId,
    userRole = 'Employee',
    branch = null,
    deviceId,
    deviceName = 'Browser Device',
    platform = 'desktop',
    browser = 'Browser',
    subscription
  } = payload || {};

  const endpoint = subscription?.endpoint;
  const p256dh = subscription?.keys?.p256dh;
  const auth = subscription?.keys?.auth;
  if (!userId || !deviceId || !endpoint || !p256dh || !auth) {
    throw new Error('Missing required subscription fields (userId, deviceId, endpoint, p256dh, auth)');
  }

  const epHash = hashEndpoint(endpoint);
  await query(
    `INSERT INTO push_subscriptions
      (user_id, user_role, branch, device_id, device_name, platform, browser, endpoint, endpoint_hash, p256dh, auth, is_active, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())
     ON DUPLICATE KEY UPDATE
      user_id = VALUES(user_id),
      user_role = VALUES(user_role),
      branch = VALUES(branch),
      device_id = VALUES(device_id),
      device_name = VALUES(device_name),
      platform = VALUES(platform),
      browser = VALUES(browser),
      endpoint = VALUES(endpoint),
      p256dh = VALUES(p256dh),
      auth = VALUES(auth),
      is_active = 1,
      last_seen_at = NOW()`,
    [
      String(userId),
      String(userRole),
      branch ? String(branch) : null,
      String(deviceId),
      String(deviceName).slice(0, 200),
      String(platform).slice(0, 50),
      String(browser).slice(0, 100),
      endpoint,
      epHash,
      p256dh,
      auth
    ]
  );

  return { success: true, endpointHash: epHash };
}

export async function dispatchWebPushForNotification(query, notif) {
  try {
    await ensureWebPushTables(query);
    await ensureVapidKeys(query);

    const subs = await query(
      `SELECT * FROM push_subscriptions WHERE is_active = 1`
    ).catch(() => []);
    if (!Array.isArray(subs) || subs.length === 0) return { sent: 0, failed: 0 };

    const category = classifyNotificationCategory(notif);
    const prefsCache = new Map();
    const unreadCache = new Map();
    let sent = 0;
    let failed = 0;
    let matchedSubs = 0;
    let lastError = '';

    for (const sub of subs) {
      const userObj = { userId: sub.user_id, role: sub.user_role, branch: sub.branch };
      if (!isNotificationAuthorizedForUser(notif, userObj)) continue;
      matchedSubs++;

      let prefs = prefsCache.get(sub.user_id);
      if (!prefs) {
        prefs = await getUserPushPreferences(query, sub.user_id);
        prefsCache.set(sub.user_id, prefs);
      }
      if (!prefs.webPushEnabled) continue;

      const isMobile = sub.platform === 'android' || sub.platform === 'ios';
      if (isMobile && !prefs.allowMobile) continue;
      if (!isMobile && !prefs.allowDesktop) continue;
      if (Array.isArray(prefs.allowedTypes) && prefs.allowedTypes.length > 0 && !prefs.allowedTypes.includes(category)) continue;

      let unreadCount = unreadCache.get(sub.user_id);
      if (unreadCount === undefined) {
        unreadCount = await getUnreadCountForUser(query, userObj);
        unreadCache.set(sub.user_id, unreadCount);
      }

      const pushPayload = JSON.stringify(sanitizePushPayload(notif, unreadCount));
      try {
        const result = await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth }
          },
          pushPayload
        );
        sent++;
        await query(
          `INSERT INTO push_delivery_logs (notification_id, subscription_id, user_id, device_id, status, http_status)
           VALUES (?, ?, ?, ?, 'sent', ?)`,
          [String(notif.id || ''), sub.id, sub.user_id, sub.device_id, result?.statusCode || 201]
        ).catch(() => {});
        await query(
          `INSERT INTO device_notification_status (user_id, device_id, last_synced_unread_count, last_synced_at)
           VALUES (?, ?, ?, NOW())
           ON DUPLICATE KEY UPDATE last_synced_unread_count = VALUES(last_synced_unread_count), last_synced_at = NOW()`,
          [sub.user_id, sub.device_id, unreadCount]
        ).catch(() => {});
      } catch (err) {
        failed++;
        const statusCode = err?.statusCode || null;
        lastError = `${statusCode ? `HTTP ${statusCode}: ` : ''}${err?.body || err?.message || 'Push send failed'}`;
        const isExpired = statusCode === 404 || statusCode === 410;
        if (isExpired) {
          await query(`UPDATE push_subscriptions SET is_active = 0 WHERE id = ?`, [sub.id]).catch(() => {});
        }
        await query(
          `INSERT INTO push_delivery_logs (notification_id, subscription_id, user_id, device_id, status, http_status, error_message)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            String(notif.id || ''),
            sub.id,
            sub.user_id,
            sub.device_id,
            isExpired ? 'expired' : 'failed',
            statusCode,
            String(lastError).slice(0, 480)
          ]
        ).catch(() => {});
      }
    }

    return { sent, failed, matchedSubs, lastError: lastError || null };
  } catch (err) {
    console.warn('[WEBPUSH] dispatch error:', err.message);
    return { sent: 0, failed: 0, error: err.message };
  }
}

export async function syncBadgeAcrossUserDevices(query, userId = null) {
  try {
    await ensureWebPushTables(query);
    await ensureVapidKeys(query);

    const subs = userId
      ? await query(`SELECT * FROM push_subscriptions WHERE is_active = 1 AND user_id = ?`, [String(userId)]).catch(() => [])
      : await query(`SELECT * FROM push_subscriptions WHERE is_active = 1`).catch(() => []);

    if (!Array.isArray(subs) || subs.length === 0) return;

    const unreadCache = new Map();
    for (const sub of subs) {
      let unreadCount = unreadCache.get(sub.user_id);
      if (unreadCount === undefined) {
        unreadCount = await getUnreadCountForUser(query, {
          userId: sub.user_id,
          role: sub.user_role,
          branch: sub.branch
        });
        unreadCache.set(sub.user_id, unreadCount);
      }

      const payload = JSON.stringify({
        silentBadgeSync: true,
        unreadCount,
        timestamp: new Date().toISOString()
      });

      try {
        await webPush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        );
        await query(
          `INSERT INTO device_notification_status (user_id, device_id, last_synced_unread_count, last_synced_at)
           VALUES (?, ?, ?, NOW())
           ON DUPLICATE KEY UPDATE last_synced_unread_count = VALUES(last_synced_unread_count), last_synced_at = NOW()`,
          [sub.user_id, sub.device_id, unreadCount]
        ).catch(() => {});
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await query(`UPDATE push_subscriptions SET is_active = 0 WHERE id = ?`, [sub.id]).catch(() => {});
        }
      }
    }
  } catch {}
}
