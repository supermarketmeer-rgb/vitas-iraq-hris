import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Employee } from '../../types';

interface BatchOfficeContractRoutingModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees?: Employee[];
  language?: string;
  theme?: string;
  onSuccess?: (result: any) => void;
}

const isMainOfficeName = (name?: string) => {
  const n = String(name || '').trim().toLowerCase();
  return (
    n === 'main office' ||
    n === 'المكتب الرئيسي' ||
    n === 'head office' ||
    n === 'hq' ||
    n === 'المركز الرئيسي'
  );
};

const getCleanEmployeeEmail = (emp?: any): string => {
  if (!emp) return '';
  const candidates = [
    emp.workEmail,
    emp.work_email,
    emp.email,
    emp.orgEmail,
    emp.org_email,
    emp.personalEmail,
    emp.personal_email,
  ];
  for (const c of candidates) {
    const val = String(c || '').trim();
    if (val && !val.startsWith('no-email-') && val !== 'N/A' && val.includes('@')) {
      return val;
    }
  }
  return '';
};

const findOfficeManager = (officeEmps: any[]) => {
  const getPos = (e: any) =>
    `${e.jobTitle || ''} ${e.position_ar || ''} ${e.position || ''} ${e.positionEn || ''} ${e.position_en || ''}`
      .toLowerCase()
      .trim();
  const isSubordinate = (pos: string) =>
    pos.includes('assistant') ||
    pos.includes('deputy') ||
    pos.includes('acting') ||
    pos.includes('مساعد') ||
    pos.includes('نائب') ||
    pos.includes('وكالة') ||
    pos.includes('متدرب');

  const exactMgr = officeEmps.find((e) => {
    const pos = getPos(e);
    if (isSubordinate(pos)) return false;
    return (
      pos.includes('senior office manager') ||
      pos.includes('office manager') ||
      pos.includes('branch manager') ||
      pos.includes('مدير مكتب') ||
      pos.includes('مدير فرع')
    );
  });
  if (exactMgr) return exactMgr;

  const generalMgr = officeEmps.find((e) => {
    const pos = getPos(e);
    if (isSubordinate(pos)) return false;
    return pos.includes('manager') || pos.includes('مدير');
  });
  if (generalMgr) return generalMgr;

  const deputyMgr = officeEmps.find((e) => {
    const pos = getPos(e);
    return (
      pos.includes('acting office manager') ||
      pos.includes('deputy office manager') ||
      pos.includes('assistant office manager') ||
      pos.includes('نائب مدير') ||
      pos.includes('مساعد مدير')
    );
  });
  if (deputyMgr) return deputyMgr;

  return officeEmps.find((e) => {
    const pos = getPos(e);
    return pos.includes('office coordinator') || pos.includes('coordinator') || pos.includes('منسق');
  });
};

export const BatchOfficeContractRoutingModal: React.FC<BatchOfficeContractRoutingModalProps> = ({
  isOpen,
  onClose,
  employees: propEmployees,
  language = 'ar',
  theme = 'dark',
  onSuccess,
}) => {
  const { employees: ctxEmployees } = useApp();
  const isEn = language === 'en';
  const isDark = theme === 'dark';
  const t = (ar: string, en: string) => (isEn ? en : ar);

  const employeeSource = propEmployees && propEmployees.length > 0 ? propEmployees : ctxEmployees;

  const activeEmployees = useMemo(() => {
    return (employeeSource || []).filter((e: any) => {
      const st = String(e.status || 'Active').toLowerCase().trim();
      return st !== 'inactive' && st !== 'resigned' && st !== 'terminated' && st !== 'مفصول';
    });
  }, [employeeSource]);

  const branchOfficesOnly = useMemo(() => {
    const set = new Set<string>();
    activeEmployees.forEach((e: any) => {
      const b = String(e.branch || e.location_ar || e.branchEn || '').trim();
      if (b && !isMainOfficeName(b)) set.add(b);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeEmployees]);

  const getOfficeEmployeesList = (officeName: string) => {
    const target = String(officeName || '').trim().toLowerCase();
    if (!target) return [];
    return activeEmployees.filter((e: any) => {
      const vals = [e.branch, e.branchEn, e.branch_en, e.branch_ar, e.location, e.location_ar, e.location_en]
        .map((v) => String(v || '').trim().toLowerCase())
        .filter(Boolean);
      return vals.includes(target);
    });
  };

  const [emailForm, setEmailForm] = useState<{
    officeName: string;
    recipientMode: 'manager' | 'deputy';
    managerEmail: string;
    managerName: string;
    includeDeputyAsCc: boolean;
    deputyEmpId: string;
    deputyName: string;
    deputyEmail: string;
    additionalEmails: string;
    subject: string;
    body: string;
    isSending: boolean;
    sendSuccess: boolean;
    sendError: string;
    isConfigMissing: boolean;
  }>({
    officeName: '',
    recipientMode: 'manager',
    managerEmail: '',
    managerName: '',
    includeDeputyAsCc: false,
    deputyEmpId: '',
    deputyName: '',
    deputyEmail: '',
    additionalEmails: '',
    subject: '',
    body: '',
    isSending: false,
    sendSuccess: false,
    sendError: '',
    isConfigMissing: false,
  });

  const initForOffice = (targetOffice: string) => {
    if (!targetOffice) return;
    const officeEmps = getOfficeEmployeesList(targetOffice);
    const mgr = findOfficeManager(officeEmps);
    const mgrEmail = getCleanEmployeeEmail(mgr);
    const mgrName = mgr
      ? mgr.fullName || mgr.full_name_ar || mgr.fullNameEn || t('مدير المكتب المعين', 'Branch Manager')
      : t('مدير المكتب المعين', 'Branch Manager');

    setEmailForm({
      officeName: targetOffice,
      recipientMode: 'manager',
      managerEmail: mgrEmail,
      managerName: mgrName,
      includeDeputyAsCc: false,
      deputyEmpId: '',
      deputyName: '',
      deputyEmail: '',
      additionalEmails: '',
      subject: `عقود عمل موظفي مكتب (${targetOffice}) المعتمدة`,
      body: `السيد مدير مكتب (${targetOffice}) المحترم،\n\nنرفق لسيادتكم عقود العمل المعتمدة الخاصة بموظفي مكتب (${targetOffice}) الصادرة من قسم الموارد البشرية.\n\nعدد العقود المشمولة: ${officeEmps.length} عقد موظف.\n\nمع وافر الاحترام والتقدير،\nقسم الموارد البشرية - مؤسسة فيتاس العراق`,
      isSending: false,
      sendSuccess: false,
      sendError: '',
      isConfigMissing: false,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    const firstOffice = branchOfficesOnly[0] || '';
    if (firstOffice) {
      initForOffice(firstOffice);
    }
  }, [isOpen, branchOfficesOnly.join('|')]);

  if (!isOpen) return null;

  const modalOfficeEmps = getOfficeEmployeesList(emailForm.officeName);
  const activeRecipientEmail =
    emailForm.recipientMode === 'deputy' ? emailForm.deputyEmail : emailForm.managerEmail;
  const activeRecipientName =
    emailForm.recipientMode === 'deputy'
      ? emailForm.deputyName || t('من ينوب عن مدير المكتب', 'Acting Manager')
      : emailForm.managerName || t('مدير المكتب', 'Office Manager');

  const combinedCcList = [
    ...(emailForm.recipientMode === 'manager' &&
    emailForm.includeDeputyAsCc &&
    emailForm.deputyEmail.trim()
      ? [emailForm.deputyEmail.trim()]
      : []),
    ...String(emailForm.additionalEmails || '')
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter((s) => s.includes('@')),
  ].filter((v, idx, arr) => v && arr.indexOf(v) === idx);
  const combinedCcString = combinedCcList.join(', ');

  const handleSendContractsEmail = async () => {
    const targetEmail = String(activeRecipientEmail || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setEmailForm((prev) => ({
        ...prev,
        sendError: t('يرجى إدخال بريد إلكتروني صحيح للمستلم.', 'Please enter a valid recipient email address.'),
      }));
      return;
    }

    setEmailForm((prev) => ({ ...prev, isSending: true, sendError: '', isConfigMissing: false }));
    try {
      const res = await fetch('/api/contracts/send-office-contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          officeName: emailForm.officeName,
          recipientType: emailForm.recipientMode,
          recipientName: activeRecipientName,
          recipientEmail: targetEmail,
          ccEmails: combinedCcString,
          subject: emailForm.subject,
          body: emailForm.body,
          employeesSummary: modalOfficeEmps.map((e: any) => ({
            badgeNo: e.badgeNo || e.badge_no || e.employeeId || '-',
            name: isEn ? e.fullNameEn || e.fullName : e.fullName || e.full_name_ar,
            position: e.position_ar || e.position || e.jobTitle || '-',
            contractStartDate: e.contractStartDate || e.contract_start_date || e.joinDate || '-',
            contractEndDate: e.contractEndDate || e.contract_end_date || '-',
          })),
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setEmailForm((prev) => ({ ...prev, isSending: false, sendSuccess: true }));
        onSuccess?.(data);
      } else {
        setEmailForm((prev) => ({
          ...prev,
          isSending: false,
          isConfigMissing: Boolean(data?.isConfigMissing),
          sendError: data?.error_ar || data?.error || t('فشل إرسال البريد الإلكتروني.', 'Failed to send email.'),
        }));
      }
    } catch (err: any) {
      setEmailForm((prev) => ({
        ...prev,
        isSending: false,
        sendError: err?.message || t('حدث خطأ في الاتصال بالخادم.', 'Server connection error.'),
      }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#111827] border border-white/15 rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl text-xs font-['Cairo'] relative max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">mark_email_read</span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {t('إرسال عقود العمل حسب المكتب عبر الإيميل', 'Send Office Contracts via Email')}
              </h3>
              <p className="text-[11px] text-amber-400 font-semibold">
                {t('موجه حصراً لمدير المكتب أو من ينوب عنه', 'Addressed exclusively to Office Manager or Acting Manager')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 flex items-center justify-center transition-colors"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>

        {emailForm.sendSuccess ? (
          <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto text-2xl">
              ✓
            </div>
            <h4 className="text-sm font-bold text-emerald-400">
              {t('تم إرسال البريد الإلكتروني بنجاح!', 'Email Sent Successfully!')}
            </h4>
            <p className="text-xs text-slate-300">
              {t(
                `تم إرسال عقود موظفي مكتب (${emailForm.officeName}) حصراً إلى (${activeRecipientName} - ${activeRecipientEmail}).`,
                `Contracts for (${emailForm.officeName}) sent exclusively to (${activeRecipientName} - ${activeRecipientEmail}).`
              )}
            </p>
            <button
              onClick={onClose}
              className="px-6 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs"
            >
              {t('إغلاق', 'Close')}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Office Selection (Per Office, excluding Main Office) */}
            <div className="space-y-1">
              <label className="text-slate-300 font-bold flex items-center justify-between">
                <span>{t('المكتب المستهدف:', 'Target Office:')}</span>
                <span className="text-[10px] text-sky-400 font-normal">
                  {t('المكتب الرئيسي يُطبع عبر الموارد البشرية', 'Main Office is printed by HR')}
                </span>
              </label>
              <select
                value={emailForm.officeName}
                onChange={(e) => initForOffice(e.target.value)}
                className="w-full bg-[#0a0c10] border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-bold focus:outline-none focus:border-amber-500/50"
              >
                {branchOfficesOnly.map((b) => (
                  <option key={b} value={b} className="bg-[#0a0c10] text-white">
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Exclusive Recipient Mode Toggle: Office Manager vs Acting/Deputy Manager */}
            <div className="space-y-2">
              <label className="text-slate-300 font-bold block">
                {t('توجيه الإيميل حصراً إلى:', 'Address Email Exclusively To:')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEmailForm((prev) => ({ ...prev, recipientMode: 'manager', sendError: '' }))}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    emailForm.recipientMode === 'manager'
                      ? isDark
                        ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                        : 'bg-amber-600 border-amber-600 text-white shadow-sm'
                      : isDark
                      ? 'bg-[#0a0c10] border-white/10 text-slate-400 hover:border-white/25'
                      : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">manage_accounts</span>
                  <span>{t('مدير المكتب حصراً', 'Office Manager')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEmailForm((prev) => ({ ...prev, recipientMode: 'deputy', sendError: '' }))}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    emailForm.recipientMode === 'deputy'
                      ? isDark
                        ? 'bg-teal-600/25 border-teal-500 text-teal-200'
                        : 'bg-teal-600 border-teal-600 text-white shadow-sm'
                      : isDark
                      ? 'bg-[#0a0c10] border-white/10 text-slate-400 hover:border-white/25'
                      : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">supervisor_account</span>
                  <span>{t('من ينوب عن مدير المكتب', 'Acting / Deputy Manager')}</span>
                </button>
              </div>
            </div>

            {emailForm.recipientMode === 'manager' && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-slate-300 font-bold flex items-center justify-between">
                    <span>{t('إيميل مدير المكتب:', 'Office Manager Email:')}</span>
                    <span className="text-[10px] text-teal-500 font-semibold">({emailForm.managerName})</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute right-3 top-2.5 text-slate-500 text-sm">
                      manage_accounts
                    </span>
                    <input
                      type="email"
                      value={emailForm.managerEmail}
                      onChange={(e) => setEmailForm((prev) => ({ ...prev, managerEmail: e.target.value }))}
                      className="w-full bg-[#0a0c10] border border-white/15 rounded-xl pr-9 pl-3 py-2 text-xs text-amber-300 font-mono focus:outline-none focus:border-amber-500/50"
                      placeholder="manager@vitasiraq.com"
                    />
                  </div>
                </div>

                {/* Option to also CC the Deputy / Acting Manager so both receive the email */}
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-teal-500">
                  <input
                    type="checkbox"
                    checked={emailForm.includeDeputyAsCc}
                    onChange={(e) => setEmailForm((prev) => ({ ...prev, includeDeputyAsCc: e.target.checked }))}
                    className="w-4 h-4 accent-teal-600 rounded"
                  />
                  <span>
                    {t(
                      'إضافة من ينوب عن مدير المكتب كـ CC (ليصل الإيميل لكليهما)',
                      'Add Acting / Deputy Manager as CC (send to both)'
                    )}
                  </span>
                </label>
              </div>
            )}

            {(emailForm.recipientMode === 'deputy' || emailForm.includeDeputyAsCc) && (
              <div className="space-y-2.5 p-3 rounded-2xl bg-teal-500/5 border border-teal-500/25">
                <div className="space-y-1">
                  <label className="text-teal-600 dark:text-teal-300 font-bold block">
                    {emailForm.recipientMode === 'deputy'
                      ? t('اختيار من ينوب عن مدير المكتب:', 'Select Acting / Deputy Manager:')
                      : t('اختيار نائب / بديل مدير المكتب (CC):', 'Select Acting / Deputy Manager (CC):')}
                  </label>
                  <select
                    value={emailForm.deputyEmpId}
                    onChange={(e) => {
                      const emp = modalOfficeEmps.find((x: any) => String(x.id) === e.target.value);
                      setEmailForm((prev) => ({
                        ...prev,
                        deputyEmpId: e.target.value,
                        deputyName: emp ? emp.fullName || emp.full_name_ar || emp.fullNameEn : '',
                        deputyEmail: emp ? getCleanEmployeeEmail(emp) : '',
                      }));
                    }}
                    className="w-full bg-[#0a0c10] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500/50"
                  >
                    <option value="">
                      {t(
                        `-- اختر موظفاً من مكتب ${emailForm.officeName} (${modalOfficeEmps.length}) --`,
                        `-- Select staff from ${emailForm.officeName} (${modalOfficeEmps.length}) --`
                      )}
                    </option>
                    {modalOfficeEmps.map((emp: any) => {
                      const empMail = getCleanEmployeeEmail(emp);
                      const empName = isEn ? emp.fullNameEn || emp.fullName : emp.fullName || emp.full_name_ar;
                      const empPos = emp.position_ar || emp.position || emp.jobTitle || '';
                      return (
                        <option key={emp.id} value={String(emp.id)}>
                          {empName}
                          {empPos ? ` — ${empPos}` : ''}
                          {empMail ? ` (${empMail})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-300 font-bold">
                    {t('إيميل من ينوب عن مدير المكتب:', 'Acting / Deputy Manager Email:')}
                  </label>
                  <input
                    type="email"
                    value={emailForm.deputyEmail}
                    onChange={(e) => setEmailForm((prev) => ({ ...prev, deputyEmail: e.target.value }))}
                    className="w-full bg-[#0a0c10] border border-white/15 rounded-xl px-3 py-2 text-xs text-teal-300 font-mono focus:outline-none focus:border-teal-500/50"
                    placeholder={
                      emailForm.deputyEmpId && !emailForm.deputyEmail
                        ? t('لا يوجد إيميل في البروفايل — أدخله يدوياً', 'No email in profile — enter manually')
                        : 'acting.manager@vitasiraq.com'
                    }
                  />
                </div>
              </div>
            )}

            {/* Optional CC */}
            <div className="space-y-1">
              <label className="text-slate-300 font-bold">
                {t('نسخة إضافية اختيارية (CC):', 'Optional CC:')}
              </label>
              <input
                type="text"
                value={emailForm.additionalEmails}
                onChange={(e) => setEmailForm((prev) => ({ ...prev, additionalEmails: e.target.value }))}
                className="w-full bg-[#0a0c10] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-300 font-mono focus:outline-none focus:border-amber-500/50"
                placeholder={t('اختياري — يُترك فارغاً للإرسال الحصري', 'Optional — leave blank for exclusive delivery')}
              />
            </div>

            {/* Email Subject */}
            <div className="space-y-1">
              <label className="text-slate-300 font-bold">{t('عنوان الرسالة (Subject):', 'Subject:')}</label>
              <input
                type="text"
                value={emailForm.subject}
                onChange={(e) => setEmailForm((prev) => ({ ...prev, subject: e.target.value }))}
                className="w-full bg-[#0a0c10] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500/50"
              />
            </div>

            {/* Email Body */}
            <div className="space-y-1">
              <label className="text-slate-300 font-bold">
                {t('نص الرسالة (Message Body):', 'Message Body:')}
              </label>
              <textarea
                rows={3}
                value={emailForm.body}
                onChange={(e) => setEmailForm((prev) => ({ ...prev, body: e.target.value }))}
                className="w-full bg-[#0a0c10] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500/50 resize-none"
              />
            </div>

            {/* Summary Badge */}
            <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2 text-white font-medium">
                <span className="material-symbols-outlined text-base">description</span>
                <span>
                  {t('عقود موظفي مكتب:', 'Office Contracts:')} {emailForm.officeName}
                </span>
              </div>
              <span className="font-mono font-bold text-teal-400">
                ({modalOfficeEmps.length} {t('عقد موظف', 'contracts')})
              </span>
            </div>

            {emailForm.sendError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] space-y-2">
                <p className="font-semibold">{emailForm.sendError}</p>
                {emailForm.isConfigMissing && activeRecipientEmail && (
                  <a
                    href={`mailto:${encodeURIComponent(activeRecipientEmail)}?${
                      combinedCcString ? `cc=${encodeURIComponent(combinedCcString)}&` : ''
                    }subject=${encodeURIComponent(emailForm.subject)}&body=${encodeURIComponent(emailForm.body)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px]"
                  >
                    <span className="material-symbols-outlined text-sm">open_in_new</span>
                    <span>{t('فتح في برنامج البريد (Outlook / Mailto)', 'Open in Email Client (Outlook / Mailto)')}</span>
                  </a>
                )}
              </div>
            )}

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-300 font-bold text-xs"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={emailForm.isSending}
                onClick={handleSendContractsEmail}
                className="px-6 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-lg flex items-center gap-1.5 disabled:opacity-50"
              >
                {emailForm.isSending ? (
                  <>
                    <span className="animate-spin text-sm">⏳</span>
                    <span>{t('جاري الإرسال...', 'Sending...')}</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">send</span>
                    <span>{t('إرسال البريد الإلكتروني الآن', 'Send Email Now')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
