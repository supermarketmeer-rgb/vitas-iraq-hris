import type {
  ColumnInfo,
  FieldDataType,
  ParsedRecord,
  ParsedSheet,
  RawCellValue,
  UploadedPayrollFile,
} from '../types/payroll';
import { calculateCombinedPayrollTaxAndSecurity, isKurdistanLocation } from '../../utils/iraqPayrollTaxEngine';
import {
  isCleanerOrSupervisor,
  getCleanerHolidayOvertimeDays,
  calculateOvertimeCompensation,
} from '../../utils/overtimePolicy';
import { getDec2026SsTaxOverride, getDec2026OvertimeOverride } from '../../data/dec2026SsTaxOverrides';

function normalizeHeader(h: string): string {
  return String(h || '').trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').replace(/\s+/g, ' ').trim();
}

interface PayrollColumnDef {
  header: string;
  key: string;
  type: FieldDataType;
}

const PAYROLL_COLUMNS: PayrollColumnDef[] = [
  { header: 'Badge No.', key: 'badge_no', type: 'text' },
  { header: '10%? (Y/N)', key: 'allowance_deduction_10', type: 'text' },
  { header: 'Branch', key: 'branch', type: 'text' },
  { header: 'Employee Name_En', key: 'employee_name_en', type: 'text' },
  { header: 'Position', key: 'position_en', type: 'text' },
  { header: 'Department', key: 'department_en', type: 'text' },
  { header: 'Start Date', key: 'start_date', type: 'date' },
  { header: 'Basic Salary', key: 'basic_salary', type: 'number' },
  { header: 'Basic Salary for This Month', key: 'current_month_basic', type: 'number' },
  { header: 'Phone Allowance', key: 'phone_allowance', type: 'number' },
  { header: 'Fixed Incentives', key: 'fixed_incentives', type: 'number' },
  { header: 'Incentives', key: 'incentives', type: 'number' },
  { header: 'Fixed Transp.', key: 'fixed_transportation', type: 'number' },
  { header: 'Transp.', key: 'transportation', type: 'number' },
  { header: 'Fixed Bonus', key: 'fixed_bonus', type: 'number' },
  { header: 'Other Benefits or Bonus (EOM, Target,…)', key: 'bonus', type: 'number' },
  { header: 'Family Allowance', key: 'family_allowance', type: 'number' },
  { header: 'Certificate Allowance', key: 'cert_allowance', type: 'number' },
  { header: 'Total Allowances', key: 'allowances_total', type: 'number' },
  { header: 'Other Addition non taxable', key: 'other_addition_non_taxable', type: 'number' },
  { header: 'Gross Salary', key: 'gross_salary', type: 'number' },
  { header: 'Social Security', key: 'social_security', type: 'number' },
  { header: 'Income Tax', key: 'income_tax', type: 'number' },
  { header: 'Insurance Deduction', key: 'insurance', type: 'number' },
  { header: 'Loan Payment', key: 'loan_payment', type: 'number' },
  { header: 'Absence (Days)', key: 'absence_days', type: 'number' },
  { header: 'Other Deductions', key: 'other_deductions', type: 'number' },
  { header: 'Total Deduction', key: 'total_deductions', type: 'number' },
  { header: 'Net Salary', key: 'net_salary', type: 'number' },
  { header: 'Employee Name _ar', key: 'employee_name_ar', type: 'text' },
  { header: 'No. of Children', key: 'children_count', type: 'number' },
  { header: 'Marital Status', key: 'marital_status', type: 'text' },
  { header: 'Children Allowance', key: 'children_allowance', type: 'number' },
  { header: 'Spouse Allowance', key: 'spouse_allowance', type: 'number' },
];

function parseDateParts(raw: any): { year: number; month: number; day: number } | null {
  if (!raw) return null;
  const s = String(raw).trim();
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) };
  }
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    return { year: Number(dmy[3]), month: Number(dmy[2]), day: Number(dmy[1]) };
  }
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() };
  }
  return null;
}

function roundToNearest1000(val: number): number {
  return Math.round((Number(val) || 0) / 1000) * 1000;
}

async function computeLiveHrisPayrollRows(
  employees: any[],
  selectedYear: number,
  selectedMonth: number,
  contextAppSettings?: Record<string, string>
): Promise<any[]> {
  let appSettings: Record<string, string> = { ...(contextAppSettings || {}) };
  let attendanceSummary: Record<string, any> = {};
  let taxBrackets: any[] = [];

  const [settingsRes, attRes, bracketsRes] = await Promise.allSettled([
    Object.keys(appSettings).length === 0
      ? fetch('/api/settings').then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
    fetch(`/api/payroll/attendance-summary?year=${selectedYear}&month=${selectedMonth}`).then((r) =>
      r.ok ? r.json() : null
    ),
    fetch('/api/tax/brackets').then((r) => (r.ok ? r.json() : null)),
  ]);

  if (settingsRes.status === 'fulfilled' && settingsRes.value) {
    const s = settingsRes.value?.settings ?? settingsRes.value;
    if (Array.isArray(s)) {
      s.forEach((item: any) => {
        if (item?.setting_key) appSettings[item.setting_key] = String(item.setting_value ?? '');
      });
    } else if (typeof s === 'object') {
      appSettings = { ...appSettings, ...s };
    }
  }
  if (attRes.status === 'fulfilled' && attRes.value?.summary) {
    attendanceSummary = attRes.value.summary;
  }
  if (bracketsRes.status === 'fulfilled' && Array.isArray(bracketsRes.value)) {
    taxBrackets = bracketsRes.value;
  }

  let adjustments: Record<string, any> = {};
  try {
    const saved = localStorage.getItem('vitas_payroll_manual_adjustments');
    if (saved) adjustments = JSON.parse(saved);
  } catch { /* ignore */ }
  if (Object.keys(adjustments).length === 0) {
    try {
      const srvRes = await fetch('/api/settings/app/vitas_payroll_manual_adjustments');
      if (srvRes.ok) {
        const row = await srvRes.json();
        if (row?.setting_value) {
          const parsed = JSON.parse(row.setting_value);
          if (parsed && typeof parsed === 'object') adjustments = parsed;
        }
      }
    } catch { /* ignore */ }
  }

  const fxRate = Number(appSettings['usd_to_iqd_rate']) || 1310;
  const periodEndDate = new Date(selectedYear, selectedMonth, 0);

  const activeEmps = (employees || []).filter((emp) => {
    const st = String(emp.status || 'Active').toLowerCase().trim();
    const exitStr = emp.exitDate || emp.exit_date || emp.resignationDate || emp.resignation_date || null;
    const exitParts = parseDateParts(exitStr);
    if (st === 'inactive' || st === 'resigned' || st === 'terminated') {
      if (!exitParts) return false;
      const exitEnd = new Date(exitParts.year, exitParts.month - 1, exitParts.day);
      const periodStart = new Date(selectedYear, selectedMonth - 1, 1);
      if (exitEnd < periodStart) return false;
    }
    const hireStr =
      emp.originalStartDate ||
      emp.original_start_date ||
      emp.joinDate ||
      emp.join_date ||
      emp.hireDate ||
      emp.hire_date ||
      emp.contractStartDate ||
      emp.contract_start_date ||
      null;
    const hireParts = parseDateParts(hireStr);
    if (hireParts) {
      const hireDt = new Date(hireParts.year, hireParts.month - 1, hireParts.day);
      if (hireDt > periodEndDate) return false;
    }
    return true;
  });

  const legalSettings: any = {
    ss_employee_rate: Number(appSettings['social_security_employee_share']) || 5,
    ss_employer_rate: Number(appSettings['social_security_company_share']) || 12,
    ss_salary_cap: Number(appSettings['social_security_salary_cap']) || 1750000,
    tax_personal_allowance: Number(appSettings['tax_personal_allowance']) || 5000000,
    tax_spouse_allowance: Number(appSettings['tax_spouse_allowance']) || 4000000,
    tax_child_allowance: Number(appSettings['tax_child_allowance']) || 400000,
    tax_eligible_children_limit: 4,
    kurdistan_monthly_exemption: 1000000,
    kurdistan_tax_rate: 5,
  };

  return activeEmps.map((emp) => {
    // Merge all matching adjustment keys (so an empty {} on one key never shadows another key)
    const adj: Record<string, any> = Object.assign(
      {},
      emp.employee_id ? adjustments[String(emp.employee_id)] : undefined,
      emp.employeeId ? adjustments[String(emp.employeeId)] : undefined,
      emp.badge_no ? adjustments[String(emp.badge_no)] : undefined,
      emp.badgeNo ? adjustments[String(emp.badgeNo)] : undefined,
      adjustments[emp.id],
      adjustments[String(emp.id)]
    );

    const basic_salary =
      adj.basicSalary !== undefined ? Number(adj.basicSalary) : Number(emp.basicSalary ?? emp.basic_salary ?? 0);
    const isExemptFromSsTax = Number(emp.isSsTaxExempt ?? emp.is_ss_tax_exempt ?? 0) === 1;
    const isRetired = Number(emp.isRetired ?? emp.is_retired ?? 0) === 1;

    const hireStr =
      emp.originalStartDate ||
      emp.original_start_date ||
      emp.joinDate ||
      emp.join_date ||
      emp.hireDate ||
      emp.hire_date ||
      emp.contractStartDate ||
      emp.contract_start_date ||
      null;
    const hireParts = parseDateParts(hireStr);
    const exitStr = emp.exitDate || emp.exit_date || emp.resignationDate || emp.resignation_date || null;
    const exitParts = parseDateParts(exitStr);
    const isHireMonth = Boolean(hireParts && hireParts.year === selectedYear && hireParts.month === selectedMonth);
    const isExitMonth = Boolean(exitParts && exitParts.year === selectedYear && exitParts.month === selectedMonth);

    let nonWorkingAbsenceDays = 0;
    if (isHireMonth || isExitMonth) {
      const startDay = isHireMonth ? Math.max(1, Math.min(30, hireParts!.day)) : 1;
      const endDay = isExitMonth ? Math.max(1, Math.min(30, exitParts!.day)) : 30;
      const activeDays = Math.max(0, Math.min(30, endDay - startDay + 1));
      nonWorkingAbsenceDays = Math.max(0, 30 - activeDays);
    }

    const autoAtt =
      attendanceSummary[String(emp.id)] ||
      (emp.employeeId ? attendanceSummary[String(emp.employeeId)] : undefined) ||
      (emp.badgeNo ? attendanceSummary[String(emp.badgeNo)] : undefined);
    const biometricAbsenceDays = autoAtt ? Number(autoAtt.absenceDays) || 0 : 0;
    const absence_days =
      adj.absenceDays !== undefined
        ? Number(adj.absenceDays)
        : Math.min(30, nonWorkingAbsenceDays + biometricAbsenceDays);
    const calculatedAbsence = Math.round(absence_days * (basic_salary / 30));
    const current_month_basic =
      adj.currentMonthBasic !== undefined && adj.absenceDays === undefined
        ? Number(adj.currentMonthBasic)
        : Math.max(0, basic_salary - calculatedAbsence);

    const empPos = `${emp.position || ''} ${emp.position_en || ''} ${emp.position_ar || ''} ${emp.jobTitle || ''}`.toLowerCase();
    const rawYnFlag = String(emp.allowanceDeduction10 || emp.allowance_deduction_10 || '').trim().toUpperCase();
    const isLoanOfficer = rawYnFlag === 'N' ? true : rawYnFlag === 'Y' ? false : empPos.includes('loan officer') && !empPos.includes('supervisor');
    const allowance_deduction_10 = rawYnFlag === 'Y' || rawYnFlag === 'N' ? rawYnFlag : isLoanOfficer ? 'N' : 'Y';

    const phone_allowance =
      adj.phoneAllowance !== undefined
        ? Number(adj.phoneAllowance)
        : Number(emp.phoneAllowance ?? emp.phone_allowance ?? 0);
    const fixed_incentives =
      adj.fixedIncentives !== undefined
        ? Number(adj.fixedIncentives)
        : Number(emp.incentivesFixed ?? emp.fixed_incentives ?? 0);
    const incentives =
      adj.incentivesOverride !== undefined
        ? Number(adj.incentivesOverride)
        : Number(adj.incentives ?? adj.incentivesExtra ?? emp.incentives ?? 0);
    const rawPolicyTrans = parseFloat(appSettings['transportation_allowance_default'] ?? '0');
    const policyDefaultTrans =
      !isNaN(rawPolicyTrans) && rawPolicyTrans > 0
        ? appSettings['transportation_allowance_currency'] === 'USD'
          ? Math.round(rawPolicyTrans * fxRate)
          : rawPolicyTrans
        : 0;
    const fixed_transportation =
      adj.fixedTransportation !== undefined
        ? Number(adj.fixedTransportation)
        : Number(emp.transportationFixed ?? emp.transportation_fixed ?? emp.transportationAllowance ?? emp.fixed_transportation ?? 0) || policyDefaultTrans;
    const transportation =
      adj.transportationOverride !== undefined
        ? Number(adj.transportationOverride)
        : Number(adj.transportation ?? adj.transportationExtra ?? 0);
    const fixed_bonus =
      adj.fixedBonus !== undefined ? Number(adj.fixedBonus) : Number(emp.fixedBonus ?? emp.fixed_bonus ?? 0);
    const isDec2026Period = selectedYear === 2026 && selectedMonth === 12;
    let autoOvertime = 0;
    if (isDec2026Period) {
      autoOvertime = getDec2026OvertimeOverride(emp) ?? 0;
    } else if (isCleanerOrSupervisor(emp)) {
      const otDays = getCleanerHolidayOvertimeDays(emp);
      autoOvertime = calculateOvertimeCompensation(basic_salary, otDays);
    }
    const overtime =
      adj.overtime !== undefined
        ? Number(adj.overtime)
        : Number(adj.overtimeAmount || 0) > 0
          ? Number(adj.overtimeAmount)
          : autoOvertime;
    const baseBonus =
      adj.bonusOverride !== undefined ? Number(adj.bonusOverride) : Number(adj.bonus ?? adj.bonusExtra ?? 0);
    const bonus = baseBonus + overtime;

    // Certificate allowance (respect USD/IQD currency setting & exact defaults from PayrollView)
    const degree = String(emp.graduationDegree || emp.graduation_degree || '').toLowerCase().trim();
    const certCurr = appSettings['certificate_allowance_currency'] || 'USD';
    let rawCert = 0;
    if (degree.includes('master') || degree.includes('ماجستير')) {
      rawCert = isLoanOfficer
        ? parseFloat(appSettings['certificate_allowance_master'] ?? '15')
        : parseFloat(appSettings['certificate_allowance_master_other'] ?? '14');
    } else if (degree.includes('bachel') || degree.includes('بكالوريوس')) {
      rawCert = isLoanOfficer
        ? parseFloat(appSettings['certificate_allowance_bachelar'] ?? '10')
        : parseFloat(appSettings['certificate_allowance_bachelar_other'] ?? '9');
    } else if (degree.includes('diplom') || degree.includes('دبلوم')) {
      rawCert = isLoanOfficer
        ? parseFloat(appSettings['certificate_allowance_diplome'] ?? '0')
        : parseFloat(appSettings['certificate_allowance_diplome_other'] ?? '0');
    }
    const baseCert = !isNaN(rawCert) && rawCert > 0 ? (certCurr === 'USD' ? Math.round(rawCert * fxRate) : rawCert) : 0;
    const cert_allowance = adj.certAllowance !== undefined ? Number(adj.certAllowance) : (degree ? baseCert : Number(emp.certificateAllowance ?? emp.certificate_allowance ?? 0));

    // Family allowance (respect USD/IQD currency settings)
    const rawSpouseFull = parseFloat(appSettings['marriage_allowance_default'] || '15000');
    const rawSpouseOther = parseFloat(appSettings['marriage_allowance_other_default'] || String(rawSpouseFull * 0.9));
    const spouseCurr = appSettings['marriage_allowance_currency'] || 'USD';
    const rawSpouse = isLoanOfficer ? rawSpouseFull : rawSpouseOther;
    const spouseAllowanceDefault = spouseCurr === 'USD' ? Math.round(rawSpouse * fxRate) : rawSpouse;

    const loChildRaw = parseFloat(appSettings['child_allowance_loan_officer_default'] || '5');
    const loChildCurr = appSettings['child_allowance_loan_officer_currency'] || 'USD';
    const loChildAllow = loChildCurr === 'USD' ? Math.round(loChildRaw * fxRate) : loChildRaw;
    const otherChildRaw = parseFloat(appSettings['child_allowance_default'] || '4');
    const otherChildCurr = appSettings['child_allowance_currency'] || 'USD';
    const otherChildAllow = otherChildCurr === 'USD' ? Math.round(otherChildRaw * fxRate) : otherChildRaw;
    const childAllowanceDefault = isLoanOfficer ? loChildAllow : otherChildAllow;

    const spouseWorksHere =
      emp.spouseEmployedHere === true ||
      emp.spouse_employed_here === true ||
      String(emp.spouse_employed_here) === '1' ||
      String(emp.spouseEmployedHere) === '1';
    const empGenderLower = String(emp.gender || '').toLowerCase().trim();
    const isFemaleEmployee =
      empGenderLower === 'female' || empGenderLower === 'أنثى' || empGenderLower === 'انثى' || empGenderLower === 'f';
    const blockFamily = spouseWorksHere && isFemaleEmployee;

    const mStatus = String(emp.maritalStatus || emp.marital_status || '').toLowerCase().trim();
    const isSingle = mStatus === 'single' || mStatus === 'أعزب' || mStatus === 'مطلق' || mStatus === 'divorced' || mStatus === 'أرمل' || mStatus === 'widow';
    const isMarried = !isSingle && (mStatus === 'married' || mStatus === 'متزوج' || mStatus === 'متأهل');
    const spouseAllow = isMarried && !blockFamily ? spouseAllowanceDefault : 0;

    let rawChildren: any[] = [];
    const chSrc = emp.childrenList || emp.children_details || emp.children_json;
    if (Array.isArray(chSrc)) rawChildren = chSrc;
    else if (typeof chSrc === 'string') {
      try { rawChildren = JSON.parse(chSrc); } catch {}
    }
    const refDate = new Date(selectedYear, selectedMonth - 1, 28);
    const validChildren = (Array.isArray(rawChildren) ? rawChildren : []).filter((c) => {
      if (!c || !c.dob) return false;
      const dt = new Date(String(c.dob));
      return !isNaN(dt.getTime()) && dt.getFullYear() > 1950;
    });
    const under18 = blockFamily
      ? []
      : validChildren.filter((c) => {
          const b = new Date(String(c.dob));
          const eighteenth = new Date(b.getFullYear() + 18, b.getMonth(), b.getDate());
          return refDate < eighteenth;
        });
    const childAllow = under18.length * childAllowanceDefault;
    const family_allowance = adj.familyAllowance !== undefined ? Number(adj.familyAllowance) : spouseAllow + childAllow;

    const allowances_total =
      phone_allowance +
      cert_allowance +
      fixed_transportation +
      transportation +
      fixed_bonus +
      bonus +
      fixed_incentives +
      incentives +
      family_allowance;

    const other_addition_non_taxable = Number(adj.otherAdditionNonTaxable ?? adj.other_addition_non_taxable ?? 0);
    const gross_salary = current_month_basic + allowances_total + other_addition_non_taxable;

    const empBranch = emp.branch || emp.branch_en || emp.branch_ar || emp.office || emp.location_en || '';
    const empLocation = emp.location || emp.location_en || emp.location_ar || emp.city || '';
    const isKurdistan = isKurdistanLocation(empLocation, empBranch);

    const taxInput: any = {
      id: emp.id,
      full_name_ar: emp.fullNameAr || emp.full_name_ar || emp.fullName || '',
      full_name_en: emp.fullNameEn || emp.full_name_en || emp.name || '',
      basic_salary: current_month_basic,
      ss_base_salary: Number(emp.ssBaseSalary ?? emp.ss_base_salary ?? basic_salary),
      gender: isFemaleEmployee ? 'female' : 'male',
      marital_status: isMarried ? 'married' : mStatus || 'single',
      children_count: validChildren.length,
      spouse_has_income: spouseWorksHere,
      is_ss_tax_exempt: isExemptFromSsTax,
      is_retired: isRetired,
      branch: empBranch,
      location: empLocation,
      region: isKurdistan ? 'KURDISTAN' : 'IRAQ',
      allowances: {
        fixed_transport: fixed_transportation,
        transport: transportation,
        phone: phone_allowance,
        cert: cert_allowance,
        overtime,
        fixed_bonus: fixed_bonus,
        bonus,
        fixed_incentives: fixed_incentives,
        incentives,
        family: family_allowance,
      },
    };

    const combinedCalc = calculateCombinedPayrollTaxAndSecurity(taxInput, legalSettings, taxBrackets);
    const isDec2026 = selectedYear === 2026 && selectedMonth === 12;
    const dec2026SsTaxOverride = isDec2026 ? getDec2026SsTaxOverride(emp) : null;
    const auto_social_security =
      dec2026SsTaxOverride !== null
        ? dec2026SsTaxOverride.ss
        : isExemptFromSsTax || isRetired
          ? 0
          : Number(combinedCalc.item_5_employee_ss_amount || 0);
    const social_security =
      adj.socialSecurity !== undefined
        ? Number(adj.socialSecurity)
        : auto_social_security;
    const customTaxRate = parseFloat(appSettings['income_tax_rate_default'] || '');
    const auto_income_tax =
      dec2026SsTaxOverride !== null
        ? dec2026SsTaxOverride.tax
        : isExemptFromSsTax
          ? 0
          : !isNaN(customTaxRate) && customTaxRate > 0
            ? Math.round(basic_salary * (customTaxRate / 100))
            : Number(combinedCalc.item_16_monthly_tax || 0);
    const income_tax = adj.incomeTax !== undefined ? Number(adj.incomeTax) : auto_income_tax;
    const baseInsurance = Number(appSettings['insurance_deduction_default']) || 10700;
    const activeInsuredDays = isHireMonth || isExitMonth ? 30 - nonWorkingAbsenceDays : 30;
    const autoInsurance = isExemptFromSsTax ? 0 : activeInsuredDays >= 30 ? baseInsurance : Math.round((baseInsurance / 30) * activeInsuredDays);
    const insurance = adj.insurance !== undefined ? Number(adj.insurance) : autoInsurance;
    const loan_payment =
      adj.loanPayment !== undefined || adj.loan_payment !== undefined
        ? Number(adj.loanPayment !== undefined ? adj.loanPayment : adj.loan_payment)
        : Number(emp.loanPayment ?? emp.loan_payment ?? 0);
    const other_deductions =
      adj.otherDeductions !== undefined || adj.other_deductions !== undefined
        ? Number(adj.otherDeductions !== undefined ? adj.otherDeductions : adj.other_deductions)
        : Number(emp.otherDeductions ?? emp.other_deductions ?? 0);
    const total_deductions = social_security + income_tax + insurance + loan_payment + other_deductions;
    const rawNet = Math.max(0, gross_salary - total_deductions);
    const net_salary = roundToNearest1000(rawNet);

    return {
      badge_no: emp.badgeNo || emp.badge_no || emp.employeeId || '',
      allowance_deduction_10,
      branch: emp.branch || emp.branch_en || emp.location_en || '',
      employee_name_en: emp.fullNameEn || emp.full_name_en || emp.name || '',
      position_en: emp.positionEn || emp.position_en || emp.position || emp.jobTitle || '',
      department_en: emp.departmentEn || emp.department_en || emp.department || '',
      start_date: hireStr || '',
      basic_salary,
      current_month_basic,
      phone_allowance,
      fixed_incentives,
      incentives,
      fixed_transportation,
      transportation,
      fixed_bonus,
      bonus,
      family_allowance,
      cert_allowance,
      allowances_total,
      other_addition_non_taxable,
      gross_salary,
      social_security,
      income_tax,
      insurance,
      loan_payment,
      absence_days,
      other_deductions,
      total_deductions,
      net_salary,
      employee_name_ar: emp.fullNameAr || emp.full_name_ar || emp.fullName || '',
      children_count: validChildren.length,
      marital_status: emp.maritalStatus || emp.marital_status || '',
      children_allowance: childAllow,
      spouse_allowance: spouseAllow,
    };
  });
}

function buildParsedSheetFromRows(rows: any[], sheetName: string): ParsedSheet {
  const headerArray = PAYROLL_COLUMNS.map((c) => c.header);
  const rawRows: unknown[][] = [headerArray];
  const rawFormattedRows: string[][] = [headerArray];
  const records: ParsedRecord[] = [];

  rows.forEach((row, idx) => {
    const rowArr: unknown[] = [];
    const fmtArr: string[] = [];
    const cells: Record<number, RawCellValue> = {};

    PAYROLL_COLUMNS.forEach((col, colIdx) => {
      const val = row[col.key] ?? '';
      const isBlank = val === '' || val === null || val === undefined;
      const formatted = isBlank
        ? ''
        : col.type === 'number'
          ? Number(val).toLocaleString('en-US')
          : String(val);

      rowArr.push(val);
      fmtArr.push(formatted);
      cells[colIdx] = {
        raw: val,
        formatted,
        isBlank,
        isFormulaError: false,
        cellType: col.type === 'number' ? 'n' : 's',
      };
    });

    rawRows.push(rowArr);
    rawFormattedRows.push(fmtArr);
    records.push({
      excelRowNumber: idx + 2,
      cells,
    });
  });

  const columns: ColumnInfo[] = PAYROLL_COLUMNS.map((col, colIdx) => {
    const samples: string[] = [];
    let nonEmptyCount = 0;
    for (const rec of records) {
      const cell = rec.cells[colIdx];
      if (cell && !cell.isBlank) {
        nonEmptyCount++;
        if (samples.length < 3) samples.push(cell.formatted);
      }
    }
    return {
      index: colIdx,
      header: col.header,
      normalizedHeader: normalizeHeader(col.header),
      inferredType: col.type,
      sampleValues: samples,
      nonEmptyCount,
    };
  });

  return {
    name: sheetName,
    totalRows: rawRows.length,
    headerRowIndex: 0,
    rawRows,
    rawFormattedRows,
    columns,
    records,
  };
}

export async function buildHrisSystemPayrollFile(
  employees: any[],
  selectedYear: number,
  selectedMonth: number,
  contextAppSettings?: Record<string, string>
): Promise<{ file: UploadedPayrollFile; isFinalized: boolean; employeeCount: number }> {
  let rows: any[] = [];
  let isFinalized = false;

  try {
    const savedFin = localStorage.getItem('vitas_payroll_finalized_periods');
    if (savedFin) {
      const localPeriods = JSON.parse(savedFin);
      if (Array.isArray(localPeriods)) {
        const match = localPeriods.find(
          (p: any) =>
            Number(p.year) === selectedYear &&
            Number(p.month) === selectedMonth &&
            p.isLocked !== false &&
            Array.isArray(p.rows) &&
            p.rows.length > 0
        );
        if (match) {
          rows = match.rows;
          isFinalized = true;
        }
      }
    }
  } catch { /* ignore */ }

  if (rows.length === 0) {
    try {
      const finRes = await fetch('/api/payroll/finalized-periods');
      if (finRes.ok) {
        const data = await finRes.json();
        const periods = Array.isArray(data) ? data : data?.periods;
        if (Array.isArray(periods)) {
          const match = periods.find(
            (p: any) =>
              Number(p.year) === selectedYear &&
              Number(p.month) === selectedMonth &&
              p.isLocked !== false &&
              Array.isArray(p.rows) &&
              p.rows.length > 0
          );
          if (match) {
            rows = match.rows;
            isFinalized = true;
          }
        }
      }
    } catch { /* fallback to live computation */ }
  }

  if (rows.length === 0) {
    rows = await computeLiveHrisPayrollRows(employees, selectedYear, selectedMonth, contextAppSettings);
  }

  const sheetName = `HRIS_${selectedYear}_${String(selectedMonth).padStart(2, '0')}`;
  const parsedSheet = buildParsedSheetFromRows(rows, sheetName);

  return {
    isFinalized,
    employeeCount: rows.length,
    file: {
      id: 'hr',
      fileName: `HRIS System Payroll (${selectedYear}-${String(selectedMonth).padStart(2, '0')})`,
      fileSize: 0,
      buffer: new ArrayBuffer(0),
      sheetNames: [sheetName],
      selectedSheet: sheetName,
      headerRowIndex: 0,
      parsedSheet,
      uploadedAt: new Date(),
    },
  };
}
