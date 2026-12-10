import React, { useEffect, useMemo, useState } from 'react';
import { useEmployeeContext } from '../context/EmployeeContext';
import {
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  Receipt,
  TrendingDown,
  Wallet,
  FileSpreadsheet,
} from 'lucide-react';

interface EmployeeLoansProps {
  employee: any;
  onLogout?: () => void;
}

interface LoanHeader {
  id: number | string;
  badgeNo: string;
  loanNumber: string;
  loanType: string;
  principalAmount: number;
  totalAmount: number;
  monthlyInstallment: number;
  totalInstallments: number;
  startDate: string;
  currency: string;
  status: string;
  notes?: string;
}

interface LoanInstallmentRow {
  id: string | number;
  loanNumber: string;
  installmentNumber: number;
  dueDate: string;
  paymentDate: string;
  amount: number;
  principal: number;
  interest: number;
  remainingBalance: number | null;
  status: 'paid' | 'upcoming' | 'overdue';
  receiptNumber?: string;
  transactionId?: string;
}

const fmtIqd = (n: number) =>
  Math.round(Number(n) || 0).toLocaleString('en-US');

const normBadge = (v?: string) => String(v || '').trim().toUpperCase();

export const EmployeeLoans: React.FC<EmployeeLoansProps> = ({ employee }) => {
  const { theme, language } = useEmployeeContext();
  const isDark = theme === 'dark';
  const isEn = language === 'en';
  const t = (ar: string, en: string) => (isEn ? en : ar);

  const badgeNo = String(employee?.badgeNo || employee?.badge_no || employee?.employeeId || employee?.employee_id || '').trim();
  const employeeId = String(employee?.employeeId || employee?.employee_id || employee?.id || '').trim();

  const [loans, setLoans] = useState<LoanHeader[]>([]);
  const [installments, setInstallments] = useState<LoanInstallmentRow[]>([]);
  const [selectedLoanNumber, setSelectedLoanNumber] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'remaining'>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchLoanData = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams();
      if (badgeNo) qs.set('badgeNo', badgeNo);
      if (employeeId) qs.set('employeeId', employeeId);

      const res = await fetch(`/api/employee-loans?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));

      const apiLoans: LoanHeader[] = Array.isArray(data?.loans) ? data.loans : [];
      const apiInstallments: LoanInstallmentRow[] = Array.isArray(data?.installments)
        ? data.installments.map((r: any) => ({
            id: r.id,
            loanNumber: r.loanNumber || 'LOAN-1',
            installmentNumber: Number(r.installmentNumber || 1),
            dueDate: r.dueDate || '',
            paymentDate: r.paymentDate || '',
            amount: Number(r.amount || 0),
            principal: Number(r.principal || 0),
            interest: Number(r.interest || 0),
            remainingBalance: r.remainingBalance !== null && r.remainingBalance !== undefined ? Number(r.remainingBalance) : null,
            status: (r.status === 'upcoming' || r.status === 'overdue' ? r.status : 'paid') as 'paid' | 'upcoming' | 'overdue',
            receiptNumber: r.receiptNumber || '',
            transactionId: r.transactionId || '',
          }))
        : [];

      const payrollDeductions: Array<{ id: any; month: string; amount: number; date: string }> =
        Array.isArray(data?.payrollDeductions) ? data.payrollDeductions : [];

      // Also check any locally cached loan payments synced for this badge
      const mergedInstallments: LoanInstallmentRow[] = [...apiInstallments];
      const existingKeys = new Set(
        mergedInstallments.map((r) => `${r.loanNumber}:${r.installmentNumber}:${r.paymentDate}`)
      );

      try {
        const rawLocal = localStorage.getItem('vitas_loan_payments_rows');
        if (rawLocal && badgeNo) {
          const parsed = JSON.parse(rawLocal);
          if (Array.isArray(parsed)) {
            const myBadge = normBadge(badgeNo);
            parsed.forEach((p: any, idx: number) => {
              if (normBadge(p.badgeNo || p.badge_no) === myBadge) {
                const ln = String(p.loanNumber || 'LOAN-1');
                const instNo = Number(p.installmentNumber || idx + 1);
                const pDate = String(p.paymentDate || '');
                const key = `${ln}:${instNo}:${pDate}`;
                if (!existingKeys.has(key)) {
                  existingKeys.add(key);
                  mergedInstallments.push({
                    id: `local-${ln}-${instNo}-${idx}`,
                    loanNumber: ln,
                    installmentNumber: instNo,
                    dueDate: String(p.dueDate || pDate),
                    paymentDate: pDate,
                    amount: Number(p.allocatedPayment || p.amount || 0),
                    principal: Number(p.principal || 0),
                    interest: Number(p.interest || 0),
                    remainingBalance: null,
                    status: 'paid',
                    receiptNumber: String(p.receiptNumber || ''),
                    transactionId: String(p.transactionId || ''),
                  });
                }
              }
            });
          }
        }
      } catch {}

      // If no installments yet, surface finalized payroll loan deductions as recorded payments
      if (mergedInstallments.length === 0 && payrollDeductions.length > 0) {
        payrollDeductions.forEach((pd, idx) => {
          mergedInstallments.push({
            id: `pay-${pd.id || idx}`,
            loanNumber: 'PAYROLL-LOAN',
            installmentNumber: idx + 1,
            dueDate: pd.month || '',
            paymentDate: pd.month || String(pd.date || '').slice(0, 10),
            amount: Number(pd.amount || 0),
            principal: Number(pd.amount || 0),
            interest: 0,
            remainingBalance: null,
            status: 'paid',
          });
        });
      }

      // Build loan headers for any loanNumber present in installments that doesn't yet have a header
      const loansByNumber = new Map<string, LoanHeader>();
      apiLoans.forEach((l) => loansByNumber.set(l.loanNumber, l));
      mergedInstallments.forEach((inst) => {
        if (!loansByNumber.has(inst.loanNumber)) {
          const group = mergedInstallments.filter((x) => x.loanNumber === inst.loanNumber);
          const sumAmt = group.reduce((s, x) => s + x.amount, 0);
          const lastInst = group[group.length - 1];
          const totalEst = lastInst?.remainingBalance !== null && lastInst?.remainingBalance !== undefined
            ? sumAmt + lastInst.remainingBalance
            : sumAmt;
          loansByNumber.set(inst.loanNumber, {
            id: inst.loanNumber,
            badgeNo,
            loanNumber: inst.loanNumber,
            loanType: t('سلفة / قرض موظف', 'Employee Loan / Advance'),
            principalAmount: totalEst,
            totalAmount: totalEst,
            monthlyInstallment: group[0]?.amount || 0,
            totalInstallments: group.length,
            startDate: group[0]?.paymentDate || group[0]?.dueDate || '',
            currency: 'IQD',
            status: lastInst?.remainingBalance === 0 ? 'paid' : 'active',
          });
        }
      });

      const finalLoans = Array.from(loansByNumber.values());
      mergedInstallments.sort((a, b) => a.installmentNumber - b.installmentNumber);

      setLoans(finalLoans);
      setInstallments(mergedInstallments);
      if (finalLoans.length > 0) {
        setSelectedLoanNumber((prev) =>
          prev && finalLoans.some((l) => l.loanNumber === prev) ? prev : finalLoans[0].loanNumber
        );
      } else {
        setSelectedLoanNumber('');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || t('تعذر تحميل جدول السلفة', 'Could not load loan schedule'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchLoanData();
  }, [badgeNo, employeeId]);

  const activeLoan = useMemo(
    () => loans.find((l) => l.loanNumber === selectedLoanNumber) || loans[0] || null,
    [loans, selectedLoanNumber]
  );

  // Build normalized installment rows with accurate cumulative remaining balance
  const loanSchedule = useMemo(() => {
    if (!activeLoan) return [];
    const rows = installments
      .filter((r) => r.loanNumber === activeLoan.loanNumber)
      .sort((a, b) => a.installmentNumber - b.installmentNumber);

    const totalBase = activeLoan.totalAmount || activeLoan.principalAmount || rows.reduce((s, r) => s + r.amount, 0);
    let runningPaid = 0;

    return rows.map((r) => {
      if (r.status === 'paid') runningPaid += r.amount;
      const computedRemaining =
        r.remainingBalance !== null && r.remainingBalance !== undefined
          ? Math.max(0, r.remainingBalance)
          : Math.max(0, totalBase - runningPaid);
      return {
        ...r,
        displayRemaining: computedRemaining,
      };
    });
  }, [activeLoan, installments]);

  const summary = useMemo(() => {
    if (!activeLoan) {
      return {
        totalLoan: 0,
        totalPaid: 0,
        remaining: 0,
        paidCount: 0,
        totalCount: 0,
        progressPct: 0,
        monthlyInstallment: 0,
        nextDueDate: '—',
      };
    }

    const paidRows = loanSchedule.filter((r) => r.status === 'paid');
    const upcomingRows = loanSchedule.filter((r) => r.status !== 'paid');
    const totalPaid = paidRows.reduce((s, r) => s + r.amount, 0);
    const totalLoan = Math.max(activeLoan.totalAmount || activeLoan.principalAmount || 0, totalPaid);

    const lastPaid = paidRows[paidRows.length - 1];
    const remaining =
      lastPaid && lastPaid.remainingBalance !== null && lastPaid.remainingBalance !== undefined
        ? Math.max(0, lastPaid.remainingBalance)
        : Math.max(0, totalLoan - totalPaid);

    const effectiveTotal = Math.max(totalLoan, totalPaid + remaining);
    const progressPct = effectiveTotal > 0 ? Math.min(100, Math.round((totalPaid / effectiveTotal) * 100)) : 0;

    return {
      totalLoan: effectiveTotal,
      totalPaid,
      remaining,
      paidCount: paidRows.length,
      totalCount: Math.max(activeLoan.totalInstallments || 0, loanSchedule.length),
      progressPct,
      monthlyInstallment: activeLoan.monthlyInstallment || paidRows[paidRows.length - 1]?.amount || 0,
      nextDueDate: upcomingRows[0]?.dueDate || (remaining === 0 ? t('مسدد بالكامل', 'Paid in Full') : '—'),
    };
  }, [activeLoan, loanSchedule, isEn]);

  const filteredSchedule = useMemo(() => {
    if (statusFilter === 'paid') return loanSchedule.filter((r) => r.status === 'paid');
    if (statusFilter === 'remaining') return loanSchedule.filter((r) => r.status !== 'paid');
    return loanSchedule;
  }, [loanSchedule, statusFilter]);

  return (
    <div className="p-3.5 pb-20 space-y-4 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
            isDark ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-teal-50 text-teal-700 border border-teal-200'
          }`}>
            <Banknote className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className={`text-base font-black truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {t('جدول السلفة والقرض', 'Loan & Advance Schedule')}
            </h2>
            <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {t('تواريخ سداد الدفعات والرصيد المتبقي من القرض', 'Installment repayment dates & remaining loan balance')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchLoanData()}
          disabled={isLoading}
          title={t('تحديث البيانات', 'Refresh')}
          className={`p-2 rounded-xl border transition-all cursor-pointer active:scale-95 ${
            isDark
              ? 'bg-slate-800 border-slate-700 text-teal-400 hover:bg-slate-700'
              : 'bg-white border-slate-200 text-teal-700 hover:bg-slate-50 shadow-2xs'
          }`}
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Multi-Loan Tabs (if employee has multiple loans) */}
      {loans.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {loans.map((ln) => {
            const active = ln.loanNumber === activeLoan?.loanNumber;
            return (
              <button
                key={ln.loanNumber}
                type="button"
                onClick={() => setSelectedLoanNumber(ln.loanNumber)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-teal-600 border-teal-500 text-white shadow-sm'
                    : isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-300 hover:border-teal-500/50'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t('قرض رقم', 'Loan #')} {ln.loanNumber}
              </button>
            );
          })}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isLoading ? (
        <div className={`p-8 rounded-2xl border text-center space-y-2 ${
          isDark ? 'bg-slate-900/70 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
        }`}>
          <RefreshCw className="w-6 h-6 mx-auto animate-spin text-teal-500" />
          <p className="text-xs font-semibold">{t('جاري تحميل جدول السلفة...', 'Loading loan schedule...')}</p>
        </div>
      ) : !activeLoan ? (
        <div className={`p-8 rounded-2xl border text-center space-y-2.5 ${
          isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${
            isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-emerald-50 text-emerald-600'
          }`}>
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {t('لا توجد سلف أو قروض نشطة حالياً', 'No Active Loans or Advances')}
          </h3>
          <p className={`text-xs max-w-xs mx-auto leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {t(
              'حسابك خالٍ من أي التزامات قروض حالياً. ستظهر هنا تفاصيل جدول الأقساط وتواريخ السداد والرصيد المتبقي تلقائياً عند تسجيل أي سلفة أو دفعة على رقم البادج الخاص بك.',
              'Your account currently has no active loan obligations. Once any advance or installment is recorded under your Badge No, the full repayment table will appear here automatically.'
            )}
          </p>
        </div>
      ) : (
        <>
          {/* Hero Summary Card */}
          <div className={`p-4 rounded-2xl border shadow-sm space-y-3.5 ${
            isDark
              ? 'bg-gradient-to-br from-[#0f172a] via-[#0b1324] to-[#102033] border-teal-500/30 text-white'
              : 'bg-gradient-to-br from-white via-slate-50 to-teal-50/40 border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-bold ${
                  isDark ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-100 text-teal-800'
                }`}>
                  #{activeLoan.loanNumber}
                </span>
                <span className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  {activeLoan.loanType}
                </span>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                summary.remaining === 0
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
              }`}>
                {summary.remaining === 0 ? t('مسدد بالكامل', 'Paid in Full') : t('قيد السداد', 'Active Repayment')}
              </span>
            </div>

            {/* 3 Core Balances */}
            <div className="grid grid-cols-3 gap-2">
              <div className={`p-2.5 rounded-xl border ${
                isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200'
              }`}>
                <p className={`text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {t('إجمالي القرض', 'Total Loan')}
                </p>
                <p className={`text-xs sm:text-sm font-black font-mono mt-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {fmtIqd(summary.totalLoan)}
                </p>
                <p className="text-[9px] text-slate-400 font-mono">{activeLoan.currency}</p>
              </div>

              <div className={`p-2.5 rounded-xl border ${
                isDark ? 'bg-emerald-950/30 border-emerald-500/30' : 'bg-emerald-50/70 border-emerald-200'
              }`}>
                <p className={`text-[10px] font-semibold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {t('إجمالي المسدد', 'Total Paid')}
                </p>
                <p className={`text-xs sm:text-sm font-black font-mono mt-0.5 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                  {fmtIqd(summary.totalPaid)}
                </p>
                <p className="text-[9px] text-emerald-600/70 dark:text-emerald-400/70 font-mono">{activeLoan.currency}</p>
              </div>

              <div className={`p-2.5 rounded-xl border ${
                isDark ? 'bg-amber-950/30 border-amber-500/30' : 'bg-amber-50/80 border-amber-200'
              }`}>
                <p className={`text-[10px] font-semibold ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>
                  {t('المتبقي من القرض', 'Remaining')}
                </p>
                <p className={`text-xs sm:text-sm font-black font-mono mt-0.5 ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                  {fmtIqd(summary.remaining)}
                </p>
                <p className="text-[9px] text-amber-700/70 dark:text-amber-400/70 font-mono">{activeLoan.currency}</p>
              </div>
            </div>

            {/* Repayment Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                  {t('نسبة السداد', 'Repayment Progress')} ({summary.paidCount} / {summary.totalCount} {t('دفعة', 'installments')})
                </span>
                <span className="font-mono text-teal-600 dark:text-teal-400">{summary.progressPct}%</span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500"
                  style={{ width: `${summary.progressPct}%` }}
                />
              </div>
            </div>

            {/* Secondary Info Row */}
            <div className={`pt-2.5 border-t grid grid-cols-2 gap-2 text-[11px] ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <div className="flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{t('القسط الشهري:', 'Monthly:')}</span>
                <span className="font-mono font-bold">{fmtIqd(summary.monthlyInstallment)}</span>
              </div>
              <div className="flex items-center gap-1.5 justify-end">
                <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{t('القسط القادم:', 'Next Due:')}</span>
                <span className="font-mono font-bold">{summary.nextDueDate}</span>
              </div>
            </div>
          </div>

          {/* Installments Table Card */}
          <div className={`rounded-2xl border overflow-hidden shadow-sm ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            {/* Table Header & Filter Pills */}
            <div className={`px-3.5 py-3 border-b flex items-center justify-between gap-2 flex-wrap ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50/80'
            }`}>
              <div className="flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h3 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {t('جدول الدفعات وتواريخ السداد', 'Repayment Schedule & Remaining Balance')}
                </h3>
              </div>

              <div className="flex items-center gap-1">
                {(['all', 'paid', 'remaining'] as const).map((f) => {
                  const active = statusFilter === f;
                  const label =
                    f === 'all'
                      ? t('الكل', 'All')
                      : f === 'paid'
                      ? t('المسددة', 'Paid')
                      : t('المتبقية', 'Remaining');
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setStatusFilter(f)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-teal-600 text-white'
                          : isDark
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Responsive Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className={isDark ? 'bg-slate-800/80 text-slate-300' : 'bg-slate-100 text-slate-700'}>
                    <th className="py-2.5 px-2.5 text-center font-bold whitespace-nowrap">#</th>
                    <th className="py-2.5 px-2.5 text-start font-bold whitespace-nowrap">{t('تاريخ الاستحقاق', 'Due Date')}</th>
                    <th className="py-2.5 px-2.5 text-start font-bold whitespace-nowrap">{t('تاريخ السداد', 'Paid Date')}</th>
                    <th className="py-2.5 px-2.5 text-end font-bold whitespace-nowrap">{t('مبلغ الدفعة', 'Installment')}</th>
                    <th className="py-2.5 px-2.5 text-end font-bold whitespace-nowrap">{t('المتبقي من القرض', 'Remaining')}</th>
                    <th className="py-2.5 px-2.5 text-center font-bold whitespace-nowrap">{t('الحالة', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                  {filteredSchedule.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-xs text-slate-400">
                        {t('لا توجد دفعات ضمن هذا الفلتر', 'No installments match this filter')}
                      </td>
                    </tr>
                  ) : (
                    filteredSchedule.map((row) => {
                      const isPaid = row.status === 'paid';
                      const isOverdue = row.status === 'overdue';
                      return (
                        <tr
                          key={row.id}
                          className={`transition-colors ${
                            isDark ? 'hover:bg-slate-800/40' : 'hover:bg-teal-50/40'
                          }`}
                        >
                          <td className="py-2.5 px-2.5 text-center font-mono font-bold text-teal-600 dark:text-teal-400">
                            {row.installmentNumber}
                          </td>
                          <td className={`py-2.5 px-2.5 font-mono whitespace-nowrap ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                            {row.dueDate || '—'}
                          </td>
                          <td className={`py-2.5 px-2.5 font-mono whitespace-nowrap ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                            <div>{row.paymentDate || '—'}</div>
                            {row.receiptNumber && (
                              <div className="text-[9px] text-slate-400 flex items-center gap-0.5">
                                <Receipt className="w-2.5 h-2.5" />
                                #{row.receiptNumber}
                              </div>
                            )}
                          </td>
                          <td className={`py-2.5 px-2.5 text-end font-mono font-bold whitespace-nowrap ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}>
                            {fmtIqd(row.amount)}
                          </td>
                          <td className={`py-2.5 px-2.5 text-end font-mono font-bold whitespace-nowrap ${
                            row.displayRemaining === 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isDark
                              ? 'text-amber-400'
                              : 'text-amber-700'
                          }`}>
                            {fmtIqd(row.displayRemaining)}
                          </td>
                          <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                {t('مسددة', 'Paid')}
                              </span>
                            ) : isOverdue ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                                <AlertCircle className="w-3 h-3" />
                                {t('متأخرة', 'Overdue')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                <Clock className="w-3 h-3" />
                                {t('قادمة', 'Upcoming')}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
