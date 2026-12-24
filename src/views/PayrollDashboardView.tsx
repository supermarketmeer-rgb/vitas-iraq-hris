import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  Users,
  TrendingDown,
  ShieldCheck,
  Landmark,
  Award,
  CreditCard,
  Building2,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  Receipt,
  Calculator,
  FileSpreadsheet,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { filterIraqEmployees } from '../utils/lebanonHelper';
import {
  calculateCombinedPayrollTaxAndSecurity,
  getDefaultLegalSettings,
  getDefaultTaxBrackets,
  resolveEmployeeTaxRegion,
} from '../utils/iraqPayrollTaxEngine';

export const PayrollDashboardView: React.FC = () => {
  const { employees, theme, language, setActiveModuleId } = useApp();
  const isDark = theme === 'dark';
  const isAr = language === 'ar';
  const t = (ar: string, en: string) => (isAr ? ar : en);

  const [appSettings, setAppSettings] = useState<Record<string, string>>({});
  const [adjustments, setAdjustments] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(true);

  const { cycleStartStr, cycleEndStr } = useMemo(() => {
    const startDay = Math.max(1, Math.min(28, Number(appSettings['timesheet_cycle_start_day'] || 21) || 21));
    const endDay = Math.max(1, Math.min(31, Number(appSettings['timesheet_cycle_end_day'] || 20) || 20));
    const now = new Date();
    let endYear = now.getFullYear();
    let endMonth = now.getMonth() + 1;
    if (startDay > endDay && now.getDate() >= startDay) {
      endMonth += 1;
      if (endMonth > 12) {
        endMonth = 1;
        endYear += 1;
      }
    }
    const startDate =
      startDay > endDay
        ? new Date(endYear, endMonth - 2, startDay)
        : new Date(endYear, endMonth - 1, startDay);
    const lastDayOfEndMonth = new Date(endYear, endMonth, 0).getDate();
    const endDate = new Date(endYear, endMonth - 1, Math.min(endDay, lastDayOfEndMonth));
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { cycleStartStr: fmt(startDate), cycleEndStr: fmt(endDate) };
  }, [appSettings]);

  const loadLivePayrollContext = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/settings/app');
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object') setAppSettings(data);
      }
    } catch {}
    try {
      const saved = localStorage.getItem('vitas_payroll_manual_adjustments');
      if (saved) setAdjustments(JSON.parse(saved) || {});
    } catch {}
    setIsLoading(false);
  };

  useEffect(() => {
    void loadLivePayrollContext();
    const onAdjUpdate = () => {
      try {
        const saved = localStorage.getItem('vitas_payroll_manual_adjustments');
        if (saved) setAdjustments(JSON.parse(saved) || {});
      } catch {}
    };
    window.addEventListener('vitas_payroll_adjustments_updated', onAdjUpdate);
    window.addEventListener('storage', onAdjUpdate);
    return () => {
      window.removeEventListener('vitas_payroll_adjustments_updated', onAdjUpdate);
      window.removeEventListener('storage', onAdjUpdate);
    };
  }, []);

  const metrics = useMemo(() => {
    const iraqActive = filterIraqEmployees(employees || []).filter((e: any) => {
      const st = String(e.status || 'Active').toLowerCase().trim();
      return !st.includes('terminat') && !st.includes('resign') && !st.includes('inactive') && !st.includes('مفصول') && !st.includes('مستقيل');
    });

    const fxRate = parseFloat(appSettings['usd_to_iqd_rate'] || '1310') || 1310;
    const insuranceDefault = parseFloat(appSettings['insurance_deduction_default'] || '10700') || 10700;
    const legalSettings = getDefaultLegalSettings();
    const taxBrackets = getDefaultTaxBrackets();

    let totalBasic = 0;
    let totalAllowances = 0;
    let totalGross = 0;
    let totalIncomeTax = 0;
    let totalEmployeeSS = 0;
    let totalEmployerSS = 0;
    let totalInsurance = 0;
    let totalLoanPayments = 0;
    let totalOtherDeductions = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    let totalIncentives = 0;
    let totalTransportation = 0;
    let totalBonus = 0;

    let taxableCount = 0;
    let kurdistanCount = 0;
    let federalCount = 0;
    let activeLoanCount = 0;
    let activeIncentiveCount = 0;
    let missingBankCount = 0;
    let missingSsNoCount = 0;
    let zeroSalaryCount = 0;

    const branchTotals = new Map<string, { name: string; count: number; gross: number; net: number }>();

    for (const emp of iraqActive as any[]) {
      const empId = String(emp.id);
      const adj = adjustments[empId] || {};

      const rawBasic = Number(emp.basic_salary ?? emp.base_salary ?? emp.baseSalary ?? 0);
      const basic = rawBasic > 0 && rawBasic < 20000 ? Math.round(rawBasic * fxRate) : rawBasic;
      if (basic <= 0) zeroSalaryCount++;

      const bankAcc = String(emp.bank_account || emp.bankAccount || emp.iban || '').trim();
      if (!bankAcc) missingBankCount++;

      const ssNo = String(emp.ss_number || emp.social_security_no || emp.socialSecurityNumber || '').trim();
      if (!ssNo) missingSsNoCount++;

      const fixedInc = Number(emp.incentivesFixed ?? emp.fixed_incentives ?? 0);
      const monthlyInc = adj.incentives !== undefined ? Number(adj.incentives) : Number(emp.incentives ?? 0);
      const incentives = adj.incentivesOverride !== undefined ? Number(adj.incentivesOverride) : fixedInc + monthlyInc;

      const fixedTrans = Number(emp.transportationFixed ?? emp.transportation_fixed ?? 0);
      const monthlyTrans = adj.transportation !== undefined ? Number(adj.transportation) : 0;
      const transportation = adj.transportationOverride !== undefined ? Number(adj.transportationOverride) : fixedTrans + monthlyTrans;

      const fixedBonus = Number(emp.fixedBonus ?? emp.fixed_bonus ?? 0);
      const monthlyBonus = adj.bonus !== undefined ? Number(adj.bonus) : (Number(adj.bonusExtra) || 0);
      const bonus = adj.bonusOverride !== undefined ? Number(adj.bonusOverride) : fixedBonus + monthlyBonus;

      const phone = Number(emp.phoneAllowance ?? emp.phone_allowance ?? 0);
      const cert = Number(emp.certificateAllowance ?? emp.certificate_allowance ?? 0);
      const overtime = Number(adj.overtime ?? 0);
      const earnedLeave = Number(adj.earnedLeave ?? emp.earned_leave ?? 0);

      // Children count for tax
      let rawChildren: any[] = [];
      if (Array.isArray(emp.childrenList)) rawChildren = emp.childrenList;
      else if (typeof emp.children_json === 'string') {
        try { rawChildren = JSON.parse(emp.children_json); } catch {}
      } else if (typeof emp.children_details === 'string') {
        try { rawChildren = JSON.parse(emp.children_details); } catch {}
      }
      const validChildrenCount = rawChildren.length || Number(emp.children_count ?? 0);

      const spouseWorksHere = Boolean(
        emp.spouseEmployedHere === true ||
        emp.spouse_employed_here === true ||
        String(emp.spouse_employed_here) === '1'
      );

      const region = resolveEmployeeTaxRegion(emp);
      if (region === 'KURDISTAN') kurdistanCount++;
      else federalCount++;

      const calc = calculateCombinedPayrollTaxAndSecurity(
        {
          id: emp.id,
          name: emp.full_name_en || emp.full_name_ar || 'Employee',
          basic_salary: basic,
          gender: String(emp.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male',
          marital_status: emp.marital_status || emp.maritalStatus || 'single',
          spouse_has_income: spouseWorksHere,
          children_count: validChildrenCount,
          region,
          allowances: {
            transport: transportation,
            phone,
            cert,
            incentives,
            bonus,
            overtime,
            earned_leave: earnedLeave,
          },
        },
        legalSettings,
        taxBrackets
      );

      const empSS = Math.round(calc.social_security.employee_insurance || 0);
      const employerSS = Math.round(calc.social_security.employer_insurance || 0);
      const tax = Math.round(calc.income_tax.monthly_tax || 0);
      if (tax > 0) taxableCount++;

      const isInsExempt = Boolean(emp.insurance_exempt || emp.insuranceExempt);
      const insurance = isInsExempt ? 0 : insuranceDefault;

      const loanPayment = adj.loanPayment !== undefined
        ? Number(adj.loanPayment)
        : (adj.loan_payment !== undefined ? Number(adj.loan_payment) : Number(emp.loan_payment ?? 0));
      if (loanPayment > 0) activeLoanCount++;
      if (incentives > 0 || transportation > 0 || bonus > 0) activeIncentiveCount++;

      const otherDed = Number(adj.otherDeductions ?? adj.other_deductions ?? 0);
      const allowancesSum = phone + cert + transportation + bonus + overtime + incentives + earnedLeave;
      const gross = basic + allowancesSum;
      const dedSum = empSS + tax + insurance + loanPayment + otherDed;
      const net = Math.max(0, gross - dedSum);

      totalBasic += basic;
      totalAllowances += allowancesSum;
      totalGross += gross;
      totalIncomeTax += tax;
      totalEmployeeSS += empSS;
      totalEmployerSS += employerSS;
      totalInsurance += insurance;
      totalLoanPayments += loanPayment;
      totalOtherDeductions += otherDed;
      totalDeductions += dedSum;
      totalNet += net;
      totalIncentives += incentives;
      totalTransportation += transportation;
      totalBonus += bonus;

      const brName = String(emp.branch_en || emp.branch || 'Main Office').trim();
      const bEntry = branchTotals.get(brName) || { name: brName, count: 0, gross: 0, net: 0 };
      bEntry.count++;
      bEntry.gross += gross;
      bEntry.net += net;
      branchTotals.set(brName, bEntry);
    }

    const topBranches = Array.from(branchTotals.values())
      .sort((a, b) => b.net - a.net);

    return {
      staffCount: iraqActive.length,
      fxRate,
      totalBasic,
      totalAllowances,
      totalGross,
      totalIncomeTax,
      totalEmployeeSS,
      totalEmployerSS,
      totalSsRemittance: totalEmployeeSS + totalEmployerSS,
      totalInsurance,
      totalLoanPayments,
      totalOtherDeductions,
      totalDeductions,
      totalNet,
      totalCompanyCost: totalGross + totalEmployerSS,
      totalIncentives,
      totalTransportation,
      totalBonus,
      taxableCount,
      exemptCount: Math.max(0, iraqActive.length - taxableCount),
      kurdistanCount,
      federalCount,
      activeLoanCount,
      activeIncentiveCount,
      missingBankCount,
      missingSsNoCount,
      zeroSalaryCount,
      topBranches,
      branchCount: branchTotals.size,
    };
  }, [employees, appSettings, adjustments]);

  const fmtIqd = (n: number) => Math.round(n || 0).toLocaleString('en-US');
  const fmtUsd = (iqd: number) => Math.round((iqd || 0) / (metrics.fxRate || 1310)).toLocaleString('en-US');

  const cardBg = isDark
    ? 'bg-[#111827] border-white/10 text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="w-full space-y-5 animate-in fade-in duration-300">
      {/* 1. Executive Payroll Hero Banner */}
      <div
        className={`rounded-3xl border p-5 sm:p-6 shadow-xl ${
          isDark
            ? 'bg-gradient-to-br from-[#0f172a] via-[#111827] to-[#0c1f24] border-teal-500/25 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-md'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center shadow-lg shadow-teal-600/30 shrink-0">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className={`text-lg sm:text-xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {t('لوحة تحكم ومؤشرات البيرول', 'Payroll & Compensation Command Dashboard')}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-500/15 text-teal-600 dark:text-teal-300 border border-teal-500/30 font-mono">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{cycleStartStr} → {cycleEndStr}</span>
                </span>
              </div>
              <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {t(
                  `ملخص حي لمسير رواتب العراق (${metrics.staffCount} موظفاً في ${metrics.branchCount} فرعاً) • سعر الصرف المعتمد: 1 USD = ${fmtIqd(metrics.fxRate)} IQD`,
                  `Live Iraq Payroll Summary (${metrics.staffCount} staff across ${metrics.branchCount} branches) • FX Rate: 1 USD = ${fmtIqd(metrics.fxRate)} IQD`
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadLivePayrollContext()}
            disabled={isLoading}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              isDark
                ? 'bg-slate-800/80 border-white/10 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{t('تحديث المؤشرات', 'Refresh KPIs')}</span>
          </button>
        </div>

        {/* Quick Navigation Bar for Payroll Officer */}
        <div className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <button
            type="button"
            onClick={() => setActiveModuleId('payroll-mgmt')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 shadow-md cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t('فتح مسير الرواتب (Payroll Register)', 'Open Payroll Register')}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveModuleId('payroll-incentives-module')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm cursor-pointer"
          >
            <Award className="w-4 h-4" />
            <span>{t('محرك الحوافز (Incentives)', 'Incentives Engine')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModuleId('payroll-incentives-payments')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-sm cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>{t('جدول الدفعات (Loan Payments)', 'Loan Payments')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModuleId('payroll-social-tax-engine')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              isDark ? 'bg-slate-800 border-white/10 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <Calculator className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>{t('محرك الضمان والضريبة', 'Tax & SS Engine')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModuleId('payroll-payslip')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              isDark ? 'bg-slate-800 border-white/10 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t('قسائم الرواتب', 'Payslips')}</span>
          </button>
        </div>
      </div>

      {/* 2. Primary Financial KPI Cards (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Net Payable */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {t('صافي الرواتب المستحقة (Net Payable)', 'Total Net Payable')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono-num text-emerald-600 dark:text-emerald-400">
            {fmtIqd(metrics.totalNet)} <span className="text-xs font-bold">IQD</span>
          </div>
          <div className={`text-[11px] flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <span>≈ ${fmtUsd(metrics.totalNet)} USD</span>
            <span className="font-bold">{metrics.staffCount} {t('موظف', 'Staff')}</span>
          </div>
        </div>

        {/* Gross Payroll */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {t('إجمالي الرواتب والمخصصات (Gross)', 'Total Gross Payroll')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono-num text-sky-600 dark:text-sky-400">
            {fmtIqd(metrics.totalGross)} <span className="text-xs font-bold">IQD</span>
          </div>
          <div className={`text-[11px] flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <span>{t('الاسمي:', 'Basic:')} {fmtIqd(metrics.totalBasic)}</span>
            <span>{t('المخصصات:', 'Allow:')} {fmtIqd(metrics.totalAllowances)}</span>
          </div>
        </div>

        {/* Total Deductions */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {t('إجمالي الاستقطاعات (Deductions)', 'Total Deductions')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono-num text-rose-600 dark:text-rose-400">
            {fmtIqd(metrics.totalDeductions)} <span className="text-xs font-bold">IQD</span>
          </div>
          <div className={`text-[11px] flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <span>{t('ضريبة + ضمان + تأمين + سلف', 'Tax + SS + Ins + Loans')}</span>
            <span className="font-mono-num font-bold">
              {metrics.totalGross > 0 ? ((metrics.totalDeductions / metrics.totalGross) * 100).toFixed(1) : '0'}%
            </span>
          </div>
        </div>

        {/* Employer Cost (Gross + Employer SS 12%) */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {t('الكلفة الإجمالية على الشركة', 'Total Employer Cost')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Landmark className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono-num text-purple-600 dark:text-purple-400">
            {fmtIqd(metrics.totalCompanyCost)} <span className="text-xs font-bold">IQD</span>
          </div>
          <div className={`text-[11px] flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <span>{t('حصة الشركة ضمان 12%:', 'Employer SS 12%:')}</span>
            <span className="font-mono-num font-bold">{fmtIqd(metrics.totalEmployerSS)}</span>
          </div>
        </div>
      </div>

      {/* 3. Operational Statutory & Variable Breakdown Cards (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Income Tax */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {t('ضريبة الدخل الشهرية (Income Tax)', 'Monthly Income Tax')}
            </span>
            <ShieldCheck className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl font-black font-mono-num text-amber-600 dark:text-amber-400">
            {fmtIqd(metrics.totalIncomeTax)} <span className="text-[11px]">IQD</span>
          </div>
          <div className={`text-[11px] space-y-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <div className="flex justify-between">
              <span>{t('خاضعون للضريبة:', 'Taxable Staff:')}</span>
              <span className="font-bold font-mono-num">{metrics.taxableCount}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('العراق الاتحادي / كردستان:', 'Federal / KRG:')}</span>
              <span className="font-bold font-mono-num">{metrics.federalCount} / {metrics.kurdistanCount}</span>
            </div>
          </div>
        </div>

        {/* Social Security */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {t('الضمان الاجتماعي (5% + 12%)', 'Social Security Remittance')}
            </span>
            <Landmark className="w-4 h-4 text-teal-500" />
          </div>
          <div className="text-xl font-black font-mono-num text-teal-600 dark:text-teal-400">
            {fmtIqd(metrics.totalSsRemittance)} <span className="text-[11px]">IQD</span>
          </div>
          <div className={`text-[11px] space-y-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <div className="flex justify-between">
              <span>{t('حصة الموظفين (5%):', 'Employee (5%):')}</span>
              <span className="font-bold font-mono-num">{fmtIqd(metrics.totalEmployeeSS)}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('حصة الشركة (12%):', 'Employer (12%):')}</span>
              <span className="font-bold font-mono-num">{fmtIqd(metrics.totalEmployerSS)}</span>
            </div>
          </div>
        </div>

        {/* Incentives + Transport + Bonus */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {t('الحوافز والنقل والعلاوات', 'Incentives, Transp. & Bonus')}
            </span>
            <Award className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-xl font-black font-mono-num text-indigo-600 dark:text-indigo-400">
            {fmtIqd(metrics.totalIncentives + metrics.totalTransportation + metrics.totalBonus)}{' '}
            <span className="text-[11px]">IQD</span>
          </div>
          <div className={`text-[11px] space-y-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <div className="flex justify-between">
              <span>{t('حوافز / نقل / علاوة:', 'Inc / Trans / Bonus:')}</span>
              <span className="font-bold font-mono-num">{metrics.activeIncentiveCount} {t('موظف', 'staff')}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('الحوافز فقط:', 'Incentives only:')}</span>
              <span className="font-bold font-mono-num">{fmtIqd(metrics.totalIncentives)}</span>
            </div>
          </div>
        </div>

        {/* Loan Payments & Insurance */}
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {t('دفعات السلف والتأمين الصحي', 'Loan Payments & Insurance')}
            </span>
            <CreditCard className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-black font-mono-num text-rose-600 dark:text-rose-400">
            {fmtIqd(metrics.totalLoanPayments)} <span className="text-[11px]">IQD</span>
          </div>
          <div className={`text-[11px] space-y-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <div className="flex justify-between">
              <span>{t('موظفون عليهم دفعات:', 'Staff with Loans:')}</span>
              <span className="font-bold font-mono-num">{metrics.activeLoanCount}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('إجمالي التأمين الصحي:', 'Health Insurance:')}</span>
              <span className="font-bold font-mono-num">{fmtIqd(metrics.totalInsurance)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Analytics Row: Branch Distribution + Payroll Audit Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top Branches Payroll Breakdown */}
        <div className={`lg:col-span-2 rounded-3xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-teal-500" />
              <h2 className={`text-sm font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t('توزيع صافي الرواتب حسب الفروع (أعلى الفروع)', 'Net Payroll Distribution by Branch')}
              </h2>
            </div>
            <span className={`text-xs font-mono-num font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {metrics.branchCount} {t('فرعاً', 'Branches')}
            </span>
          </div>

          <div className="space-y-3 max-h-[320px] overflow-y-auto pr-2 profile-scrollbar">
            {metrics.topBranches.map((br) => {
              const pct = metrics.totalNet > 0 ? Math.round((br.net / metrics.totalNet) * 1000) / 10 : 0;
              return (
                <div key={br.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-bold truncate ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {br.name}{' '}
                      <span className={`font-normal ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        ({br.count} {t('موظف', 'staff')})
                      </span>
                    </span>
                    <span className="font-mono-num font-bold">
                      {fmtIqd(br.net)} IQD{' '}
                      <span className="text-[11px] text-teal-600 dark:text-teal-400">({pct}%)</span>
                    </span>
                  </div>
                  <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500"
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payroll Officer Readiness & Audit Checklist */}
        <div className={`rounded-3xl border p-5 space-y-3.5 ${cardBg}`}>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-500" />
            <h2 className={`text-sm font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {t('فحص جاهزية المسير قبل الصرف', 'Pre-Disbursement Audit Checks')}
            </h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className={`p-3 rounded-2xl border flex items-center justify-between ${
              metrics.zeroSalaryCount > 0
                ? 'bg-rose-500/10 border-rose-500/30'
                : 'bg-emerald-500/10 border-emerald-500/30'
            }`}>
              <div className="flex items-center gap-2">
                {metrics.zeroSalaryCount > 0
                  ? <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  : <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                <span className="font-bold">{t('موظفون براتب أساسي = 0', 'Zero Basic Salary Staff')}</span>
              </div>
              <span className="font-mono-num font-black">{metrics.zeroSalaryCount}</span>
            </div>

            <div className={`p-3 rounded-2xl border flex items-center justify-between ${
              metrics.missingBankCount > 0
                ? 'bg-amber-500/10 border-amber-500/30'
                : 'bg-emerald-500/10 border-emerald-500/30'
            }`}>
              <div className="flex items-center gap-2">
                {metrics.missingBankCount > 0
                  ? <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  : <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                <span className="font-bold">{t('بدون رقم حساب بنكي / IBAN', 'Missing Bank Account')}</span>
              </div>
              <span className="font-mono-num font-black">{metrics.missingBankCount}</span>
            </div>

            <div className={`p-3 rounded-2xl border flex items-center justify-between ${
              metrics.missingSsNoCount > 0
                ? 'bg-amber-500/10 border-amber-500/30'
                : 'bg-emerald-500/10 border-emerald-500/30'
            }`}>
              <div className="flex items-center gap-2">
                {metrics.missingSsNoCount > 0
                  ? <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  : <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                <span className="font-bold">{t('بدون رقم ضمان اجتماعي', 'Missing SS Number')}</span>
              </div>
              <span className="font-mono-num font-black">{metrics.missingSsNoCount}</span>
            </div>

            <div className={`p-3 rounded-2xl border flex items-center justify-between ${
              metrics.activeIncentiveCount > 0
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-slate-500/10 border-slate-500/20'
            }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${metrics.activeIncentiveCount > 0 ? 'text-emerald-500' : 'text-slate-400'}`} />
                <span className="font-bold">{t('الحوافز المنزلة للشهر', 'Synced Incentives')}</span>
              </div>
              <span className="font-mono-num font-black">{metrics.activeIncentiveCount}</span>
            </div>

            <div className={`p-3 rounded-2xl border flex items-center justify-between ${
              metrics.activeLoanCount > 0
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-slate-500/10 border-slate-500/20'
            }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${metrics.activeLoanCount > 0 ? 'text-emerald-500' : 'text-slate-400'}`} />
                <span className="font-bold">{t('دفعات السلف المنزلة للشهر', 'Synced Loan Payments')}</span>
              </div>
              <span className="font-mono-num font-black">{metrics.activeLoanCount}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
