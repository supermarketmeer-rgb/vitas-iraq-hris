import { UserProfile } from '../types';

export interface UserEffectivePermissions {
  isSuperAdmin: boolean;
  hasExplicitPerms?: boolean;
  employees: boolean;
  attendance: boolean;
  payroll: boolean;
  recruitment: boolean;
  reports: boolean;
  performance: boolean;
  assets: boolean;
  archive: boolean;
  drivers: boolean;
  risk: boolean;
  settings: boolean;
  support: boolean;
  rawModules?: Record<string, any>;
}

export type PermissionAccessLevel = 'write' | 'read' | 'none';

/**
 * Resolves the accurate effective permissions for the current user across all sources:
 * 1. Super Admin role bypass
 * 2. Fine-grained modulePermissions on UserProfile
 * 3. vitas_custom_employee_permissions in localStorage
 * 4. vitas_custom_users in localStorage
 * 5. can_manage_* flags from database
 * 6. Role-based fallback defaults
 */
export function getUserEffectivePermissions(
  currentUser: UserProfile | null,
  currentRole: string
): UserEffectivePermissions {
  const isSuperAdmin = currentRole === 'Super Admin' || currentUser?.role === 'Super Admin';

  if (isSuperAdmin) {
    return {
      isSuperAdmin: true,
      employees: true,
      attendance: true,
      payroll: true,
      recruitment: true,
      reports: true,
      performance: true,
      assets: true,
      archive: true,
      drivers: true,
      risk: true,
      settings: true,
      support: true,
      rawModules: {}
    };
  }

  // 1. Authoritative server/profile permissions ALWAYS take sole precedence when present
  // (Prevents stale localStorage entries from leaking extra modules onto a user)
  let perms: Record<string, any> = {};
  let hasServerAllowedScreens = false;

  if ((currentUser as any)?.allowed_screens) {
    try {
      const parsed = typeof (currentUser as any).allowed_screens === 'string'
        ? JSON.parse((currentUser as any).allowed_screens)
        : (currentUser as any).allowed_screens;
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        perms = { ...parsed };
        hasServerAllowedScreens = true;
      }
    } catch (e) {}
  }

  if (!hasServerAllowedScreens && currentUser?.modulePermissions && typeof currentUser.modulePermissions === 'object' && Object.keys(currentUser.modulePermissions).length > 0) {
    perms = { ...currentUser.modulePermissions };
    hasServerAllowedScreens = true;
  }

  // 2. Only fall back to legacy localStorage caches if the server profile has NO allowed_screens
  if (!hasServerAllowedScreens && typeof window !== 'undefined' && currentUser) {
    try {
      const rawUsers = localStorage.getItem('vitas_custom_users');
      if (rawUsers && currentUser) {
        const usersMap = JSON.parse(rawUsers);
        const uMatch = Object.values(usersMap).find((u: any) => 
          (u?.username && String(currentUser.email || currentUser.name || '').toLowerCase().includes(String(u.username).toLowerCase())) ||
          (u?.employeeId && String(u.employeeId).toUpperCase() === String(currentUser.employeeId || '').toUpperCase())
        );
        if (uMatch && (uMatch as any).modules) {
          perms = { ...perms, ...(uMatch as any).modules };
        }
      }
    } catch (e) {
      console.error(e);
    }

    try {
      const raw = localStorage.getItem('vitas_custom_employee_permissions');
      if (raw) {
        const map = JSON.parse(raw);
        const userKey = String(currentUser.id || currentUser.employeeId || '').toUpperCase();
        const cleanEmpId = userKey.replace(/[^A-Z0-9]/g, '');
        const cleanUser = String(currentUser.name || currentUser.email || '').toLowerCase();

        const match = map[userKey] || Object.entries(map).find(([k, v]: any) => {
          const pEmpId = String(v?.employeeId || k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
          const pName = String(v?.employeeName || '').toLowerCase();
          const pNameEn = String(v?.employeeNameEn || '').toLowerCase();
          const pUsername = String(v?.username || '').toLowerCase();
          return (
            (cleanEmpId && (pEmpId === cleanEmpId || cleanEmpId.includes(pEmpId) || pEmpId.includes(cleanEmpId))) ||
            (pUsername && cleanUser.includes(pUsername)) ||
            (pName && cleanUser.includes(pName)) ||
            (pNameEn && cleanUser.includes(pNameEn))
          );
        })?.[1];

        if (match && match.modules) {
          perms = { ...perms, ...match.modules };
        }
      }
    } catch (e) {
      console.error(e);
    }

    try {
      const rawDbUsers = localStorage.getItem('vitas_db_users');
      if (rawDbUsers && currentUser) {
        const dbUsersList = JSON.parse(rawDbUsers);
        if (Array.isArray(dbUsersList)) {
          const curEmail = String(currentUser.email || '').toLowerCase();
          const curUser = String(currentUser.name || '').toLowerCase();
          const curEmpId = String(currentUser.employeeId || currentUser.id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

          const uMatch = dbUsersList.find((u: any) => {
            const uEmail = String(u.email || '').toLowerCase();
            const uName = String(u.full_name || u.name || '').toLowerCase();
            const uUsername = String(u.username || '').toLowerCase();
            const uEmp = String(u.employee_id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            return (
              (uEmail && (uEmail === curEmail || curEmail.includes(uEmail))) ||
              (uUsername && (uUsername === curUser || curUser.includes(uUsername))) ||
              (uName && (uName === curUser || curUser.includes(uName))) ||
              (curEmpId && uEmp === curEmpId) ||
              (curEmail.includes('hr') && (uUsername === 'hrmanager' || uEmail.includes('hrmanager'))) ||
              (curUser.includes('hr') && (uUsername === 'hrmanager' || uEmail.includes('hrmanager')))
            );
          });

          if (uMatch && uMatch.allowed_screens) {
            try {
              const parsed = typeof uMatch.allowed_screens === 'string'
                ? JSON.parse(uMatch.allowed_screens)
                : uMatch.allowed_screens;
              if (parsed && typeof parsed === 'object') {
                perms = { ...perms, ...parsed };
              }
            } catch (e) {}
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  // 3. Check can_manage_* flags
  const hasCanManageFlags = currentUser && (
    currentUser.can_manage_employees !== undefined ||
    currentUser.can_manage_finance !== undefined ||
    currentUser.can_manage_recruitment !== undefined ||
    currentUser.can_manage_settings !== undefined
  );

  const isAdminRole = currentRole === 'Admin' || 
    currentUser?.role === 'Admin' || 
    currentUser?.can_manage_users === 1;

  const isBranchManagerRole = currentRole === 'Branch Manager' ||
    currentUser?.role === 'Branch Manager' ||
    currentRole === 'مدير فرع' ||
    currentRole === 'مدير مكتب' ||
    String(currentRole).includes('مدير فرع') ||
    String(currentRole).includes('مدير مكتب') ||
    (currentUser?.job_title && (
      String(currentUser.job_title).includes('مدير فرع') ||
      String(currentUser.job_title).includes('مدير مكتب') ||
      String(currentUser.job_title).toLowerCase().includes('branch manager') ||
      String(currentUser.job_title).toLowerCase().includes('office manager')
    ));

  const isHRManagerRole = !isBranchManagerRole && (
    currentRole === 'HR Manager' || 
    currentUser?.role === 'HR Manager' || 
    currentRole === 'مدير الموارد البشرية' ||
    (currentUser?.role && (String(currentUser.role).includes('مدير الموارد البشرية') || String(currentUser.role).toLowerCase() === 'hr manager')) ||
    (currentUser?.job_title && (String(currentUser.job_title).includes('مدير الموارد البشرية') || String(currentUser.job_title).toLowerCase().includes('hr manager') || String(currentUser.job_title).toLowerCase().includes('hr director'))) ||
    (currentUser?.name && String(currentUser.name).includes('مدير الموارد البشرية'))
  );

  const isSupervisorRole = 
    currentRole === 'Supervisor' || 
    currentUser?.role === 'Supervisor' || 
    currentRole === 'مشرف' ||
    (currentUser?.role && (String(currentUser.role).includes('مشرف') || String(currentUser.role).toLowerCase() === 'supervisor')) ||
    (currentUser?.job_title && (String(currentUser.job_title).includes('مشرف') || String(currentUser.job_title).toLowerCase().includes('supervisor')));

  const isRecruiterRole = currentRole === 'Recruiter';
  const isDeptHeadRole = currentRole === 'Department Head';
  const isITAdminRole = currentRole === 'IT Admin';
  const isEmployeeRole = currentRole === 'Employee';

  const hasExplicitPerms = Object.entries(perms).some(([, v]) => v === 'write' || v === 'read' || v === true);

  const isAnyActive = (keys: string[]) => {
    return keys.some(k => perms[k] === 'write' || perms[k] === 'read' || perms[k] === true);
  };

  const hasActivePrefix = (prefix: string) => {
    return Object.entries(perms).some(([k, v]) => k.startsWith(prefix) && (v === 'write' || v === 'read' || v === true));
  };

  return {
    isSuperAdmin: false,
    hasExplicitPerms,
    rawModules: perms,
    employees: hasExplicitPerms 
      ? Boolean(isAnyActive(['employees', 'cat-3-emp']) || hasActivePrefix('emp-')) 
      : (hasCanManageFlags ? Boolean(currentUser?.can_manage_employees) : (isHRManagerRole || isDeptHeadRole || isBranchManagerRole || isSupervisorRole)),
    
    attendance: hasExplicitPerms 
      ? Boolean(isAnyActive(['attendance', 'cat-4-leave']) || hasActivePrefix('leave-')) 
      : (isHRManagerRole || isDeptHeadRole || isEmployeeRole || isBranchManagerRole || isSupervisorRole),
    
    payroll: hasExplicitPerms 
      ? Boolean(isAnyActive(['payroll', 'cat-5-payroll']) || hasActivePrefix('payroll-') || hasActivePrefix('pay-')) 
      : (hasCanManageFlags ? Boolean(currentUser?.can_manage_finance) : false),
    
    recruitment: hasExplicitPerms 
      ? Boolean(isAnyActive(['recruitment', 'cat-6-recruit']) || hasActivePrefix('recruit-')) 
      : (hasCanManageFlags ? Boolean(currentUser?.can_manage_recruitment) : isRecruiterRole),
    
    reports: hasExplicitPerms 
      ? Boolean(isAnyActive(['reports', 'cat-2-dash', 'dashboard', 'sys-dynamic-reports']) || hasActivePrefix('dash-')) 
      : (isHRManagerRole || isITAdminRole || isBranchManagerRole || isSupervisorRole),
    
    performance: hasExplicitPerms 
      ? Boolean(isAnyActive(['performance', 'cat-7-perf']) || hasActivePrefix('perf-') || perms.recruitment) 
      : isSupervisorRole,
    
    assets: hasExplicitPerms 
      ? Boolean(isAnyActive(['assets', 'cat-8-assets']) || hasActivePrefix('asset-') || hasActivePrefix('doc-')) 
      : isSupervisorRole,
    
    archive: hasExplicitPerms 
      ? Boolean(isAnyActive(['archive', 'cat-12-archive', 'cat-9-archive']) || hasActivePrefix('archive-')) 
      : false,
    
    drivers: hasExplicitPerms 
      ? Boolean(isAnyActive(['drivers', 'cat-drivers']) || hasActivePrefix('drivers-')) 
      : isITAdminRole,
    
    risk: hasExplicitPerms 
      ? Boolean(isAnyActive(['risk', 'cat-9-risk']) || hasActivePrefix('risk-') || hasActivePrefix('sec-') || isAdminRole) 
      : (isAdminRole || isITAdminRole),
    
    settings: hasExplicitPerms 
      ? Boolean(isAnyActive(['settings', 'cat-10-sys']) || Object.entries(perms).some(([k, v]) => k.startsWith('sys-') && k !== 'sys-dynamic-reports' && (v === 'write' || v === 'read' || v === true))) 
      : (hasCanManageFlags ? Boolean(currentUser?.can_manage_settings) : isITAdminRole),
    
    // Support & Help Desk: when explicit per-user permissions are configured, only grant if explicitly selected
    support: hasExplicitPerms
      ? Boolean(isAnyActive(['support', 'cat-11-support']) || hasActivePrefix('supp-') || hasActivePrefix('support-'))
      : (perms['cat-11-support'] !== 'none' && perms['support'] !== 'none' && perms['cat-11-support'] !== false && perms['support'] !== false)
  };
}

/**
 * Checks whether a specific module inside a category is permitted for the user.
 */
export function isModuleAuthorized(
  catId: string,
  moduleId: string,
  perms: UserEffectivePermissions,
  currentRole: string
): boolean {
  // Developer-only module: Settings & Security is strictly for the developer and must NEVER be visible or accessible to any user regardless of permissions
  if (moduleId === 'sys-settings-security' || moduleId === 'settings-security') {
    return false;
  }

  if (perms.isSuperAdmin) return true;

  // Admin users are always authorized to manage user roles and permissions
  if ((currentRole === 'Admin' || currentRole === 'Super Admin') && (moduleId === 'sec-roles-permissions' || moduleId === 'sec-edit-role')) {
    return true;
  }

  // Category 3: Supervisors, Exceptions & HODs Management
  if (moduleId === 'emp-management-tables') {
    if (perms.hasExplicitPerms) {
      const val = perms.rawModules?.[moduleId];
      if (val === 'write' || val === 'read' || val === true) return true;
      if (val === 'none' || val === false) return false;
      const catVal = perms.rawModules?.['cat-3-emp'] || perms.rawModules?.['employees'];
      if (catVal === 'write' || catVal === 'read' || catVal === true) return true;
      return false;
    }
    if (
      perms.isSuperAdmin ||
      currentRole === 'Admin' ||
      currentRole === 'Super Admin' ||
      currentRole.includes('HR') ||
      currentRole.includes('Manager')
    ) {
      return true;
    }
  }

  // Branch Manager Scope Rules
  const isBranchManagerRole = 
    currentRole === 'Branch Manager' || 
    currentRole === 'مدير فرع' || 
    currentRole === 'مدير مكتب' ||
    currentRole.includes('Branch Manager');

  if (isBranchManagerRole && !perms.hasExplicitPerms) {
    // 1. Completely hide Risk, Compliance and Security
    if (catId === 'cat-9-risk' || moduleId.startsWith('risk-') || moduleId.startsWith('sec-')) {
      return false;
    }
    // 2. Category 2: Dashboard & Executive -> ONLY System Overview, Employee Self Service (ESS), and Saved Reports (Dynamic Report Builder)
    if (catId === 'cat-2-dash') {
      return ['dash-overview', 'dash-ess', 'sys-dynamic-reports'].includes(moduleId);
    }
    // 3. Category 3: Employee Management -> ONLY HR Employee Directory and HR Employees Profiles
    if (catId === 'cat-3-emp') {
      return ['emp-hr-directory', 'emp-profile'].includes(moduleId);
    }
  }

  // Supervisor Scope Rules
  const isSupervisorRole = 
    currentRole === 'Supervisor' || 
    currentRole === 'مشرف' ||
    currentRole.includes('Supervisor') ||
    currentRole.includes('مشرف');

  if (isSupervisorRole && !perms.hasExplicitPerms) {
    // 1. Completely hide Risk, Compliance and Security
    if (catId === 'cat-9-risk' || moduleId.startsWith('risk-') || moduleId.startsWith('sec-')) {
      return false;
    }
    // 2. Hide Payroll (except personal payslip)
    if (catId === 'cat-5-payroll') {
      return moduleId === 'payroll-payslip';
    }
    // 3. Category 2: Dashboard & Executive -> System Overview, Employee Self Service (ESS), and Saved Reports
    if (catId === 'cat-2-dash') {
      return ['dash-overview', 'dash-ess', 'sys-dynamic-reports'].includes(moduleId);
    }
    // 4. Category 3: Employee Management -> HR Employee Directory and HR Employees Profiles (for their subordinates)
    if (catId === 'cat-3-emp') {
      return ['emp-hr-directory', 'emp-profile'].includes(moduleId);
    }
    // 5. Category 4: Leaves & Attendance -> Leave Approvals, Directory, Apply, Attendance
    if (catId === 'cat-4-leave') {
      return ['leave-directory', 'leave-approvals', 'leave-apply', 'leave-attendance', 'leave-timesheets'].includes(moduleId);
    }
    // 6. Category 8: Documents & Assets -> Document Management, EDMS Portal, My Documents, Assets
    if (catId === 'cat-8-assets') {
      return ['doc-mgmt', 'doc-edms', 'doc-my-docs', 'asset-documents', 'asset-inventory', 'asset-my-requests'].includes(moduleId);
    }
    // 7. Category 7: Performance
    if (catId === 'cat-7-perf') {
      return ['perf-reviews', 'perf-goals'].includes(moduleId);
    }
  }

  // Country Scoping Rules for Dual-Country / Regional Offices:
  // 1. Lebanon Admin only sees Lebanon module and not Iraq specific branch management
  if (currentRole === 'Lebanon_Admin') {
    if (moduleId === 'emp-branches') return false;
    if (moduleId === 'emp-regional-lebanon') return true;
  }
  // 2. Iraq Admin only sees Iraq branches and NOT Lebanon office
  if (currentRole === 'Iraq_Admin' && moduleId === 'emp-regional-lebanon') {
    return false;
  }
  // 3. HR Director & Super Admin see both countries (must respect explicit granular permissions when configured)
  if (moduleId === 'emp-regional-lebanon') {
    if (perms.hasExplicitPerms) {
      const val = perms.rawModules?.[moduleId];
      if (val === 'write' || val === 'read' || val === true) return true;
      if (val === 'none' || val === false) return false;
      const catVal = perms.rawModules?.['cat-3-emp'] || perms.rawModules?.['employees'];
      if (catVal === 'write' || catVal === 'read' || catVal === true) return true;
      return false;
    }
    if (currentRole === 'Admin' || currentRole === 'Super Admin' || currentRole === 'HR_Director' || perms.isSuperAdmin) {
      return true;
    }
  }

  // Category 1: Authentication & Security (login/demo screens) is NEVER shown to regular operational users
  if (catId === 'cat-1-auth' || moduleId.startsWith('auth-')) {
    return false;
  }

  // Resolve category and aliases for this module
  // Employee Self-Service (ESS) is automatically accessible with write access to every employee on desktop
  if (moduleId === 'dash-ess') {
    return 'write';
  }

  const { resolvedCatId, aliases } = resolveCategoryAndAlias(moduleId, catId);

  // Category 11: Support & Help Desk is only auto-enabled for users WITHOUT explicit per-user permissions
  if (!perms.hasExplicitPerms && (resolvedCatId === 'cat-11-support' || resolvedCatId === 'cat-12-support' || moduleId.startsWith('supp-') || moduleId.startsWith('support-') || moduleId.startsWith('sup-'))) {
    if (perms.rawModules) {
      if (perms.rawModules[moduleId] === 'none' || perms.rawModules[moduleId] === false) return false;
      if (perms.rawModules['cat-11-support'] === 'none' || perms.rawModules['cat-11-support'] === false) return false;
      if (perms.rawModules['support'] === 'none' || perms.rawModules['support'] === false) return false;
    }
    return true;
  }

  // 1. FIRST: Direct sub-module check (most specific — overrides category denial)
  if (perms.rawModules && moduleId in perms.rawModules) {
    const val = perms.rawModules[moduleId];
    if (val === 'write' || val === 'read' || val === true) return true;
    if (val === 'none' || val === false) return false;
  }

  // 2. Check parent category denial: if parent category is explicitly denied, deny immediately
  if (perms.rawModules) {
    const isCategoryExplicitlyDenied = aliases.some(alias => {
      const v = perms.rawModules![alias];
      return v === 'none' || v === false;
    }) || perms.rawModules[resolvedCatId] === 'none' || perms.rawModules[resolvedCatId] === false ||
       (catId && (perms.rawModules[catId] === 'none' || perms.rawModules[catId] === false));

    if (isCategoryExplicitlyDenied) {
      return false;
    }
  }

  // 3. When explicit granular permissions are configured for this user:
  // Must respect granular sub-modules selection! Never grant unselected screens.
  if (perms.hasExplicitPerms && perms.rawModules) {
    // Find all known submodules belonging to this category:
    const siblingModuleIds = Object.entries(MODULE_CATEGORY_MAP)
      .filter(([_, info]) => info.catId === resolvedCatId)
      .map(([mId]) => mId);

    // Did the admin explicitly configure granular sub-modules for this category?
    const hasGranularSubmodules = siblingModuleIds.some(sId => sId in perms.rawModules!);

    if (hasGranularSubmodules) {
      // Since granular sub-modules are configured for this category and this specific moduleId
      // is NOT active in rawModules, it was NOT granted!
      return false;
    }

    // Otherwise, if no granular submodules were ever defined for this category in rawModules (legacy whole-category assignment):
    // Check if the entire category alias was explicitly granted
    const isCategoryExplicitlyGranted = aliases.some(alias => {
      const v = perms.rawModules![alias];
      return v === 'write' || v === 'read' || v === true;
    }) || perms.rawModules[resolvedCatId] === 'write' || perms.rawModules[resolvedCatId] === 'read' || perms.rawModules[resolvedCatId] === true;

    if (isCategoryExplicitlyGranted) {
      return true;
    }

    // When explicit perms are defined, NEVER fall through to default role-based fallbacks
    return false;
  }

  // Employee Self-Service (ESS) under Dashboard & Executive is automatically accessible to every employee using the desktop app
  if (moduleId === 'dash-ess') {
    return true;
  }

  // 4. Default / Role-based Fallbacks (Only for users without custom explicit permissions)
  // Category 1: Authentication & Security (developer/server only)
  if (catId === 'cat-1-auth') {
    return perms.settings;
  }

  // Category 2: Dashboard & Executive
  if (catId === 'cat-2-dash') {
    // When user has explicit granular permissions, Dashboard must ALSO be explicitly granted
    if (perms.hasExplicitPerms) {
      return perms.reports;
    }
    if (moduleId === 'sys-dynamic-reports') return perms.reports || perms.employees || perms.payroll;
    if (moduleId === 'dash-exec-1' || moduleId === 'dash-exec-2') return perms.employees || perms.payroll;
    return perms.reports || perms.employees; // dash-overview, dash-ess, dash-search: role-based fallback
  }

  // Category 3: Employee Management
  if (catId === 'cat-3-emp') {
    return perms.employees;
  }

  // Category 4: Leaves & Attendance
  if (catId === 'cat-4-leave') {
    if (moduleId === 'leave-biometric-settings' || moduleId === 'leave-db-schema') {
      return perms.settings;
    }
    // When user has explicit granular permissions, do NOT auto-grant leave for Employee role
    if (!perms.hasExplicitPerms && currentRole === 'Employee') {
      return ['dash-ess', 'leave-attendance', 'leave-apply', 'leave-timesheets', 'leave-earned', 'leave-schedule'].includes(moduleId);
    }
    return perms.attendance || (!perms.hasExplicitPerms && currentRole === 'HR Manager');
  }

  // Category 5: Payroll & Compensation
  if (catId === 'cat-5-payroll') {
    if (currentRole === 'Employee' && !perms.payroll) {
      return moduleId === 'payroll-payslip';
    }
    return perms.payroll;
  }

  // Drivers Management
  if (catId === 'cat-drivers') {
    return perms.drivers;
  }

  // Category 6: Recruitment & ATS
  if (catId === 'cat-6-recruit') {
    return perms.recruitment;
  }

  // Category 7: Performance & Training
  if (catId === 'cat-7-perf') {
    return perms.performance;
  }

  // Category 8: Assets & Documents
  if (catId === 'cat-8-assets') {
    // When user has explicit granular permissions, do NOT auto-grant asset sub-modules for Employee role
    if (!perms.hasExplicitPerms && currentRole === 'Employee' && !perms.assets) {
      return moduleId === 'asset-my-requests' || moduleId === 'doc-my-docs';
    }
    return perms.assets;
  }

  // Category 12: Digital Archive
  if (catId === 'cat-12-archive' || catId === 'cat-9-archive') {
    return perms.archive;
  }

  // Category 9: Risk & Compliance
  if (catId === 'cat-9-risk') {
    // sec-roles-permissions is User Management — not a settings-only module.
    // If we reach here (no explicit rawModules grant handled above), check risk/settings.
    if (moduleId === 'sec-roles-permissions' || moduleId === 'sec-edit-role' || moduleId === 'sec-roles') {
      return perms.settings || (currentRole === 'Admin') || (currentRole === 'Super Admin');
    }
    if (moduleId.startsWith('sec-')) {
      return perms.settings;
    }
    return perms.risk;
  }

  // Category 10: System Development & Developer Tools
  if (catId === 'cat-10-sys') {
    return perms.settings;
  }

  // Category 11: Support & Help Desk
  if (catId === 'cat-11-support' || catId === 'cat-12-support') {
    return perms.support;
  }

  return false;
}

/**
 * Maps module IDs to their canonical category ID and friendly alias.
 */
export const MODULE_CATEGORY_MAP: Record<string, { catId: string; alias: string }> = {
  // Category 1: auth
  'auth-secure': { catId: 'cat-1-auth', alias: 'settings' },
  'auth-sso': { catId: 'cat-1-auth', alias: 'settings' },
  'auth-biometric': { catId: 'cat-1-auth', alias: 'settings' },

  // Category 2: dashboard / reports
  'dash-overview': { catId: 'cat-2-dash', alias: 'reports' },
  'dash-exec-1': { catId: 'cat-2-dash', alias: 'reports' },
  'dash-exec-2': { catId: 'cat-2-dash', alias: 'reports' },
  'dash-ess': { catId: 'cat-2-dash', alias: 'reports' },
  'dash-search': { catId: 'cat-2-dash', alias: 'reports' },
  'sys-dynamic-reports': { catId: 'cat-2-dash', alias: 'reports' },

  // Category 3: employees
  'emp-directory': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-hr-directory': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-list': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-add': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-contracts': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-org-chart': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-delegation': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-sync-guide': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-profile': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-branches': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-regional-lebanon': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-organization': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-contract-policy': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-company-profile': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-calendar': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-news': { catId: 'cat-3-emp', alias: 'employees' },
  'emp-management-tables': { catId: 'cat-3-emp', alias: 'employees' },

  // Category 4: leaves / attendance
  'leave-attendance': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-balance-report': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-apply': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-balance': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-approvals': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-timesheets': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-earned': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-schedule': { catId: 'cat-4-leave', alias: 'attendance' },
  'leave-biometric-settings': { catId: 'cat-4-leave', alias: 'settings' },
  'leave-db-schema': { catId: 'cat-4-leave', alias: 'settings' },

  // Category 5: payroll
  'payroll-sheet': { catId: 'cat-5-payroll', alias: 'payroll' },
  'payroll-payslip': { catId: 'cat-5-payroll', alias: 'payroll' },
  'payroll-loans': { catId: 'cat-5-payroll', alias: 'payroll' },
  'payroll-tax': { catId: 'cat-5-payroll', alias: 'payroll' },
  'payroll-end-service': { catId: 'cat-5-payroll', alias: 'payroll' },
  'payroll-analytics': { catId: 'cat-5-payroll', alias: 'payroll' },
  'pay-dashboard': { catId: 'cat-5-payroll', alias: 'payroll' },
  'payroll-mgmt': { catId: 'cat-5-payroll', alias: 'payroll' },

  // Payroll Comparison
  'payroll-comp-upload': { catId: 'cat-payroll-comparison', alias: 'payroll' },
  'payroll-comp-mapping': { catId: 'cat-payroll-comparison', alias: 'payroll' },
  'payroll-comp-summary': { catId: 'cat-payroll-comparison', alias: 'payroll' },
  'payroll-comp-matrix': { catId: 'cat-payroll-comparison', alias: 'payroll' },
  'payroll-comp-columns': { catId: 'cat-payroll-comparison', alias: 'payroll' },
  'payroll-comp-missing': { catId: 'cat-payroll-comparison', alias: 'payroll' },

  // Category Drivers
  'drivers-list': { catId: 'cat-drivers', alias: 'drivers' },
  'drivers-assignments': { catId: 'cat-drivers', alias: 'drivers' },
  'drivers-trips': { catId: 'cat-drivers', alias: 'drivers' },
  'drivers-maintenance': { catId: 'cat-drivers', alias: 'drivers' },
  'drivers-fuel': { catId: 'cat-drivers', alias: 'drivers' },
  'drivers-kpi': { catId: 'cat-drivers', alias: 'drivers' },

  // Category 6: recruitment
  'recruit-openings': { catId: 'cat-6-recruit', alias: 'recruitment' },
  'recruit-pipeline': { catId: 'cat-6-recruit', alias: 'recruitment' },
  'recruit-interviews': { catId: 'cat-6-recruit', alias: 'recruitment' },
  'recruit-offers': { catId: 'cat-6-recruit', alias: 'recruitment' },
  'recruit-onboarding': { catId: 'cat-6-recruit', alias: 'recruitment' },
  'recruit-dash': { catId: 'cat-6-recruit', alias: 'recruitment' },
  'recruit-ats': { catId: 'cat-6-recruit', alias: 'recruitment' },
  'recruit-candidate-profile': { catId: 'cat-6-recruit', alias: 'recruitment' },

  // Category 7: performance
  'perf-appraisals': { catId: 'cat-7-perf', alias: 'performance' },
  'perf-goals': { catId: 'cat-7-perf', alias: 'performance' },
  'perf-kpi': { catId: 'cat-7-perf', alias: 'performance' },
  'perf-training-plans': { catId: 'cat-7-perf', alias: 'performance' },
  'perf-courses': { catId: 'cat-7-perf', alias: 'performance' },

  // Category 8: assets
  'asset-inventory': { catId: 'cat-8-assets', alias: 'assets' },
  'asset-assign': { catId: 'cat-8-assets', alias: 'assets' },
  'asset-custody': { catId: 'cat-8-assets', alias: 'assets' },
  'asset-maintenance': { catId: 'cat-8-assets', alias: 'assets' },
  'asset-my-requests': { catId: 'cat-8-assets', alias: 'assets' },
  'doc-company': { catId: 'cat-8-assets', alias: 'assets' },
  'doc-templates': { catId: 'cat-8-assets', alias: 'assets' },
  'doc-my-docs': { catId: 'cat-8-assets', alias: 'assets' },

  // Category 9: risk
  'risk-matrix': { catId: 'cat-9-risk', alias: 'risk' },
  'risk-audit-logs': { catId: 'cat-9-risk', alias: 'risk' },
  'risk-policies': { catId: 'cat-9-risk', alias: 'risk' },
  'risk-incidents': { catId: 'cat-9-risk', alias: 'risk' },
  'risk-compliance-checklist': { catId: 'cat-9-risk', alias: 'risk' },
  'sec-roles': { catId: 'cat-9-risk', alias: 'risk' },
  'sec-roles-permissions': { catId: 'cat-9-risk', alias: 'risk' },
  'risk-assessment': { catId: 'cat-9-risk', alias: 'risk' },

  // Category 10: system
  'sys-code-view': { catId: 'cat-10-sys', alias: 'settings' },
  'sys-schema': { catId: 'cat-10-sys', alias: 'settings' },
  'sys-api-logs': { catId: 'cat-10-sys', alias: 'settings' },
  'sys-deploy-status': { catId: 'cat-10-sys', alias: 'settings' },
  'sys-sql-console': { catId: 'cat-10-sys', alias: 'settings' },
  'sys-env': { catId: 'cat-10-sys', alias: 'settings' },

  // Category 11: support
  'support-tickets': { catId: 'cat-11-support', alias: 'support' },
  'support-faq': { catId: 'cat-11-support', alias: 'support' },
  'support-contact': { catId: 'cat-11-support', alias: 'support' },
  'support-guides': { catId: 'cat-11-support', alias: 'support' },
  'supp-knowledge-base': { catId: 'cat-11-support', alias: 'support' },
  'supp-emp-portal': { catId: 'cat-11-support', alias: 'support' },
  'supp-agent-desk': { catId: 'cat-11-support', alias: 'support' },
  'supp-guide-center': { catId: 'cat-11-support', alias: 'support' },
  'supp-emp-handbook': { catId: 'cat-11-support', alias: 'support' },
  'supp-news-admin': { catId: 'cat-11-support', alias: 'support' },
  'supp-notif-settings': { catId: 'cat-11-support', alias: 'support' },
  'supp-notif-center': { catId: 'cat-11-support', alias: 'support' },
  'supp-profile-settings': { catId: 'cat-11-support', alias: 'support' },
  'supp-internal-chat': { catId: 'cat-11-support', alias: 'support' },
  'supp-mobile-app': { catId: 'cat-11-support', alias: 'support' },
  'supp-enterprise-nexus': { catId: 'cat-11-support', alias: 'support' },
  'supp-nexus-mobile': { catId: 'cat-11-support', alias: 'support' },
  'sup-faq': { catId: 'cat-11-support', alias: 'support' },
  'sup-tickets': { catId: 'cat-11-support', alias: 'support' },
  'sup-training': { catId: 'cat-11-support', alias: 'support' },
  'sup-guides': { catId: 'cat-11-support', alias: 'support' },
  'sup-contact': { catId: 'cat-11-support', alias: 'support' },

  // Category 12: archive
  'archive-digital': { catId: 'cat-12-archive', alias: 'archive' },
  'archive-cabinets': { catId: 'cat-12-archive', alias: 'archive' },
  'archive-indexing': { catId: 'cat-12-archive', alias: 'archive' },
  'archive-retention': { catId: 'cat-12-archive', alias: 'archive' },
  'archive-ocr': { catId: 'cat-12-archive', alias: 'archive' },
  'archive-audit': { catId: 'cat-12-archive', alias: 'archive' },
};

export const CATEGORY_ALIASES: Record<string, string[]> = {
  'cat-1-auth': ['cat-1-auth', 'auth', 'settings'],
  'cat-2-dash': ['cat-2-dash', 'reports', 'dashboard'],
  'cat-3-emp': ['cat-3-emp', 'employees'],
  'cat-4-leave': ['cat-4-leave', 'attendance'],
  'cat-5-payroll': ['cat-5-payroll', 'payroll'],
  'cat-drivers': ['cat-drivers', 'drivers'],
  'cat-6-recruit': ['cat-6-recruit', 'recruitment'],
  'cat-7-perf': ['cat-7-perf', 'performance'],
  'cat-8-assets': ['cat-8-assets', 'assets'],
  'cat-9-risk': ['cat-9-risk', 'risk'],
  'cat-10-sys': ['cat-10-sys', 'settings'],
  'cat-11-support': ['cat-11-support', 'cat-12-support', 'support'],
  'cat-12-support': ['cat-11-support', 'cat-12-support', 'support'],
  'cat-12-archive': ['cat-12-archive', 'cat-9-archive', 'archive'],
  'cat-9-archive': ['cat-12-archive', 'cat-9-archive', 'archive'],
};

/**
 * Resolves category id and aliases for any moduleId or catId.
 */
export function resolveCategoryAndAlias(moduleId: string, catId?: string): { resolvedCatId: string; aliases: string[] } {
  if (catId && CATEGORY_ALIASES[catId]) {
    return { resolvedCatId: catId, aliases: CATEGORY_ALIASES[catId] };
  }
  if (moduleId && MODULE_CATEGORY_MAP[moduleId]) {
    const info = MODULE_CATEGORY_MAP[moduleId];
    return { resolvedCatId: info.catId, aliases: CATEGORY_ALIASES[info.catId] || [info.catId, info.alias] };
  }

  // Prefix fallback
  if (moduleId.startsWith('emp-')) return { resolvedCatId: 'cat-3-emp', aliases: ['cat-3-emp', 'employees'] };
  if (moduleId.startsWith('leave-')) return { resolvedCatId: 'cat-4-leave', aliases: ['cat-4-leave', 'attendance'] };
  if (moduleId.startsWith('payroll-') || moduleId.startsWith('pay-')) return { resolvedCatId: 'cat-5-payroll', aliases: ['cat-5-payroll', 'payroll'] };
  if (moduleId.startsWith('recruit-')) return { resolvedCatId: 'cat-6-recruit', aliases: ['cat-6-recruit', 'recruitment'] };
  if (moduleId.startsWith('dash-')) return { resolvedCatId: 'cat-2-dash', aliases: ['cat-2-dash', 'reports', 'dashboard'] };
  if (moduleId.startsWith('perf-')) return { resolvedCatId: 'cat-7-perf', aliases: ['cat-7-perf', 'performance'] };
  if (moduleId.startsWith('asset-') || moduleId.startsWith('doc-')) return { resolvedCatId: 'cat-8-assets', aliases: ['cat-8-assets', 'assets'] };
  if (moduleId.startsWith('risk-') || moduleId.startsWith('sec-')) return { resolvedCatId: 'cat-9-risk', aliases: ['cat-9-risk', 'risk'] };
  if (moduleId.startsWith('sys-') || moduleId.startsWith('auth-')) return { resolvedCatId: 'cat-10-sys', aliases: ['cat-10-sys', 'settings'] };
  if (moduleId.startsWith('supp-') || moduleId.startsWith('support-')) return { resolvedCatId: 'cat-11-support', aliases: ['cat-11-support', 'support'] };
  if (moduleId.startsWith('archive-')) return { resolvedCatId: 'cat-12-archive', aliases: ['cat-12-archive', 'archive'] };
  if (moduleId.startsWith('drivers-')) return { resolvedCatId: 'cat-drivers', aliases: ['cat-drivers', 'drivers'] };

  const fallbackCat = catId || 'cat-2-dash';
  return { resolvedCatId: fallbackCat, aliases: CATEGORY_ALIASES[fallbackCat] || [fallbackCat] };
}

/**
 * Returns granular access level ('write' | 'read' | 'none') for any module.
 */
export function getModuleAccessLevel(
  catId: string,
  moduleId: string,
  perms: UserEffectivePermissions,
  currentRole: string
): PermissionAccessLevel {
  if (perms.isSuperAdmin) return 'write';

  // Admin users have full write access to user roles & permissions
  if ((currentRole === 'Admin' || currentRole === 'Super Admin') && (moduleId === 'sec-roles-permissions' || moduleId === 'sec-edit-role')) {
    return 'write';
  }

  // Employee Self-Service (ESS) is automatically accessible with write access to every employee on desktop
  if (moduleId === 'dash-ess') {
    return 'write';
  }

  const { resolvedCatId, aliases } = resolveCategoryAndAlias(moduleId, catId);

  // 1. FIRST: Direct sub-module level check (most specific — must run before category denial)
  if (perms.rawModules && moduleId && moduleId in perms.rawModules) {
    const val = perms.rawModules[moduleId];
    if (val === 'write' || val === true) return 'write';
    if (val === 'read') return 'read';
    if (val === 'none' || val === false) return 'none';
  }

  // 2. If parent category is explicitly denied ('none' or false), block access
  if (perms.rawModules) {
    const isCategoryExplicitlyDenied = aliases.some(alias => {
      const v = perms.rawModules![alias];
      return v === 'none' || v === false;
    }) || perms.rawModules[resolvedCatId] === 'none' || perms.rawModules[resolvedCatId] === false ||
       (catId && (perms.rawModules[catId] === 'none' || perms.rawModules[catId] === false));

    if (isCategoryExplicitlyDenied) {
      return 'none';
    }
  }

  // 3. Direct category check in rawModules using all aliases (e.g. 'cat-3-emp' or 'employees')
  if (perms.rawModules) {
    for (const key of aliases) {
      if (key in perms.rawModules) {
        const val = perms.rawModules[key];
        if (val === 'write' || val === true) return 'write';
        if (val === 'read') return 'read';
        if (val === 'none' || val === false) return 'none';
      }
    }
  }

  // 4. Authorization check
  const authorized = isModuleAuthorized(resolvedCatId, moduleId, perms, currentRole);
  if (!authorized) return 'none';

  // Support & Help Desk is universally granted by default (write/read) without relying on manual addition
  if (resolvedCatId === 'cat-11-support' || resolvedCatId === 'cat-12-support' || moduleId.startsWith('supp-') || moduleId.startsWith('support-') || moduleId.startsWith('sup-')) {
    if (perms.rawModules && (perms.rawModules[moduleId] === 'read' || perms.rawModules['cat-11-support'] === 'read' || perms.rawModules['support'] === 'read')) {
      return 'read';
    }
    return 'write';
  }

  // 5. If explicit permissions are configured for the user:
  if (perms.hasExplicitPerms && perms.rawModules) {
    // Check if any alias has 'read'
    const hasRead = aliases.some(a => perms.rawModules![a] === 'read') ||
      (moduleId && perms.rawModules[moduleId] === 'read');
    if (hasRead) return 'read';

    const hasWrite = aliases.some(a => perms.rawModules![a] === 'write' || perms.rawModules![a] === true) ||
      (moduleId && (perms.rawModules[moduleId] === 'write' || perms.rawModules[moduleId] === true));
    if (hasWrite) return 'write';

    // When custom permissions are explicitly granted and no write was marked, return none (not read)
    // This prevents "stale" categories from appearing
    return 'none';
  }

  // 5. Default Role-based fallbacks (for users without custom explicit permissions)
  const isBranchManagerRole = currentRole === 'Branch Manager' ||
    currentRole === 'مدير فرع' ||
    currentRole === 'مدير مكتب' ||
    String(currentRole).includes('مدير فرع') ||
    String(currentRole).includes('مدير مكتب');

  const isHRManagerRole = !isBranchManagerRole && (
    currentRole === 'HR Manager' || 
    perms.employees ||
    currentRole === 'مدير الموارد البشرية'
  );
  const isITAdminRole = currentRole === 'IT Admin';
  const isRecruiterRole = currentRole === 'Recruiter';

  if (resolvedCatId === 'cat-3-emp') {
    if (isBranchManagerRole) return 'read';
    return isHRManagerRole ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-4-leave') {
    if (isBranchManagerRole) return 'read';
    return isHRManagerRole ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-5-payroll') {
    if (isBranchManagerRole) return 'none';
    return (perms.payroll && isHRManagerRole) ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-6-recruit') {
    if (isBranchManagerRole) return 'none';
    return (isHRManagerRole || isRecruiterRole) ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-7-perf') {
    if (isBranchManagerRole) return 'read';
    return isHRManagerRole ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-8-assets') {
    if (isBranchManagerRole) return 'read';
    return (isHRManagerRole || isITAdminRole) ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-9-risk') {
    if (isBranchManagerRole) return 'none';
    return isITAdminRole ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-10-sys') {
    if (isBranchManagerRole) return 'none';
    return isITAdminRole ? 'write' : 'read';
  }
  if (resolvedCatId === 'cat-drivers') {
    if (isBranchManagerRole) return 'read';
    return isITAdminRole ? 'write' : 'read';
  }

  return 'read';
}

/**
 * Global helper: Checks if a user has write permission for a module/category.
 */
export function canUserWrite(
  moduleId: string,
  currentUser: UserProfile | null,
  currentRole: string
): boolean {
  if (!currentUser) return false;
  
  const isBranchMgr = currentRole === 'Branch Manager' ||
    currentUser?.role === 'Branch Manager' ||
    currentRole === 'مدير فرع' ||
    currentRole === 'مدير مكتب' ||
    String(currentRole).includes('مدير فرع') ||
    String(currentRole).includes('مدير مكتب') ||
    (currentUser?.job_title && (
      String(currentUser.job_title).includes('مدير فرع') ||
      String(currentUser.job_title).includes('مدير مكتب') ||
      String(currentUser.job_title).toLowerCase().includes('branch manager')
    ));

  // Branch Managers are strictly READ-ONLY for employee profiles, directory and system records
  if (isBranchMgr) {
    const mod = String(moduleId || '').toLowerCase();
    if (
      !mod || 
      mod === 'employees' || 
      mod.startsWith('emp-') || 
      mod === 'cat-3-emp' || 
      mod === 'settings' || 
      mod.startsWith('sys-') || 
      mod === 'cat-10-sys'
    ) {
      return false;
    }
  }

  const perms = getUserEffectivePermissions(currentUser, currentRole);
  const level = getModuleAccessLevel('', moduleId, perms, currentRole);
  return level === 'write';
}

/**
 * Global helper: Checks if a user has read-only permission for a module/category.
 */
export function isUserReadOnly(
  moduleId: string,
  currentUser: UserProfile | null,
  currentRole: string
): boolean {
  if (!currentUser) return true;
  return !canUserWrite(moduleId, currentUser, currentRole);
}

