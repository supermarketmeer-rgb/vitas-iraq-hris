/**
 * Utility for localizing Branch and Office names across the application.
 * Ensures consistent, high-fidelity English and Arabic names for all Iraqi branches.
 */
import { getUserEffectivePermissions } from './permissionHelper';

export const BRANCH_NAMES_MAP: Record<string, { ar: string; en: string }> = {
  // Baghdad offices / branches
  'بغداد_المنصور': { ar: 'بغداد - المنصور', en: 'Baghdad - Mansour' },
  'بغداد - المنصور': { ar: 'بغداد - المنصور', en: 'Baghdad - Mansour' },
  'المنصور': { ar: 'المنصور', en: 'Mansour' },
  'Mansour': { ar: 'المنصور', en: 'Mansour' },

  'بغداد_الوحدة': { ar: 'بغداد - الوحدة', en: 'Baghdad - Wehda' },
  'بغداد - الوحدة': { ar: 'بغداد - الوحدة', en: 'Baghdad - Wehda' },
  'الوحدة': { ar: 'الوحدة', en: 'Wehda' },
  'Wehda': { ar: 'الوحدة', en: 'Wehda' },

  'بغداد_الكرادة': { ar: 'بغداد - الكرادة', en: 'Baghdad - Karrada' },
  'بغداد - الكرادة': { ar: 'بغداد - الكرادة', en: 'Baghdad - Karrada' },
  'الكرادة': { ar: 'الكرادة', en: 'Karrada' },
  'Karrada': { ar: 'الكرادة', en: 'Karrada' },

  'بغداد_الشعب': { ar: 'بغداد - الشعب', en: 'Baghdad - Shaab' },
  'بغداد - الشعب': { ar: 'بغداد - الشعب', en: 'Baghdad - Shaab' },
  'الشعب': { ar: 'الشعب', en: 'Shaab' },
  'Shaab': { ar: 'الشعب', en: 'Shaab' },

  'بغداد': { ar: 'بغداد', en: 'Baghdad' },
  'Baghdad': { ar: 'بغداد', en: 'Baghdad' },

  // Wasit / Kut
  'الكوت': { ar: 'الكوت', en: 'Kut' },
  'كوت': { ar: 'الكوت', en: 'Kut' },
  'Kut': { ar: 'الكوت', en: 'Kut' },
  'واسط': { ar: 'واسط', en: 'Wasit' },
  'Wasit': { ar: 'واسط', en: 'Wasit' },
  'فرع واسط': { ar: 'فرع واسط', en: 'Wasit Branch' },

  // Basra
  'البصرة': { ar: 'البصرة', en: 'Basra' },
  'بصرة': { ar: 'البصرة', en: 'Basra' },
  'Basra': { ar: 'البصرة', en: 'Basra' },
  'Bassrah': { ar: 'البصرة', en: 'Basra' },
  'البصرة_المدينة': { ar: 'المدينة', en: 'Mudayna' },
  'البصرة - المدينة': { ar: 'المدينة', en: 'Mudayna' },
  'المدينة': { ar: 'المدينة', en: 'Mudayna' },
  'Bassrah-Mudayna': { ar: 'المدينة', en: 'Mudayna' },
  'Basrah-Mudayna': { ar: 'المدينة', en: 'Mudayna' },
  'Basra-Mudayna': { ar: 'المدينة', en: 'Mudayna' },
  'Basra - Mudayna': { ar: 'المدينة', en: 'Mudayna' },
  'Basrah - Mudayna': { ar: 'المدينة', en: 'Mudayna' },
  'Mudayna': { ar: 'المدينة', en: 'Mudayna' },
  'Mudaina': { ar: 'المدينة', en: 'Mudayna' },
  'فرع البصرة': { ar: 'فرع البصرة', en: 'Basra Branch' },
  'فرع البصرة - الجمهورية': { ar: 'فرع البصرة - الجمهورية', en: 'Basra - Republic Branch' },

  // Sulaymaniyah
  'السليمانية': { ar: 'السليمانية', en: 'Sulaymaniyah' },
  'سليمانية': { ar: 'السليمانية', en: 'Sulaymaniyah' },
  'Sulaymaniya': { ar: 'السليمانية', en: 'Sulaymaniyah' },
  'Sulaymaniyah': { ar: 'السليمانية', en: 'Sulaymaniyah' },
  'Slemani': { ar: 'السليمانية', en: 'Sulaymaniyah' },

  // Erbil
  'اربيل': { ar: 'أربيل', en: 'Erbil' },
  'أربيل': { ar: 'أربيل', en: 'Erbil' },
  'Erbil': { ar: 'أربيل', en: 'Erbil' },
  'هولير': { ar: 'أربيل', en: 'Erbil' },
  'Hawler': { ar: 'أربيل', en: 'Erbil' },

  // Najaf
  'النجف': { ar: 'النجف', en: 'Najaf' },
  'نجف': { ar: 'النجف', en: 'Najaf' },
  'Najaf': { ar: 'النجف', en: 'Najaf' },
  'فرع النجف': { ar: 'فرع النجف', en: 'Najaf Branch' },

  // Karbala
  'كربلاء': { ar: 'كربلاء', en: 'Karbala' },
  'كربلا': { ar: 'كربلاء', en: 'Karbala' },
  'Karbala': { ar: 'كربلاء', en: 'Karbala' },
  'Kerbala': { ar: 'كربلاء', en: 'Karbala' },
  'كربلاء_الهندية': { ar: 'الهندية', en: 'Hindia' },
  'كربلاء - الهندية': { ar: 'الهندية', en: 'Hindia' },
  'كربلاء-الهندية': { ar: 'الهندية', en: 'Hindia' },
  'Karbala-Hindia': { ar: 'الهندية', en: 'Hindia' },
  'Karbala - Hindia': { ar: 'الهندية', en: 'Hindia' },
  'Hindia': { ar: 'الهندية', en: 'Hindia' },
  'الهندية': { ar: 'الهندية', en: 'Hindia' },

  // Babylon / Babil
  'بابل_الحلة': { ar: 'الحلة', en: 'Hilla' },
  'بابل - الحلة': { ar: 'الحلة', en: 'Hilla' },
  'الحلة': { ar: 'الحلة', en: 'Hilla' },
  'Hilla': { ar: 'الحلة', en: 'Hilla' },
  'Babylon-Hilla': { ar: 'الحلة', en: 'Hilla' },
  'Babylon - Hilla': { ar: 'الحلة', en: 'Hilla' },
  'بابل_الهاشمية': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'بابل - الهاشمية': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'الهاشمية': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'Hashmiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'Hashimiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'Hashimiyah': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'Babylon-Hashmiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'Babylon - Hashmiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'Babylon-Hashimiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'Babylon - Hashimiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
  'بابل': { ar: 'بابل', en: 'Babylon' },
  'Babil': { ar: 'بابل', en: 'Babylon' },
  'Babylon': { ar: 'بابل', en: 'Babylon' },
  'فرع بابل': { ar: 'فرع بابل', en: 'Babylon Branch' },

  // Diwaniyah
  'الديوانية': { ar: 'الديوانية', en: 'Diwaniyah' },
  'ديوانية': { ar: 'الديوانية', en: 'Diwaniyah' },
  'Diwaniya': { ar: 'الديوانية', en: 'Diwaniyah' },
  'Diwaniyah': { ar: 'الديوانية', en: 'Diwaniyah' },
  'القادسية': { ar: 'القادسية', en: 'Qadisiyah' },
  'Qadisiyah': { ar: 'القادسية', en: 'Qadisiyah' },

  // Nasiriyah / Dhi Qar
  'الناصرية': { ar: 'الناصرية', en: 'Nasiriyah' },
  'ناصرية': { ar: 'الناصرية', en: 'Nasiriyah' },
  'Nassiriya': { ar: 'الناصرية', en: 'Nasiriyah' },
  'Nasiriyah': { ar: 'الناصرية', en: 'Nasiriyah' },
  'ذي قار': { ar: 'ذي قار', en: 'Dhi Qar' },
  'Dhi Qar': { ar: 'ذي قار', en: 'Dhi Qar' },

  // Maysan / Amarah
  'ميسان': { ar: 'ميسان', en: 'Maysan' },
  'Maysan': { ar: 'ميسان', en: 'Maysan' },
  'العمارة': { ar: 'العمارة', en: 'Amarah' },
  'Amarah': { ar: 'العمارة', en: 'Amarah' },

  // Kirkuk
  'كركوك': { ar: 'كركوك', en: 'Kirkuk' },
  'Kirkuk': { ar: 'كركوك', en: 'Kirkuk' },

  // Duhok
  'دهوك': { ar: 'دهوك', en: 'Duhok' },
  'Duhok': { ar: 'دهوك', en: 'Duhok' },
  'Dohuk': { ar: 'دهوك', en: 'Duhok' },

  // Mosul / Nineveh
  'الموصل': { ar: 'الموصل', en: 'Mosul' },
  'موصل': { ar: 'الموصل', en: 'Mosul' },
  'Mosul': { ar: 'الموصل', en: 'Mosul' },
  'نينوى': { ar: 'نينوى', en: 'Nineveh' },
  'Nineveh': { ar: 'نينوى', en: 'Nineveh' },

  // Anbar / Ramadi
  'الانبار': { ar: 'الأنبار', en: 'Anbar' },
  'الأنبار': { ar: 'الأنبار', en: 'Anbar' },
  'Anbar': { ar: 'الأنبار', en: 'Anbar' },
  'الرمادي': { ar: 'الرمادي', en: 'Ramadi' },
  'Ramadi': { ar: 'الرمادي', en: 'Ramadi' },

  // Muthanna / Samawa
  'المثنى': { ar: 'المثنى', en: 'Muthanna' },
  'Muthanna': { ar: 'المثنى', en: 'Muthanna' },
  'السماوة': { ar: 'السماوة', en: 'Samawa' },
  'Samawa': { ar: 'السماوة', en: 'Samawa' },

  // Diyala / Baquba
  'ديالى': { ar: 'ديالى', en: 'Diyala' },
  'Diyala': { ar: 'ديالى', en: 'Diyala' },
  'بعقوبة': { ar: 'بعقوبة', en: 'Baquba' },

  // Salahuddin
  'صلاح الدين': { ar: 'صلاح الدين', en: 'Salahuddin' },
  'Salahuddin': { ar: 'صلاح الدين', en: 'Salahuddin' },
  'تكريت': { ar: 'تكريت', en: 'Tikrit' },

  // Headquarters / General Management
  'المقر الرئيسي': { ar: 'المقر الرئيسي (الإدارة العامة)', en: 'Head Office (HQ)' },
  'الإدارة العامة': { ar: 'الإدارة العامة', en: 'General Management (HQ)' },
  'الادارة العامة': { ar: 'الإدارة العامة', en: 'General Management (HQ)' },
  'الإدارة العامة - بغداد': { ar: 'الإدارة العامة - بغداد', en: 'HQ - Baghdad' },
  'فرع الإدارة العامة': { ar: 'الإدارة العامة', en: 'General Management (HQ)' },
  'Head Office': { ar: 'المقر الرئيسي', en: 'Head Office (HQ)' },
  'HQ': { ar: 'المقر الرئيسي', en: 'Head Office (HQ)' }
};

/**
 * Returns the localized name of a branch based on active language ('ar' or 'en').
 */
export function getBranchName(
  branch?: string | null,
  branchEn?: string | null,
  language: string = 'ar'
): string {
  if (!branch && !branchEn) {
    return language === 'en' ? 'Main Office' : 'المقر الرئيسي';
  }

  const raw = String(branch || branchEn || '').trim();
  const rawEn = String(branchEn || '').trim();

  if (language === 'en') {
    // 1. Direct dictionary match by raw (Arabic or English key)
    if (BRANCH_NAMES_MAP[raw]?.en) {
      return BRANCH_NAMES_MAP[raw].en;
    }
    // 2. Direct dictionary match by rawEn
    if (rawEn && BRANCH_NAMES_MAP[rawEn]?.en) {
      return BRANCH_NAMES_MAP[rawEn].en;
    }
    // 3. If rawEn is valid English (not 'N/A', not empty, and no Arabic script)
    if (rawEn && rawEn !== 'N/A' && rawEn !== 'null' && !/[\u0600-\u06FF]/.test(rawEn)) {
      return rawEn.replace(/_/g, ' ');
    }
    // 4. Try matching partial tokens in the map
    const match = Object.keys(BRANCH_NAMES_MAP).find(k => raw.includes(k) || k.includes(raw));
    if (match && BRANCH_NAMES_MAP[match]?.en) {
      return BRANCH_NAMES_MAP[match].en;
    }
    // 5. Clean up underscores
    return raw.replace(/_/g, ' ');
  } else {
    // Arabic
    if (BRANCH_NAMES_MAP[raw]?.ar) {
      return BRANCH_NAMES_MAP[raw].ar;
    }
    if (rawEn && BRANCH_NAMES_MAP[rawEn]?.ar) {
      return BRANCH_NAMES_MAP[rawEn].ar;
    }
    const match = Object.keys(BRANCH_NAMES_MAP).find(k => raw.includes(k) || k.includes(raw));
    if (match && BRANCH_NAMES_MAP[match]?.ar) {
      return BRANCH_NAMES_MAP[match].ar;
    }
    return raw.replace(/_/g, ' ');
  }
}

/**
 * Normalizes branch/office names for robust comparisons.
 * e.g., 'مكتب الحلة', 'فرع الحلة', 'الحلة', 'بابل - الحلة' all match 'حلة'.
 */
export function normalizeBranchKey(name?: string | null): string {
  if (!name) return '';
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[_\-–—]/g, ' ')
    .replace(/\b(مكتب|فرع|محافظة|منطقة|ادارة|إدارة|office|branch)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a user or role represents a Branch / Office Manager.
 */
export function isBranchManager(user?: any, role?: string): boolean {
  if (!user && !role) return false;
  const currentRole = String(role || user?.role || '').trim();
  const jobTitle = String(user?.job_title || user?.position || user?.jobTitle || '').trim();
  const name = String(user?.name || user?.full_name || '').trim();
  const username = String(user?.username || '').trim().toLowerCase();

  if (
    currentRole === 'Branch Manager' ||
    currentRole === 'مدير فرع' ||
    currentRole === 'مدير مكتب' ||
    currentRole.includes('مدير فرع') ||
    currentRole.includes('مدير مكتب') ||
    currentRole.toLowerCase().includes('branch manager') ||
    currentRole.toLowerCase().includes('office manager')
  ) {
    return true;
  }

  if (
    jobTitle.includes('مدير فرع') ||
    jobTitle.includes('مدير مكتب') ||
    jobTitle.toLowerCase().includes('branch manager') ||
    jobTitle.toLowerCase().includes('office manager')
  ) {
    return true;
  }

  if (
    username.includes('branchmanager') ||
    username.endsWith('_manager') ||
    username.startsWith('manager_')
  ) {
    return true;
  }

  if (
    (name.includes('مدير فرع') || name.includes('مدير مكتب') || name.toLowerCase().includes('branch manager')) &&
    !name.includes('مدير الموارد البشرية') &&
    !name.includes('مدير النظام')
  ) {
    return true;
  }

  return false;
}

/**
 * Extracts the user's assigned branch / office name cleanly.
 */
export function getUserBranch(user?: any): string {
  if (!user) return '';
  return String(
    user.branch || 
    user.office_name || 
    user.officeName || 
    user.location_ar || 
    user.location || 
    user.branch_ar || 
    ''
  ).trim();
}

/**
 * Checks if an employee record matches a specific branch/office name.
 */
export function isEmployeeInBranch(emp: any, branchName: string): boolean {
  if (!branchName) return true;
  const targetKey = normalizeBranchKey(branchName);
  if (!targetKey) return true;

  const empBranch = emp.branch || emp.branch_ar || emp.location || emp.location_ar || emp.office_name || '';
  const empBranchEn = emp.branchEn || emp.branch_en || emp.location_en || '';

  const empKey = normalizeBranchKey(empBranch);
  const empKeyEn = normalizeBranchKey(empBranchEn);

  if (empKey && (empKey === targetKey || empKey.includes(targetKey) || targetKey.includes(empKey))) {
    return true;
  }
  if (empKeyEn && (empKeyEn === targetKey || empKeyEn.includes(targetKey) || targetKey.includes(empKeyEn))) {
    return true;
  }

  // Also check raw string inclusion for Arabic composite names like "مكتب الحلة" inside "الحلة"
  const rawTarget = String(branchName).trim();
  const rawEmpBranch = String(empBranch).trim();
  if (rawTarget && rawEmpBranch && (rawTarget.includes(rawEmpBranch) || rawEmpBranch.includes(rawTarget))) {
    return true;
  }

  return false;
}

/**
 * Checks if emp matches user themselves across IDs, codes, names, or usernames.
 */
export function isSelfEmployee(emp: any, user?: any): boolean {
  if (!emp || !user) return false;
  const empId = String(emp.id != null ? emp.id : '').trim();
  const empCode = String(emp.employeeId || emp.employee_id || emp.badge_no || emp.badgeNo || '').trim().toLowerCase();
  const empArName = String(emp.fullNameAr || emp.fullName || emp.name || emp.name_ar || '').trim().toLowerCase();
  const empEnName = String(emp.fullNameEn || emp.name_en || '').trim().toLowerCase();

  const userId = String(user.id != null ? user.id : '').trim();
  const userEmpId = String(user.employeeId || user.employee_id || user.originalEmployeeId || user.badge_no || user.badgeNo || '').trim().toLowerCase();
  const userName = String(user.name || user.fullNameAr || user.fullName || user.name_ar || '').trim().toLowerCase();
  const userEnName = String(user.fullNameEn || user.name_en || '').trim().toLowerCase();
  const username = String(user.username || '').trim().toLowerCase();

  if (userId && empId && userId === empId) return true;
  if (userEmpId && empCode && (userEmpId === empCode || userEmpId.replace(/[^a-z0-9]/g, '') === empCode.replace(/[^a-z0-9]/g, ''))) return true;
  if (username && empCode && (username === empCode || username.replace(/[^a-z0-9]/g, '') === empCode.replace(/[^a-z0-9]/g, ''))) return true;
  if (userName && (empArName === userName || empEnName === userName)) return true;
  if (userEnName && (empArName === userEnName || empEnName === userEnName)) return true;

  return false;
}

/**
 * Checks if emp is a subordinate of supervisor across direct reporting line, names, and IDs.
 */
export function isSubordinateOf(emp: any, supervisor?: any): boolean {
  if (!emp || !supervisor) return false;
  // If emp is supervisor themselves, not a subordinate
  if (isSelfEmployee(emp, supervisor)) return false;

  const directSup = String(emp.supervisorName || emp.supervisor_name || '').trim().toLowerCase();
  const adminSup = String(emp.adminSupervisorName || emp.admin_supervisor_name || '').trim().toLowerCase();
  const directSupId = String(emp.supervisor_employee_id || emp.supervisor_id || '').trim().toLowerCase();

  const supId = String(supervisor.id != null ? supervisor.id : '').trim();
  const supEmpId = String(supervisor.employeeId || supervisor.employee_id || supervisor.originalEmployeeId || supervisor.badge_no || supervisor.badgeNo || '').trim().toLowerCase();
  const supName = String(supervisor.name || supervisor.fullNameAr || supervisor.fullName || supervisor.name_ar || '').trim().toLowerCase();
  const supEnName = String(supervisor.fullNameEn || supervisor.name_en || '').trim().toLowerCase();

  // Match by supervisor ID / Badge Code
  if (directSupId) {
    if (supId && directSupId === supId) return true;
    if (supEmpId && (directSupId === supEmpId || directSupId.replace(/[^a-z0-9]/g, '') === supEmpId.replace(/[^a-z0-9]/g, ''))) return true;
  }

  // Match by Technical or Administrative Supervisor Name (with Arabic normalization)
  const norm = (s: string) => s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  const supCandidates = [directSup, adminSup].filter(s => s && s.length > 2 && s !== 'غير محدد');
  for (const candidateSup of supCandidates) {
    const normDirect = norm(candidateSup);
    if (supName) {
      const normSup = norm(supName);
      if (normDirect === normSup || normDirect.includes(normSup) || normSup.includes(normDirect)) return true;
    }
    if (supEnName) {
      const normSupEn = norm(supEnName);
      if (normDirect === normSupEn || normDirect.includes(normSupEn) || normSupEn.includes(normDirect)) return true;
    }
  }

  return false;
}

/**
 * Detects if the current user has Supervisor / Team Lead role or permissions.
 * Also checks if any employees report to this user in the employees table.
 */
export function isSupervisor(user?: any, role?: string, employees?: any[]): boolean {
  if (!user && !role) return false;
  const currentRole = String(role || user?.role || '').trim();
  const jobTitle = String(user?.job_title || user?.jobTitle || '').toLowerCase();

  if (
    currentRole === 'Supervisor' ||
    currentRole === 'مشرف' ||
    currentRole.includes('Supervisor') ||
    currentRole.includes('مشرف')
  ) {
    return true;
  }

  if (
    jobTitle.includes('مشرف') ||
    jobTitle.toLowerCase().includes('supervisor')
  ) {
    return true;
  }

  if (Boolean(user?.is_supervisor) || Boolean(user?.isSupervisor)) {
    return true;
  }

  // Dynamic hierarchy check: if this user has subordinates, they are automatically a supervisor!
  if (Array.isArray(employees) && employees.length > 0) {
    return employees.some(e => isSubordinateOf(e, user));
  }

  return false;
}

/**
 * Filters an employee list for the current user.
 * 1. Super Admin: Full bypass (developer - sees all records).
 * 2. HR Manager: Full view of all company employees.
 * 3. Branch Manager: Strictly scopes the list to their office employees.
 * 4. Supervisor: Strictly scopes the list to their direct subordinates + themselves.
 * 5. Regular Employee: Strictly scopes the list to themselves only.
 */
export function filterEmployeesForUser(employees: any[], user?: any, role?: string): any[] {
  if (!Array.isArray(employees)) return [];
  if (!user) return employees;

  const currentRole = String(role || user?.role || '').trim();
  const username = String(user?.username || '').trim().toLowerCase();

  // 1. Super Admin & Admin bypass (developer / full admin - unrestricted)
  if (currentRole === 'Super Admin' || currentRole === 'Admin' || username === 'admin' || user?.id === 1 || user?.id === '1') {
    return employees;
  }

  // 2. General Manager & HR Manager bypass (executives & HR directors - company-wide access)
  const jobTitleStr = String(user?.job_title || user?.jobTitle || '').toLowerCase();
  if (
    currentRole === 'HR Manager' || 
    currentRole === 'General Manager' || 
    username === 'hrmanager' ||
    jobTitleStr.includes('مدير عام') ||
    jobTitleStr.includes('المدير العام') ||
    jobTitleStr.includes('general manager') ||
    jobTitleStr.includes('ceo') ||
    jobTitleStr.includes('مدير الموارد البشرية') ||
    jobTitleStr.includes('hr manager') ||
    jobTitleStr.includes('hr director')
  ) {
    return employees;
  }

  // 2b. Data Entry, HR Officer & HR Management Staff bypass (need company-wide access to manage/enter employee data)
  if (
    currentRole === 'Data Entry' ||
    currentRole === 'HR Officer' ||
    currentRole === 'HR Staff' ||
    currentRole.includes('مدخل بيانات') ||
    currentRole.includes('الموارد البشرية') ||
    currentRole.includes('التوظيف') ||
    jobTitleStr.includes('data entry') ||
    jobTitleStr.includes('مدخل بيانات') ||
    jobTitleStr.includes('hr officer') ||
    jobTitleStr.includes('ضابط موارد') ||
    jobTitleStr.includes('موظف موارد بشرية') ||
    jobTitleStr.includes('التوظيف') ||
    jobTitleStr.includes('hr-') ||
    (!isBranchManager(user, role) && (user?.can_manage_employees === 1 || user?.can_manage_employees === true)) ||
    // HR Officer role pattern: "HR Officer-HR-N"
    /^hr officer/i.test(String(user?.job_title || user?.jobTitle || ''))
  ) {
    return employees;
  }

  // 3. Branch Manager scope
  if (isBranchManager(user, role)) {
    const branch = getUserBranch(user);
    if (!branch) return employees;
    return employees.filter(emp => isEmployeeInBranch(emp, branch));
  }

  // 4. Supervisor / Team Lead scope (Subordinates + Supervisor themselves)
  const subordinates = employees.filter(emp => isSubordinateOf(emp, user));
  const hasSubordinates = subordinates.length > 0;
  const userIsSupervisor = hasSubordinates || isSupervisor(user, role, employees);

  if (userIsSupervisor) {
    const selfEmp = employees.find(emp => isSelfEmployee(emp, user));
    const result: any[] = [];
    if (selfEmp) {
      result.push(selfEmp);
    }
    subordinates.forEach(sub => {
      if (!result.some(e => String(e.id) === String(sub.id))) {
        result.push(sub);
      }
    });
    return result;
  }

  // 5. Regular Employee scope (Strictly self only)
  const selfEmp = employees.find(emp => isSelfEmployee(emp, user));
  if (selfEmp) {
    return [selfEmp];
  }

  return employees;
}

/**
 * Filters system notifications for a Branch Manager.
 * Ensures notifications pertaining to other branches are not mixed in,
 * while keeping branch-relevant alerts, employees' alerts, and general company announcements.
 */
function classifyNotificationDomains(notif: any): string[] {
  const link = String(notif?.link_url || notif?.actionUrl || '').toLowerCase();
  const text = `${notif?.title || ''} ${notif?.message || ''} ${notif?.target_audience || ''} ${link}`.toLowerCase();
  const domains: string[] = [];

  if (
    link.includes('recruit') || link.includes('candidate') || link.includes('vacancy') ||
    /توظيف|مرشح|مرشحين|مقابلة|مقابلات|شاغر|شواغر|عرض وظيفي|لجنة|recruit|candidate|interview|vacancy|hiring|job offer/.test(text)
  ) {
    domains.push('recruitment');
  }
  if (
    link.includes('payroll') || link.includes('pay-') || link.includes('incentive') || link.includes('tax') ||
    /راتب|رواتب|بيرول|حافز|حوافز|ضريبة|ضمان|سلفة|استقطاع|مكافأة|نقل المبالغ|payroll|salary|incentive|tax|social security|allowance|deduction|bank transfer/.test(text)
  ) {
    domains.push('payroll');
  }
  if (
    link.includes('leave') || link.includes('att-') || link.includes('attendance') ||
    /إجازة|اجازة|إجازات|اجازات|حضور|غياب|بصمة|تأخير|دوام|مغادرة|leave|attendance|absence|fingerprint|tardy/.test(text)
  ) {
    domains.push('attendance');
  }
  if (
    link.includes('archive') || link.includes('expiry') ||
    /أرشيف|ارشيف|وثيقة|وثائق|عقد|عقود|انتهاء الصلاحية|منتهية الصلاحية|قريبة الانتهاء|archive|document|contract|expiry|expired/.test(text)
  ) {
    domains.push('archive');
  }
  if (
    link.includes('emp-') || link.includes('employee') ||
    /موظف|موظفين|مدخل بيانات|إدخال بيانات|ادخال بيانات|تحديث بيانات|استقالة|إنهاء خدمة|تنقلات|ترفيع|مباشرة|employee|staff|data entry|onboarding|resign|termination|transfer|promotion/.test(text)
  ) {
    domains.push('employees');
  }
  if (
    link.includes('perf-') || link.includes('appraisal') ||
    /تقييم|أداء|اداء|تدريب|appraisal|performance|training/.test(text)
  ) {
    domains.push('performance');
  }
  if (
    link.includes('asset') ||
    /عهدة|عهد|أصل|أصول|asset|custody/.test(text)
  ) {
    domains.push('assets');
  }
  if (
    link.includes('driver') ||
    /سائق|سائقين|مركبة|آلية|اليات|driver|vehicle/.test(text)
  ) {
    domains.push('drivers');
  }
  if (
    link.includes('risk') || link.includes('compliance') ||
    /مخاطر|امتثال|تدقيق|risk|compliance|audit/.test(text)
  ) {
    domains.push('risk');
  }
  if (
    link.includes('sys-') || link.includes('settings') || link.includes('users') ||
    /إعدادات|اعدادات|مستخدم|مستخدمين|صلاحيات|جلسات|نسخ احتياطي|settings|permission|session|backup/.test(text)
  ) {
    domains.push('settings');
  }

  return domains;
}

export function filterNotificationsForUser(
  notifications: any[],
  user?: any,
  role?: string,
  scopedEmployees?: any[]
): any[] {
  if (!Array.isArray(notifications)) return [];

  const resolvedRole = String(role || user?.role || '').trim();
  const username = String(user?.username || '').toLowerCase();
  const isFullAdmin =
    resolvedRole === 'Super Admin' ||
    resolvedRole === 'Admin' ||
    resolvedRole === 'General Manager' ||
    resolvedRole === 'HR Manager' ||
    username === 'admin' ||
    username === 'hrmanager' ||
    user?.id === 1 ||
    user?.id === '1';

  if (isFullAdmin) return notifications;

  const effectivePerms = getUserEffectivePermissions(user || null, resolvedRole || 'Employee');
  const branchMgr = isBranchManager(user, resolvedRole);
  const branch = getUserBranch(user);
  const branchKey = normalizeBranchKey(branch);
  const scopedEmpNames = Array.isArray(scopedEmployees)
    ? scopedEmployees.map(e => String(e.fullNameAr || e.fullName || e.name || e.full_name_ar || '').toLowerCase()).filter(Boolean)
    : [];

  const userIdentifiers = [
    user?.id ? String(user.id).toLowerCase() : '',
    user?.employeeId ? String(user.employeeId).toLowerCase() : '',
    user?.badgeNo ? String(user.badgeNo).toLowerCase() : '',
    user?.name ? String(user.name).toLowerCase() : '',
    username
  ].filter(v => v.length >= 1);

  return notifications.filter(notif => {
    const text = `${notif.title || ''} ${notif.message || ''}`.toLowerCase();

    // 1. User-targeted notifications: only show to that specific user (supports comma-separated IDs)
    if (notif.user_id !== null && notif.user_id !== undefined && String(notif.user_id).trim() !== '') {
      const targetUids = String(notif.user_id).toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
      const matchesUser = userIdentifiers.some(id => targetUids.includes(id));
      return matchesUser;
    }

    // 2. Branch Manager scope check (branch + scoped employees)
    if (branchMgr) {
      if (notif.type === 'news' || notif.type === 'info') {
        const otherBranches = ['بغداد', 'البصرة', 'النجف', 'الحلة', 'الكوت', 'كربلاء', 'السليمانية', 'أربيل', 'الموصل'];
        const mentionsOtherBranch = otherBranches.some(b => {
          const bKey = normalizeBranchKey(b);
          return bKey !== branchKey && text.includes(bKey);
        });
        if (mentionsOtherBranch && !text.includes(branchKey)) {
          return false;
        }
      } else {
        const matchesBranch = Boolean(branchKey && text.includes(branchKey));
        const matchesScopedEmp = scopedEmpNames.some(name => name.length > 2 && text.includes(name));
        if (!matchesBranch && !matchesScopedEmp) {
          return false;
        }
      }
    }

    // 3. General company news is visible to all (subject to branch check above)
    if (notif.type === 'news') {
      return true;
    }

    // 4. Personal notifications mentioning the current user directly
    const mentionsCurrentUser = userIdentifiers.some(id => id.length > 2 && text.includes(id));
    if (mentionsCurrentUser) {
      return true;
    }

    // 5. Role / Module permission domain filtering
    const domains = classifyNotificationDomains(notif);
    if (domains.length > 0) {
      return domains.some(domain => Boolean((effectivePerms as any)[domain]));
    }

    // 6. Regular Employee with no module domains matched: only personal/news alerts
    if (resolvedRole === 'Employee' && !effectivePerms.employees && !effectivePerms.recruitment && !effectivePerms.payroll) {
      return false;
    }

    return true;
  });
}
