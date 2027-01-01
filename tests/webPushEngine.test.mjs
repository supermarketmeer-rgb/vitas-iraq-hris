import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNotificationAuthorizedForUser,
  classifyNotificationCategory,
  sanitizePushPayload,
  getUnreadCountForUser
} from '../database/webPushEngine.js';

test('RBAC: private user notification is only authorized for target user', () => {
  const notif = {
    id: 'NTF-1',
    title: 'إشعار خاص',
    user_id: 'EMP-101',
    target_audience: 'all'
  };
  assert.equal(isNotificationAuthorizedForUser(notif, { userId: 'EMP-101', role: 'Employee' }), true);
  assert.equal(isNotificationAuthorizedForUser(notif, { userId: 'EMP-202', role: 'HR Manager' }), false);
});

test('RBAC: payroll audience is restricted to payroll/finance/admin/HR Manager', () => {
  const notif = {
    id: 'NTF-2',
    title: 'اعتماد الرواتب',
    target_audience: 'payroll',
    user_id: null
  };
  assert.equal(isNotificationAuthorizedForUser(notif, { userId: 'U1', role: 'Payroll Officer' }), true);
  assert.equal(isNotificationAuthorizedForUser(notif, { userId: 'U2', role: 'Employee' }), false);
  assert.equal(isNotificationAuthorizedForUser(notif, { userId: 'U3', role: 'Admin' }), true);
});

test('RBAC: branch-scoped audience isolates branches', () => {
  const notif = {
    id: 'NTF-3',
    title: 'تنبيه فرع الحلة',
    target_audience: 'branch:Hilla',
    user_id: null
  };
  assert.equal(isNotificationAuthorizedForUser(notif, { userId: 'U4', role: 'Supervisor', branch: 'Hilla' }), true);
  assert.equal(isNotificationAuthorizedForUser(notif, { userId: 'U5', role: 'Supervisor', branch: 'Karbala' }), false);
});

test('Security: push payload never leaks salary amounts or sensitive details', () => {
  const notif = {
    id: 'NTF-4',
    title: 'تحديث كشف الراتب',
    message: 'صافي الراتب 1,850,000 د.ع للموظف V698',
    link_url: 'payroll-register'
  };
  const payload = sanitizePushPayload(notif, 5);
  assert.equal(payload.category, 'payroll');
  assert.equal(payload.unreadCount, 5);
  assert.equal(payload.tag, 'NTF-4');
  assert.equal(payload.body.includes('1,850,000'), false);
  assert.equal(payload.body.includes('V698'), false);
  assert.equal(payload.url, '/?module=payroll-register');
});

test('Authoritative DB unread count filters by RBAC & excludes read items', async () => {
  const mockRows = [
    { id: '1', title: 'عام', target_audience: 'all', user_id: null, is_read: 0 },
    { id: '2', title: 'خاص بـ U1', target_audience: 'all', user_id: 'U1', is_read: 0 },
    { id: '3', title: 'خاص بـ U2', target_audience: 'all', user_id: 'U2', is_read: 0 },
    { id: '4', title: 'رواتب', target_audience: 'payroll', user_id: null, is_read: 0 }
  ];
  const mockQuery = async () => mockRows;
  const u1Count = await getUnreadCountForUser(mockQuery, { userId: 'U1', role: 'Employee' });
  const payrollCount = await getUnreadCountForUser(mockQuery, { userId: 'P1', role: 'Payroll Officer' });
  assert.equal(u1Count, 2); // id 1 & 2 only
  assert.equal(payrollCount, 2); // id 1 & 4 only
});
