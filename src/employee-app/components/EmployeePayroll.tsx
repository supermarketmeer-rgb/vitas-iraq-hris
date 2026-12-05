import React, { useState, useMemo, useEffect } from 'react';
import { useEmployeeContext } from '../context/EmployeeContext';
import {
  calculateCombinedPayrollTaxAndSecurity,
  getDefaultLegalSettings,
  getDefaultTaxBrackets,
  isKurdistanLocation
} from '../../utils/iraqPayrollTaxEngine';
import { 
  CreditCard, 
  Download, 
  ArrowUpRight, 
  ArrowDownRight, 
  CheckCircle2, 
  Building,
  Printer,
  FileText,
  X,
  ShieldCheck,
  Calendar,
  Eye,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Receipt,
  Gift,
  Clock,
  HeartPulse,
  BadgePercent,
  Briefcase,
  UserCheck,
  Info
} from 'lucide-react';

interface EmployeePayrollProps {
  employee: any;
  onLogout?: () => void;
}

interface MonthOption {
  key: string; // YYYY-MM
  year: number;
  month: number;
  nameAr: string;
  nameEn: string;
  shortMonthAr: string;
  shortMonthEn: string;
  statusAr: string;
  statusEn: string;
  isPaid: boolean;
  disbursementDate: string;
}

// Generate selectable months for 2026 and 2025
const MONTH_NAMES_AR = [
  'كانون الثاني (يناير)',
  'شباط (فبراير)',
  'آذار (مارس)',
  'نيسان (أبريل)',
  'أيار (مايو)',
  'حزيران (يونيو)',
  'تموز (يوليو)',
  'آب (أغسطس)',
  'أيلول (سبتمبر)',
  'تشرين الأول (أكتوبر)',
  'تشرين الثاني (نوفمبر)',
  'كانون الأول (ديسمبر)'
];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

const SHORT_NAMES_AR = [
  'كانون 2',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين 1',
  'تشرين 2',
  'كانون 1'
];

const SHORT_NAMES_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

// Pre-build available months (2026 & 2025)
const AVAILABLE_PERIODS: MonthOption[] = [];

// Year 2026 (From October down to January, plus future Nov/Dec)
[10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 11, 12].forEach(m => {
  const isCurrent = m === 10;
  const isPast = m <= 9;
  const isFuture = m > 10;
  AVAILABLE_PERIODS.push({
    key: `2026-${String(m).padStart(2, '0')}`,
    year: 2026,
    month: m,
    nameAr: `${MONTH_NAMES_AR[m - 1]} 2026`,
    nameEn: `${MONTH_NAMES_EN[m - 1]} 2026`,
    shortMonthAr: `${SHORT_NAMES_AR[m - 1]} 2026`,
    shortMonthEn: `${SHORT_NAMES_EN[m - 1]} 2026`,
    statusAr: isCurrent ? 'الشهر المالي الحالي' : isPast ? 'معتمد ومصروف للحساب' : 'مسير مالي مستقبلي',
    statusEn: isCurrent ? 'Current Fiscal Month' : isPast ? 'Paid & Transferred' : 'Upcoming Period',
    isPaid: isPast || m === 8, // Aug 2026 officially disbursed
    disbursementDate: `2026-${String(m).padStart(2, '0')}-27`
  });
});

// Year 2025 (Archived previous year)
[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].forEach(m => {
  AVAILABLE_PERIODS.push({
    key: `2025-${String(m).padStart(2, '0')}`,
    year: 2025,
    month: m,
    nameAr: `${MONTH_NAMES_AR[m - 1]} 2025`,
    nameEn: `${MONTH_NAMES_EN[m - 1]} 2025`,
    shortMonthAr: `${SHORT_NAMES_AR[m - 1]} 2025`,
    shortMonthEn: `${SHORT_NAMES_EN[m - 1]} 2025`,
    statusAr: 'مؤرشف ومصروف سابقاً',
    statusEn: 'Archived & Disbursed',
    isPaid: true,
    disbursementDate: `2025-${String(m).padStart(2, '0')}-27`
  });
});

export const EmployeePayroll: React.FC<EmployeePayrollProps> = ({ employee: propEmployee }) => {
  const { theme, language, employee: contextEmployee } = useEmployeeContext();
  const rawEmployee = contextEmployee || propEmployee;
  const isDark = theme === 'dark';
  const isEn = language === 'en';

  // Selected period key in combobox (default: '2026-10' matching October 2026 in screenshot)
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string>('2026-10');
  const [downloadSuccessToast, setDownloadSuccessToast] = useState<string | null>(null);
  const [showPayslipModal, setShowPayslipModal] = useState<boolean>(false);

  // Active period object
  const activePeriod = useMemo(() => {
    return AVAILABLE_PERIODS.find(p => p.key === selectedPeriodKey) || AVAILABLE_PERIODS[0]; // Default to Oct 2026
  }, [selectedPeriodKey]);

  // Live policy settings fetched from /api/settings/app (with localStorage fallback)
  const [livePolicySettings, setLivePolicySettings] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('vitas_app_settings');
      if (raw) return JSON.parse(raw);
    } catch {}
    return {};
  });
  const [liveEmployeeRecord, setLiveEmployeeRecord] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/settings/app')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (cancelled || !data) return;
        const map: Record<string, string> = {};
        if (Array.isArray(data)) {
          data.forEach((row: any) => {
            if (row?.setting_key) map[row.setting_key] = String(row.setting_value ?? '');
          });
        } else if (typeof data === 'object') {
          Object.entries(data).forEach(([k, v]) => { map[k] = String(v ?? ''); });
        }
        if (Object.keys(map).length > 0) setLivePolicySettings(map);
      })
      .catch(() => {});

    const bNo = String(rawEmployee?.badgeNo || rawEmployee?.badge_no || '').trim();
    const empId = String(rawEmployee?.id || '').trim();
    if (bNo || empId) {
      fetch(`/api/employees?badge=${encodeURIComponent(bNo)}&id=${encodeURIComponent(empId)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (cancelled || !data) return;
          const arr = Array.isArray(data) ? data : (data?.employees || [data]);
          const found = arr.find((e: any) =>
            (bNo && String(e?.badge_no || e?.badgeNo || '').toUpperCase() === bNo.toUpperCase()) ||
            (empId && String(e?.id || '') === empId)
          ) || arr[0];
          if (found && found.id) setLiveEmployeeRecord(found);
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [rawEmployee?.id, rawEmployee?.badgeNo, rawEmployee?.badge_no]);

  // Rehydrate with live DB employee record (highest priority) + localStorage fallback to match Category5PayrollView 100%
  const fullEmployee = useMemo(() => {
    let merged = { ...rawEmployee };
    try {
      const savedEmps = localStorage.getItem('vitas_employees');
      if (savedEmps) {
        const emps = JSON.parse(savedEmps);
        if (Array.isArray(emps)) {
          const bNo = String(rawEmployee?.badgeNo || rawEmployee?.badge_no || '').trim().toUpperCase();
          const eid = String(rawEmployee?.employeeId || rawEmployee?.employee_id || '').trim().toUpperCase();
          const empId = String(rawEmployee?.id || '').trim();
          const match = emps.find((e: any) => {
            const eb = String(e.badgeNo || e.badge_no || '').trim().toUpperCase();
            const eeid = String(e.employeeId || e.employee_id || '').trim().toUpperCase();
            const eidStr = String(e.id || '').trim();
            return (bNo && eb === bNo) || (eid && eeid === eid) || (empId && eidStr === empId);
          });
          if (match) merged = { ...merged, ...match };
        }
      }
    } catch {}
    if (liveEmployeeRecord) merged = { ...merged, ...liveEmployeeRecord };
    return merged;
  }, [rawEmployee, liveEmployeeRecord]);

  // Read live manual adjustments entered in Category5PayrollView (vitas_payroll_manual_adjustments)
  const manualAdjustments = useMemo(() => {
    try {
      const saved = localStorage.getItem('vitas_payroll_manual_adjustments');
      if (saved) {
        const adjs = JSON.parse(saved);
        const idKey = String(fullEmployee?.id || rawEmployee?.id || '');
        const badgeKey = String(fullEmployee?.badgeNo || fullEmployee?.badge_no || rawEmployee?.badgeNo || '');
        return adjs[idKey] || adjs[badgeKey] || {};
      }
    } catch (e) {}
    return {};
  }, [fullEmployee, rawEmployee]);

  // -------------------------------------------------------------------------------------------------
  // FINANCIAL CALCULATIONS: 100% Matching Category5PayrollView.tsx / XAMPP vitasiraq_hris_db schema
  // -------------------------------------------------------------------------------------------------

  // 1. Basic Salary & Exemption
  const basicSalary = Number(
    fullEmployee?.basicSalary ?? 
    fullEmployee?.basic_salary ?? 
    fullEmployee?.salary ?? 
    rawEmployee?.basicSalary ?? 
    rawEmployee?.basic_salary ?? 
    rawEmployee?.salary ?? 
    0
  );

  const isExempt = fullEmployee?.is_ss_tax_exempt === 1 || 
    fullEmployee?.isSsTaxExempt === true || 
    String(fullEmployee?.is_ss_tax_exempt) === '1' ||
    rawEmployee?.is_ss_tax_exempt === 1 || 
    rawEmployee?.isSsTaxExempt === true || 
    false;

  // 2. Absence Days & Current Month Basic
  const absenceDays = manualAdjustments.absenceDays !== undefined ? Number(manualAdjustments.absenceDays) : 0;
  const absenceDeduction = Math.round(absenceDays * (basicSalary / 30));
  const currentMonthBasic = Math.max(0, basicSalary - absenceDeduction);

  // 3. Allowances (Earnings) - Matching Category5PayrollView fields
  // Phone allowance
  const phoneAllowance = manualAdjustments.phoneAllowance !== undefined
    ? Number(manualAdjustments.phoneAllowance)
    : Number(fullEmployee?.phoneAllowance ?? fullEmployee?.phone_allowance ?? 0);

  // Certificate allowance
  const certAllowance = manualAdjustments.certAllowance !== undefined
    ? Number(manualAdjustments.certAllowance)
    : Number(fullEmployee?.certificateAllowance ?? fullEmployee?.certificate_allowance ?? 0);

  // Transportation allowance
  const transportation = manualAdjustments.transportation !== undefined
    ? Number(manualAdjustments.transportation)
    : Number(fullEmployee?.transportationFixed ?? fullEmployee?.transportation_fixed ?? 0);

  // Bonus
  const bonus = manualAdjustments.bonus !== undefined
    ? Number(manualAdjustments.bonus)
    : (Number(fullEmployee?.fixedBonus ?? fullEmployee?.fixed_bonus ?? 0) + (Number(manualAdjustments.bonusExtra) || 0));

  // Incentives (المحفزات التشجيعية)
  const incentives = manualAdjustments.incentives !== undefined
    ? Number(manualAdjustments.incentives)
    : Number(fullEmployee?.incentives ?? 0);

  // Earned Leave (بدل رصيد الإجازات المكتسبة)
  const earnedLeave = manualAdjustments.earnedLeave !== undefined
    ? Number(manualAdjustments.earnedLeave)
    : Number(fullEmployee?.earnedLeave ?? fullEmployee?.earned_leave ?? 0);

  // Overtime pay
  const overtime = manualAdjustments.overtime !== undefined
    ? Number(manualAdjustments.overtime)
    : (Number(manualAdjustments.overtimeAmount) > 0
        ? Number(manualAdjustments.overtimeAmount)
        : ((Number(manualAdjustments.overtimeHours) || 0) * (basicSalary / 240) * 1.5 || 0));

  // Family, Certificate, Tax & SS calculations — 100% aligned with Category5PayrollView.tsx & iraqPayrollTaxEngine.ts
  const policySettings = livePolicySettings;
  const fxRate = parseFloat(policySettings['usd_to_iqd_rate'] || '1310') || 1310;

  // 10%? Allowance Deduction policy flag ('Y' vs 'N')
  const rawAllowDed = String(fullEmployee?.allowance_deduction_10 ?? fullEmployee?.allowanceDeduction10 ?? 'N').trim().toUpperCase();
  const isDeducted10 = rawAllowDed === 'Y';

  // Spouse allowance from live policy (N -> marriage_allowance_default 10$, Y -> marriage_allowance_other_default 9$)
  const rawSpousePolicy = isDeducted10
    ? parseFloat(policySettings['marriage_allowance_other_default'] || policySettings['marriage_allowance_default'] || '9')
    : parseFloat(policySettings['marriage_allowance_default'] || policySettings['spouse_allowance_default'] || '10');
  const spouseCurrPolicy = isDeducted10
    ? (policySettings['marriage_allowance_other_currency'] || policySettings['marriage_allowance_currency'] || 'USD')
    : (policySettings['marriage_allowance_currency'] || 'USD');
  const spouseAllowanceVal = spouseCurrPolicy === 'USD' ? Math.round(rawSpousePolicy * fxRate) : rawSpousePolicy;

  // Child allowance from live policy (N -> child_allowance_loan_officer_default 5$, Y -> child_allowance_default 4.5$)
  const rawChildPolicy = isDeducted10
    ? parseFloat(policySettings['child_allowance_default'] || '4.5')
    : parseFloat(policySettings['child_allowance_loan_officer_default'] || policySettings['child_allowance_default'] || '5');
  const childCurrPolicy = isDeducted10
    ? (policySettings['child_allowance_currency'] || 'USD')
    : (policySettings['child_allowance_loan_officer_currency'] || policySettings['child_allowance_currency'] || 'USD');
  const childAllowanceVal = childCurrPolicy === 'USD' ? Math.round(rawChildPolicy * fxRate) : rawChildPolicy;

  const spouseWorksHere = fullEmployee?.spouseEmployedHere === true ||
    fullEmployee?.spouse_employed_here === true ||
    String(fullEmployee?.spouse_employed_here) === '1';

  const mStatus = String(fullEmployee?.maritalStatus || fullEmployee?.marital_status || '').toLowerCase().trim();
  const isExplicitlySingle = mStatus === 'single' || mStatus === 'أعزب' || mStatus === 'مطلق' || mStatus === 'divorced' || mStatus === 'أرمل' || mStatus === 'widow';
  const cleanSpouseName = (fullEmployee?.spouseName && fullEmployee?.spouseName !== 'غير محدد' && fullEmployee?.spouseName !== 'N/A') ? String(fullEmployee?.spouseName).trim() : '';
  const hasValidSpouseName = Boolean(cleanSpouseName);

  const isMarried = !isExplicitlySingle && (
    mStatus === 'متأهل' || mStatus === 'متزوج' || mStatus === 'married' || hasValidSpouseName
  );

  let spouseAllow = 0;
  if (isMarried && !spouseWorksHere) {
    spouseAllow = spouseAllowanceVal;
  }

  let rawChildren: any[] = [];
  if (Array.isArray(fullEmployee?.childrenList)) {
    rawChildren = fullEmployee.childrenList;
  } else if (typeof fullEmployee?.childrenList === 'string') {
    try { rawChildren = JSON.parse(fullEmployee.childrenList); } catch {}
  } else if (fullEmployee?.children_details) {
    try { rawChildren = typeof fullEmployee.children_details === 'string' ? JSON.parse(fullEmployee.children_details) : fullEmployee.children_details; } catch {}
  } else if (fullEmployee?.children_json) {
    try { rawChildren = typeof fullEmployee.children_json === 'string' ? JSON.parse(fullEmployee.children_json) : fullEmployee.children_json; } catch {}
  }
  const validChildren = (Array.isArray(rawChildren) ? rawChildren : []).filter((c: any) => {
    if (!c) return false;
    if (c.dob) {
      const d = new Date(c.dob);
      if (!isNaN(d.getTime()) && d.getFullYear() <= 1999) return false;
    }
    return true;
  });
  const refDate = new Date(activePeriod.year, activePeriod.month - 1, 1);
  const childrenUnder18 = validChildren.filter((c: any) => {
    if (!c.dob) return true;
    const d = new Date(c.dob);
    if (isNaN(d.getTime())) return true;
    let age = refDate.getFullYear() - d.getFullYear();
    const mDiff = refDate.getMonth() - d.getMonth();
    if (mDiff < 0 || (mDiff === 0 && refDate.getDate() < d.getDate())) age--;
    return age < 18;
  });
  const childCount = childrenUnder18.length;
  const childAllow = childCount * childAllowanceVal;
  const derivedFamilyAllowance = spouseAllow + childAllow;

  const familyAllowance = manualAdjustments.familyAllowance !== undefined
    ? Number(manualAdjustments.familyAllowance)
    : derivedFamilyAllowance;

  // Total Allowances & Gross Salary
  const allowancesTotal = phoneAllowance + certAllowance + transportation + bonus + familyAllowance + overtime + incentives + earnedLeave;
  const grossSalary = currentMonthBasic + allowancesTotal;

  // 4. Central Iraqi Social Security & Income Tax Engine (100% identical to Category5PayrollView.tsx)
  const empBranch = fullEmployee?.branch || fullEmployee?.branch_en || fullEmployee?.branch_ar || fullEmployee?.office || '';
  const empLocation = fullEmployee?.work_location || fullEmployee?.location || fullEmployee?.location_en || fullEmployee?.location_ar || fullEmployee?.city || '';
  const isKurdistan = isKurdistanLocation(empLocation, empBranch);
  const combinedCalc = useMemo(() => {
    return calculateCombinedPayrollTaxAndSecurity(
      {
        id: fullEmployee?.id,
        basic_salary: currentMonthBasic,
        ss_base_salary: basicSalary,
        marital_status: isMarried ? 'married' : 'single',
        gender: fullEmployee?.gender,
        children_count: validChildren.length,
        spouse_has_income: spouseWorksHere,
        is_ss_tax_exempt: isExempt,
        exemption_reason: fullEmployee?.ss_tax_exemption_reason,
        branch: empBranch,
        location: empLocation,
        region: isKurdistan ? 'KURDISTAN' : 'IRAQ',
        allowances: {
          transport: transportation,
          phone: phoneAllowance,
          cert: certAllowance,
          overtime,
          bonus,
          incentives,
          family: familyAllowance
        }
      },
      getDefaultLegalSettings(),
      getDefaultTaxBrackets()
    );
  }, [
    fullEmployee?.id, fullEmployee?.gender, fullEmployee?.ss_tax_exemption_reason,
    currentMonthBasic, basicSalary, isMarried, validChildren.length, spouseWorksHere,
    isExempt, empBranch, empLocation, isKurdistan, transportation, phoneAllowance,
    certAllowance, overtime, bonus, incentives, familyAllowance
  ]);

  const autoSocialSecurity = isExempt ? 0 : combinedCalc.item_5_employee_ss_amount;
  const socialSecurity = manualAdjustments.socialSecurity !== undefined
    ? Number(manualAdjustments.socialSecurity)
    : autoSocialSecurity;

  // Health and Life Insurance from live Policies settings (10,700 IQD default)
  const rawInsSetting = parseFloat(policySettings['insurance_deduction_default'] ?? '10700');
  const fullMonthlyInsurance = (!isNaN(rawInsSetting) && rawInsSetting >= 0)
    ? (policySettings['insurance_deduction_currency'] === 'USD' ? Math.round(rawInsSetting * fxRate) : rawInsSetting)
    : 10700;
  const insurance = manualAdjustments.insurance !== undefined
    ? Number(manualAdjustments.insurance)
    : (isExempt ? 0 : fullMonthlyInsurance);

  // Income Tax from central engine
  const customTaxRate = parseFloat(policySettings['income_tax_rate_default'] || '');
  const autoIncomeTax = isExempt
    ? 0
    : (!isNaN(customTaxRate) && customTaxRate > 0
        ? Math.round(basicSalary * (customTaxRate / 100))
        : combinedCalc.item_16_monthly_tax);
  const incomeTax = manualAdjustments.incomeTax !== undefined
    ? Number(manualAdjustments.incomeTax)
    : autoIncomeTax;

  // Loan Payment & Other Deductions
  const loanPayment = manualAdjustments.loanPayment !== undefined
    ? Number(manualAdjustments.loanPayment)
    : Number(fullEmployee?.loanPayment ?? fullEmployee?.loan_payment ?? 0);

  const otherDeductions = manualAdjustments.otherDeductions !== undefined
    ? Number(manualAdjustments.otherDeductions)
    : Number(fullEmployee?.otherDeductions ?? fullEmployee?.other_deductions ?? 0);

  // Total Deductions
  const totalDeductions = socialSecurity + incomeTax + insurance + loanPayment + otherDeductions + absenceDeduction;

  // Net Payable Salary
  const netSalary = grossSalary - totalDeductions;

  // -------------------------------------------------------------------------------------------------
  // EMPLOYEE METADATA
  // -------------------------------------------------------------------------------------------------
  const bankName = fullEmployee?.bankName || fullEmployee?.bank_name || (isEn ? 'Unspecified' : 'غير محدد');
  const ibanNumber = fullEmployee?.iban || fullEmployee?.bankAccount || fullEmployee?.bank_account || 'N/A';
  const badgeNo = fullEmployee?.badgeNo || fullEmployee?.badge_no || rawEmployee?.badgeNo || rawEmployee?.badge_no || 'V167';
  const employeeId = fullEmployee?.employeeId || fullEmployee?.employee_id || rawEmployee?.employeeId || rawEmployee?.employee_id || 'VIT-0037';
  const joinDate = fullEmployee?.joinDate || fullEmployee?.join_date || fullEmployee?.originalStartDate || fullEmployee?.original_start_date || fullEmployee?.contractStartDate || fullEmployee?.contract_start_date || '2026-10-17';
  const branchName = isEn 
    ? (fullEmployee?.branchEn || fullEmployee?.location_en || fullEmployee?.branch || 'Bassrah')
    : (fullEmployee?.branch || fullEmployee?.location_ar || fullEmployee?.location || 'البصرة');
  const positionName = isEn 
    ? (fullEmployee?.positionEn || fullEmployee?.jobTitleEn || fullEmployee?.position || 'N/A')
    : (fullEmployee?.position_ar || fullEmployee?.position || fullEmployee?.jobTitle || 'غير محدد');
  const deptName = isEn 
    ? (fullEmployee?.departmentEn || fullEmployee?.department || fullEmployee?.dept || 'Credit')
    : (fullEmployee?.department || 'قسم الائتمان');
  const empName = isEn 
    ? (fullEmployee?.nameEn || fullEmployee?.fullNameEn || fullEmployee?.full_name_en || fullEmployee?.name || 'Mustafa Ali Meer')
    : (fullEmployee?.full_name_ar || fullEmployee?.fullNameAr || fullEmployee?.name || fullEmployee?.fullName || 'مصطفى علي مير');

  const activeMonthName = isEn ? activePeriod.nameEn : activePeriod.nameAr;
  const activeShortMonth = isEn ? activePeriod.shortMonthEn : activePeriod.shortMonthAr;
  const currencyLabel = isEn ? 'IQD' : 'د.ع';
  const issueDate = '10/18/2026';

  // Navigation handlers for next / previous month
  const currentIndex = AVAILABLE_PERIODS.findIndex(p => p.key === selectedPeriodKey);
  const handlePrevMonth = () => {
    if (currentIndex < AVAILABLE_PERIODS.length - 1) {
      setSelectedPeriodKey(AVAILABLE_PERIODS[currentIndex + 1].key);
    }
  };
  const handleNextMonth = () => {
    if (currentIndex > 0) {
      setSelectedPeriodKey(AVAILABLE_PERIODS[currentIndex - 1].key);
    }
  };

  // Download official payslip document as formatted text file
  const handleDownloadSlip = () => {
    const content = `================================================================================
          VITAS IRAQ MICROFINANCE INSTITUTION / مؤسسة فيتاس العراق
             OFFICIAL MONTHLY PAYSLIP DOCUMENT / كشف وقسيمة الراتب الرسمي
================================================================================
Reference: VTS-PAY-${badgeNo}
Period: ${activeMonthName}
Issue / Disbursement Date: ${activePeriod.disbursementDate}
Employee Name: ${empName}
Badge No: ${badgeNo} | Employee ID: ${employeeId}
Branch: ${branchName} | Department: ${deptName}
Position: ${positionName}
Bank: ${bankName}
IBAN: ${ibanNumber}
Join Date: ${joinDate}
Tax Status: ${isExempt ? (isEn ? 'Exempt from SS & Tax' : 'معفى من الضمان والضريبة') : (isEn ? 'Subject to Tax & SS' : 'خاضع للضمان والضريبة')}

--------------------------------------------------------------------------------
1. EARNINGS & ALLOWANCES / المستحقات والبدلات الرسمية
--------------------------------------------------------------------------------
- Basic Salary / الراتب الاسمي: ${basicSalary.toLocaleString()} IQD
${absenceDays > 0 ? `- Absence Deduction (${absenceDays} days) / استقطاع أيام الغياب: -${absenceDeduction.toLocaleString()} IQD\n- Current Month Basic / الراتب الاسمي الفعلي للشهر: ${currentMonthBasic.toLocaleString()} IQD` : `- Current Month Basic / الراتب الاسمي الفعلي للشهر: ${currentMonthBasic.toLocaleString()} IQD`}
- Phone Allowance / بدل الهاتف: ${phoneAllowance.toLocaleString()} IQD
- Family Allowance / بدل الزوجية والأولاد: ${familyAllowance.toLocaleString()} IQD
- Certificate Allowance / بدل الشهادة العلمية: ${certAllowance.toLocaleString()} IQD
- Incentives / المحفزات والمكافآت التشجيعية: ${incentives.toLocaleString()} IQD
- Transportation Allowance / بدل النقل والمواصلات: ${transportation.toLocaleString()} IQD
- Operational Bonus / المكافآت والمنح: ${bonus.toLocaleString()} IQD
- Overtime Pay / أجر العمل الإضافي: ${overtime.toLocaleString()} IQD
- Earned Leave Allowance / بدل رصيد الإجازات المكتسبة: ${earnedLeave.toLocaleString()} IQD
--------------------------------------------------------------------------------
TOTAL ALLOWANCES / إجمالي البدلات المضافة: +${allowancesTotal.toLocaleString()} IQD
TOTAL GROSS SALARY / إجمالي الراتب الإجمالي: ${grossSalary.toLocaleString()} IQD

--------------------------------------------------------------------------------
2. DEDUCTIONS & STATUTORY / الاستقطاعات والتأمين
--------------------------------------------------------------------------------
- Pension & Social Security (5%) / استقطاع التقاعد والضمان: ${isExempt ? '0 IQD (Exempt / معفى)' : `-${socialSecurity.toLocaleString()} IQD`}
- Income Tax / استقطاع ضريبة الدخل: ${isExempt ? '0 IQD (Exempt / معفى)' : `-${incomeTax.toLocaleString()} IQD`}
- Health & Life Insurance / قسط التأمين الصحي والحياة: ${isExempt ? '0 IQD (Exempt / معفى)' : `-${insurance.toLocaleString()} IQD`}
- Loan Payments / استقطاع السلف والقروض: ${loanPayment > 0 ? `-${loanPayment.toLocaleString()} IQD` : '0 IQD'}
- Absence Deduction / استقطاع أيام الغياب: ${absenceDeduction > 0 ? `-${absenceDeduction.toLocaleString()} IQD` : '0 IQD'}
- Other Deductions & Penalties / استقطاعات أخرى وتنبيهات: ${otherDeductions > 0 ? `-${otherDeductions.toLocaleString()} IQD` : '0 IQD'}
--------------------------------------------------------------------------------
TOTAL DEDUCTIONS / إجمالي الاستقطاعات: -${totalDeductions.toLocaleString()} IQD

================================================================================
NET PAYABLE SALARY / صافي الراتب النهائي مستحق الدفع: ${netSalary.toLocaleString()} IQD
STATUS: ${isEn ? activePeriod.statusEn : activePeriod.statusAr}
================================================================================
Generated officially from VITAS Iraq HRMS Portal. Verified and Certified electronically.`;
    
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isEn ? `Payslip_${badgeNo}_${activeShortMonth.replace(/\s+/g, '_')}.txt` : `قسيمة_راتب_${badgeNo}_${activeShortMonth.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setDownloadSuccessToast(isEn ? `Payslip for ${activeShortMonth} saved successfully` : `تم حفظ قسيمة راتب ${activeShortMonth} بنجاح`);
    setTimeout(() => setDownloadSuccessToast(null), 3500);
  };

  const handlePrintPayslip = () => {
    window.print();
  };

  return (
    <div className="w-full max-w-3xl mx-auto p-3 sm:p-5 space-y-4 pb-20 animate-in fade-in">
      {/* Month Selector Bar at Top */}
      <div className={`p-3.5 rounded-2xl border transition-all ${
        isDark ? 'bg-slate-900/90 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-xs'
      }`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <label htmlFor="payroll-month-select" className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {isEn ? 'Select Month / Period:' : 'اختر مسير الشهر / الفترة المالية:'}
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={currentIndex >= AVAILABLE_PERIODS.length - 1}
              className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300' : 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
              title={isEn ? 'Previous Month' : 'الشهر السابق'}
            >
              <ChevronRight className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={currentIndex <= 0}
              className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300' : 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
              title={isEn ? 'Next Month' : 'الشهر التالي'}
            >
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
            </button>
            <button
              onClick={handlePrintPayslip}
              className="ms-2 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-sm flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Print' : 'طباعة'}</span>
            </button>
            <button
              onClick={handleDownloadSlip}
              className="p-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              title={isEn ? 'Download Slip' : 'تحميل القسيمة'}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Combobox Select */}
        <div className="relative mt-2">
          <select
            id="payroll-month-select"
            value={selectedPeriodKey}
            onChange={(e) => setSelectedPeriodKey(e.target.value)}
            className={`w-full py-2 px-3.5 pe-9 rounded-xl text-xs font-bold border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none ${
              isDark 
                ? 'bg-slate-800 border-slate-700 text-white hover:border-teal-500/50' 
                : 'bg-slate-50 border-slate-300 text-slate-900 hover:border-teal-500 shadow-xs'
            }`}
          >
            {AVAILABLE_PERIODS.map(p => (
              <option key={p.key} value={p.key}>
                {isEn ? `${p.nameEn} — [${p.statusEn}]` : `${p.nameAr} — [${p.statusAr}]`}
              </option>
            ))}
          </select>
          <div className="absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none text-teal-600 dark:text-teal-400">
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
      </div>

      {downloadSuccessToast && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{downloadSuccessToast}</span>
        </div>
      )}

      {/* ========================================================================================= */}
      {/* OFFICIAL MONTHLY PAYSLIP DOCUMENT - EXACT 1:1 MATCH TO USER SCREENSHOT */}
      {/* ========================================================================================= */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 space-y-6 text-xs shadow-xl font-['Cairo'] relative text-slate-900 overflow-hidden">
        {/* Document Header */}
        <div className="flex items-start justify-between border-b-2 border-teal-600 pb-4 gap-2">
          <div>
            <h3 className="text-lg sm:text-xl font-black text-teal-800 tracking-tight">
              {isEn ? 'VITAS Iraq Microfinance Institution' : 'مؤسسة فيتاس العراق للتمويل الأصغر'}
            </h3>
            <p className="text-xs font-bold text-slate-800 mt-0.5">
              {isEn ? 'Official Monthly Payslip Document' : 'كشف وقسيمة الراتب الشهري الرسمية'}
            </p>
            <p className="text-[11px] text-slate-600 mt-1">
              {isEn ? 'For Month:' : 'عن شهر:'} <span className="text-slate-900 font-bold">{activeMonthName}</span>
            </p>
          </div>
          <div className="text-left font-mono text-[11px] text-slate-600 shrink-0">
            <p className="font-bold text-teal-800">{isEn ? 'CONFIDENTIAL PAYSLIP' : 'قسيمة راتب سرية ورسمية'}</p>
            <p>{isEn ? 'Doc Ref:' : 'رمز الوثيقة:'} VTS-PAY-{badgeNo}</p>
            <p>{isEn ? 'Issue Date:' : 'تاريخ الإصدار:'} {issueDate}</p>
          </div>
        </div>

        {/* Employee Info Grid (4 Columns x 2 Rows) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-900">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Employee Name:' : 'اسم الموظف:'}</span>
            <span className="font-bold text-slate-900 text-sm block">{empName}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Employee ID / Badge:' : 'الرقم الوظيفي / الباج:'}</span>
            <span className="font-mono text-teal-800 font-bold text-xs block">{employeeId} ({badgeNo})</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Branch / Location:' : 'الفرع والموقع:'}</span>
            <span className="font-bold text-slate-900 text-xs block">{branchName}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Dept / Position:' : 'القسم / العنوان الوظيفي:'}</span>
            <span className="font-bold text-slate-900 text-xs block">{positionName}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Bank / IBAN:' : 'المصرف / رقم الحساب:'}</span>
            <span className="font-bold text-slate-900 text-xs block">{bankName}</span>
            <span className="font-mono text-[10px] text-slate-500 block truncate">{ibanNumber}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Join Date:' : 'تاريخ المباشرة:'}</span>
            <span className="font-mono font-bold text-slate-900 text-xs block">{joinDate}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Tax Exemption Status:' : 'حالة الخضوع الضريبي:'}</span>
            <span className={`font-bold text-xs block ${isExempt ? 'text-amber-700' : 'text-emerald-700'}`}>
              {isExempt ? (isEn ? 'Exempt from SS & Tax' : 'معفى من الضمان والضريبة') : (isEn ? 'Subject to SS & Tax' : 'خاضع للضمان والضريبة')}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block">{isEn ? 'Department:' : 'القسم الإداري:'}</span>
            <span className="font-bold text-slate-900 text-xs block">{deptName}</span>
          </div>
        </div>

        {/* Earnings vs Deductions Table (Side-by-Side Two Columns) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Earnings Column */}
          <div className="space-y-2">
            <div className="border-b border-slate-200 pb-1.5 flex items-center justify-between">
              <h4 className="font-bold text-emerald-800 text-xs">{isEn ? 'Earnings' : 'المستحقات والبدلات'}</h4>
              <span className="material-symbols-outlined text-base text-emerald-700 font-bold">add_circle</span>
            </div>
            <div className="space-y-1.5 text-slate-900 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Nominal Basic Salary:' : 'الراتب الاسمي الأساسي:'}</span>
                <span className="font-mono font-bold">{basicSalary.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Current Month Basic:' : 'الراتب الاسمي الفعلي للشهر:'}</span>
                <span className="font-mono font-bold">{currentMonthBasic.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Phone Allowance:' : 'بدل الهاتف:'}</span>
                <span className="font-mono font-bold">{phoneAllowance.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Family Allowance:' : 'بدل الزوجية والأولاد:'}</span>
                <span className="font-mono font-bold">{familyAllowance.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Certificate Allowance:' : 'بدل الشهادة العلمية:'}</span>
                <span className="font-mono font-bold">{certAllowance.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Incentives:' : 'المحفزات التشجيعية:'}</span>
                <span className="font-mono font-bold">{incentives.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Transportation:' : 'بدل النقل والمواصلات:'}</span>
                <span className="font-mono font-bold">{transportation.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Operational Bonus:' : 'المكافآت والمنح التشغيلية:'}</span>
                <span className="font-mono font-bold">{bonus.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Overtime Pay:' : 'أجر العمل الإضافي:'}</span>
                <span className="font-mono font-bold">{overtime.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Earned Leave Allowance:' : 'بدل رصيد الإجازات المكتسبة:'}</span>
                <span className="font-mono font-bold">{earnedLeave.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1 text-xs font-semibold text-teal-800 border-b border-dashed border-teal-300">
                <span>{isEn ? 'Total Allowances Added:' : 'مجموع البدلات المضافة:'}</span>
                <span className="font-mono font-bold">{allowancesTotal.toLocaleString()} {currencyLabel}</span>
              </div>
              <div className="flex justify-between py-1.5 font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 rounded-lg mt-2">
                <span>{isEn ? 'Total Gross Salary:' : 'إجمالي الراتب الإجمالي (Gross):'}</span>
                <span className="font-mono">{grossSalary.toLocaleString()} {currencyLabel}</span>
              </div>
            </div>
          </div>

          {/* Deductions Column */}
          <div className="space-y-2">
            <div className="border-b border-slate-200 pb-1.5 flex items-center justify-between">
              <h4 className="font-bold text-emerald-800 text-xs">{isEn ? 'Deductions' : 'الاستقطاعات والتأمين'}</h4>
              <span className="material-symbols-outlined text-base text-emerald-700 font-bold">remove_circle</span>
            </div>
            <div className="space-y-1.5 text-slate-900 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Pension & Social Security:' : 'استقطاع التقاعد والضمان الاجتماعي:'}</span>
                <span className="font-mono font-bold text-rose-800">
                  {isExempt ? (isEn ? '0 IQD (Exempt)' : 'معفى (0 د.ع)') : `-${socialSecurity.toLocaleString()} ${currencyLabel}`}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Income Tax:' : 'استقطاع ضريبة الدخل:'}</span>
                <span className="font-mono font-bold text-rose-800">
                  {isExempt ? (isEn ? '0 IQD (Exempt)' : 'معفى (0 د.ع)') : `-${incomeTax.toLocaleString()} ${currencyLabel}`}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Health Insurance:' : 'قسط التأمين الصحي:'}</span>
                <span className="font-mono font-bold text-rose-800">
                  {isExempt ? (isEn ? '0 IQD (Exempt)' : 'معفى (0 د.ع)') : `-${insurance.toLocaleString()} ${currencyLabel}`}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Loan Deduction:' : 'استقطاع السلف والقروض:'}</span>
                <span className="font-mono font-bold text-rose-800">
                  -{loanPayment.toLocaleString()} {currencyLabel}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/70">
                <span>{isEn ? 'Absence & Deductions:' : 'استقطاع أيام الغياب والجزاءات:'}</span>
                <span className="font-mono font-bold text-rose-800">
                  -{(absenceDeduction + otherDeductions).toLocaleString()} {currencyLabel}
                </span>
              </div>
              {/* Total Deductions: Exact pink rounded box matching screenshot */}
              <div className="flex justify-between py-1.5 font-bold text-rose-800 bg-[#ffebee]/90 border border-rose-200/80 px-3 rounded-lg mt-2">
                <span>{isEn ? 'Total Deductions:' : 'إجمالي الاستقطاعات:'}</span>
                <span className="font-mono">-{totalDeductions.toLocaleString()} {currencyLabel}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Net Payable Highlight Card */}
        <div className="p-4 rounded-2xl bg-teal-50 border border-teal-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-slate-700 block">
              {isEn ? 'Net Payable Salary:' : 'صافي الراتب النهائي مستحق الدفع:'}
            </span>
            <span className="text-2xl sm:text-3xl font-black text-teal-900 font-mono">
              {netSalary.toLocaleString()} {currencyLabel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrintPayslip}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>{isEn ? 'Print Payslip' : 'طباعة القسيمة'}</span>
            </button>
            <button
              onClick={handleDownloadSlip}
              className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>{isEn ? 'Download' : 'تحميل الكشف'}</span>
            </button>
          </div>
        </div>

        {/* Official Certification Footer */}
        <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
          <div>
            <p className="font-bold text-slate-700">
              {isEn ? 'VITAS Iraq Microfinance Institution' : 'مؤسسة فيتاس العراق للتمويل الأصغر'}
            </p>
            <p className="text-teal-700 font-semibold">
              {isEn ? 'Human Resources & Payroll Department • Certified Document' : 'إدارة الموارد البشرية والرواتب • وثيقة معتمدة وموثقة إلكترونياً'}
            </p>
          </div>
          <div className="text-left font-mono">
            <p>{isEn ? 'Doc Ref:' : 'رمز الوثيقة:'} VTS-PAY-{badgeNo}</p>
            <p>{isEn ? 'Issue Date:' : 'تاريخ الإصدار:'} {issueDate}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmployeePayroll;
