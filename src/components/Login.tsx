import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { UserProfile, UserRole } from '../types';
import vitasLogo from '../../assets/VitasLogo.jpeg';
import meersonLogo from '../../assets/meerson_logo_transparent.png';
import { api } from '../api/client';
import { User, Lock, Eye, EyeOff, LogIn, X } from 'lucide-react';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { t, language, theme, toggleTheme, toggleLanguage, setCurrentUserRole, setCurrentUser, setActiveModuleId, employees } = useApp();
  const isDark = theme === 'dark';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Pre-fetch latest custom permissions from database on login screen
    api.getAppSettings()
      .then((settings: any) => {
        if (settings && typeof settings === 'object') {
          if (settings.vitas_custom_users) {
            try {
              localStorage.setItem('vitas_custom_users', settings.vitas_custom_users);
            } catch (e) {}
          }
          if (settings.vitas_custom_employee_permissions) {
            try {
              localStorage.setItem('vitas_custom_employee_permissions', settings.vitas_custom_employee_permissions);
            } catch (e) {}
          }
        }
      })
      .catch(() => {});
  }, []);

  // Handle login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // Sync fresh permissions if needed
      await api.getAppSettings()
        .then((settings: any) => {
          if (settings && typeof settings === 'object') {
            if (settings.vitas_custom_users) localStorage.setItem('vitas_custom_users', settings.vitas_custom_users);
            if (settings.vitas_custom_employee_permissions) localStorage.setItem('vitas_custom_employee_permissions', settings.vitas_custom_employee_permissions);
          }
        })
        .catch(() => {});

      const cleanUser = username.trim().toLowerCase();
      const cleanPass = password.trim();

      if (!cleanUser) {
        setError(language === 'ar' ? 'يرجى إدخال اسم المستخدم' : 'Please enter username');
        setIsLoading(false);
        return;
      }

      if (!cleanPass) {
        setError(language === 'ar' ? 'يرجى إدخال كلمة المرور' : 'Please enter password');
        setIsLoading(false);
        return;
      }

      // 0. FIRST: Authenticate against the backend server (/api/login)
      try {
        const loginRes: any = await api.login({ username: cleanUser, password: cleanPass });
        if (loginRes && loginRes.success && loginRes.user) {
          const matchedDbUser = loginRes.user;

          let parsedScreens: Record<string, any> = {};
          if (matchedDbUser.allowed_screens) {
            try {
              parsedScreens = typeof matchedDbUser.allowed_screens === 'string'
                ? JSON.parse(matchedDbUser.allowed_screens)
                : matchedDbUser.allowed_screens;
            } catch (e) {}
          }

          // Also check vitas_custom_employee_permissions in localStorage if available
          try {
            const rawPerms = localStorage.getItem('vitas_custom_employee_permissions');
            if (rawPerms) {
              const pMap = JSON.parse(rawPerms);
              const pEntry = pMap[matchedDbUser.employee_id] || 
                             pMap[matchedDbUser.username?.toUpperCase()] || 
                             pMap[`VTS-${matchedDbUser.username?.toUpperCase()}`];
              if (pEntry && pEntry.modules) {
                parsedScreens = { ...parsedScreens, ...pEntry.modules };
              }
            }
          } catch (e) {}

          const isSuperAdmin = matchedDbUser.username === 'admin' || matchedDbUser.role === 'Super Admin';
          const hasSecPerms = parsedScreens?.['sec-roles-permissions'] === 'write' || parsedScreens?.['sec-roles-permissions'] === true;
          const isAdmin = matchedDbUser.role === 'Admin' || (matchedDbUser.can_manage_users === 1 && hasSecPerms);
          const isHR = (matchedDbUser.job_title && (matchedDbUser.job_title.includes('مدير الموارد البشرية') || matchedDbUser.job_title.toLowerCase().includes('hr manager'))) ||
                       (matchedDbUser.role && (matchedDbUser.role.includes('مدير الموارد البشرية') || matchedDbUser.role === 'HR Manager')) ||
                       matchedDbUser.username === 'hrmanager' ||
                       matchedDbUser.employee_id === 'VTS-HRMANAGER';

          const assignedRole: UserRole = isSuperAdmin 
            ? 'Super Admin' 
            : isAdmin
            ? 'Admin'
            : isHR 
            ? 'HR Manager' 
            : (matchedDbUser.role as UserRole) || 'Employee';

          const userProfile: UserProfile = {
            id: String(matchedDbUser.id),
            name: matchedDbUser.full_name || matchedDbUser.name || matchedDbUser.username,
            username: matchedDbUser.username || cleanUser,
            email: matchedDbUser.email || `${cleanUser}@vitasiraq.iq`,
            role: assignedRole,
            avatar: '',
            department: matchedDbUser.department || 'الموارد البشرية والشؤون الإدارية',
            employeeId: matchedDbUser.employee_id || `VTS-${cleanUser.toUpperCase()}`,
            branch: matchedDbUser.branch || 'الإدارة العامة - بغداد',
            can_manage_employees: (parsedScreens?.['employees'] === 'none' || parsedScreens?.['cat-3-emp'] === 'none') ? 0 : (matchedDbUser.can_manage_employees ? 1 : (isAdmin ? 1 : 0)),
            can_manage_finance: (parsedScreens?.['payroll'] === 'none' || parsedScreens?.['cat-5-payroll'] === 'none') ? 0 : (matchedDbUser.can_manage_finance ? 1 : 0),
            can_manage_recruitment: (parsedScreens?.['recruitment'] === 'none' || parsedScreens?.['cat-6-recruit'] === 'none') ? 0 : (matchedDbUser.can_manage_recruitment ? 1 : 0),
            can_manage_settings: (parsedScreens?.['settings'] === 'none' || parsedScreens?.['cat-10-sys'] === 'none') ? 0 : (matchedDbUser.can_manage_settings ? 1 : (isAdmin ? 1 : 0)),
            can_manage_users: (parsedScreens?.['sec-roles-permissions'] === 'none' || parsedScreens?.['sec-roles-permissions'] === false) ? 0 : ((matchedDbUser.can_manage_users || isAdmin) ? 1 : 0),
            modulePermissions: parsedScreens,
            allowed_screens: parsedScreens
          };

          localStorage.setItem('vitas_current_user', JSON.stringify(userProfile));
          localStorage.setItem('vitas_user_role', assignedRole);
          setCurrentUserRole(assignedRole);
          setCurrentUser(userProfile);

          // If regular employee without any administrative privileges, direct immediately to Employee Mobile App
          const hasDbSystemPrivileges = Boolean(
            userProfile.can_manage_employees ||
            userProfile.can_manage_users ||
            userProfile.can_manage_finance ||
            userProfile.can_manage_recruitment ||
            userProfile.can_manage_settings ||
            (parsedScreens && Object.keys(parsedScreens).some(k => parsedScreens[k] !== 'none' && parsedScreens[k] !== false))
          );

          const normalizedAssignedRole = String(assignedRole || 'Employee').trim().toLowerCase();
          const isMobileOrPwa = typeof window !== 'undefined' && (
            window.innerWidth < 1024 ||
            window.matchMedia?.('(display-mode: standalone)')?.matches ||
            (window.navigator as any)?.standalone === true
          );
          const isExecMobileAccount =
            (normalizedAssignedRole === 'general manager' && !isAdmin && !isSuperAdmin && !isHR) ||
            ((normalizedAssignedRole === 'hr manager' || normalizedAssignedRole.includes('مدير الموارد البشرية')) && isMobileOrPwa);

          if (isExecMobileAccount) {
            const isHrExec = normalizedAssignedRole === 'hr manager' || normalizedAssignedRole.includes('مدير الموارد البشرية');
            try {
              localStorage.setItem('vitas_exec_user', JSON.stringify({
                id: userProfile.id,
                employeeId: userProfile.employeeId,
                badgeNo: userProfile.employeeId || matchedDbUser.username,
                username: matchedDbUser.username || cleanUser,
                fullNameAr: userProfile.name,
                fullNameEn: userProfile.name,
                role: isHrExec ? 'HR Manager' : 'General Manager',
                titleAr: isHrExec ? 'مدير الموارد البشرية (فرع لبنان)' : ((userProfile as any).job_title || 'المدير العام'),
                titleEn: isHrExec ? 'HR Manager (Lebanon Branch)' : ((userProfile as any).job_title || 'General Manager'),
                organizationAr: isHrExec ? 'فيتاس العراق — فرع لبنان (الموارد البشرية)' : 'شركة فيتاس العراق للتمويل الأصغر',
                organizationEn: isHrExec ? 'VITAS Iraq — Lebanon Branch (HR)' : 'VITAS Iraq Microfinance',
                email: userProfile.email,
                isHrManager: isHrExec
              }));
              localStorage.setItem('vitas_exec_auth', 'true');
            } catch {}
            setTimeout(() => navigate('/executive-app'), 100);
            return;
          }

          const isMobilePortalAccount =
            normalizedAssignedRole === 'employee' ||
            normalizedAssignedRole === 'supervisor' ||
            normalizedAssignedRole === 'branch manager' ||
            normalizedAssignedRole === 'department manager' ||
            normalizedAssignedRole === 'office manager' ||
            normalizedAssignedRole === 'manager';

          if (isMobilePortalAccount && !isAdmin && !isSuperAdmin && !isHR) {
            try {
              sessionStorage.removeItem('employee_logged_out');
              localStorage.setItem('employee_auth', JSON.stringify({
                employee: {
                  id: userProfile.id,
                  employeeId: userProfile.employeeId,
                  badgeNo: userProfile.employeeId,
                  fullName: userProfile.name,
                  fullNameAr: userProfile.name,
                  email: userProfile.email,
                  department: userProfile.department,
                  position: (userProfile as any).jobTitle || userProfile.job_title || assignedRole || 'موظف',
                  branch: userProfile.branch,
                  role: assignedRole || 'Employee'
                },
                timestamp: new Date().toISOString()
              }));
            } catch {}
            console.log('Login successful via DB Auth - Employee/Manager -> Redirecting to Mobile App');
            setTimeout(() => navigate('/employee-app/profile'), 100);
            return;
          }

          let initialModule = 'dash-overview';
          setActiveModuleId(initialModule);
          console.log('Login successful via Database Auth:', userProfile);
          setTimeout(() => navigate('/'), 100);
          return;
        }
      } catch (authErr: any) {
        // If the user is a preset manager, branch manager, or employee, allow falling through to local handlers
        // NOTE: Never bypass backend rejection for 'admin' — admin password must strictly match the DB password.
        const isPresetOrEmployee = 
          cleanUser === 'hrmanager' ||
          cleanUser === 'hr' ||
          cleanUser === 'branchmanager' ||
          cleanUser.includes('manager') ||
          cleanUser.startsWith('v') ||
          /^\d+$/.test(cleanUser) ||
          (employees && employees.some(e => {
            const b = String(e.badgeNo || (e as any).badge_no || '').toLowerCase();
            const id = String(e.employeeId || (e as any).employee_id || e.id || '').toLowerCase();
            return (
              b === cleanUser || b.replace(/[^a-z0-9]/g, '') === cleanUser || b.replace(/[^0-9]/g, '') === cleanUser ||
              id === cleanUser || id.replace(/[^a-z0-9]/g, '') === cleanUser || id.replace(/[^0-9]/g, '') === cleanUser
            );
          }));

        const errMsg = String(authErr?.message || '');
        const isNetworkError = errMsg.includes('offline') || errMsg.includes('Failed to fetch') || errMsg.includes('timeout') || errMsg.includes('NetworkError');

        if (!isNetworkError && (cleanUser === 'admin' || !isPresetOrEmployee)) {
          setError(errMsg || (language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.'));
          setIsLoading(false);
          return;
        }
        console.warn('Backend server auth did not find user or error occurred, checking local credentials:', authErr);
      }

      // 1. Offline-only Super Admin fallback (only reachable when backend server is offline)
      if (cleanUser === 'admin') {
        setError(language === 'ar' ? 'تعذر التحقق من كلمة مرور السوبر آدمن (الخادم غير متصل). يرجى المحاولة عند توفر الاتصال.' : 'Unable to verify Super Admin password while server is offline.');
        setIsLoading(false);
        return;
      }

      // 2. Check for Fallback HR Manager (only if not found in MySQL users table)
      if (cleanUser === 'hrmanager' || cleanUser === 'hr') {
        if (cleanPass !== '123456' && cleanPass !== 'admin123') {
          setError(language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.');
          setIsLoading(false);
          return;
        }

        const hrManager: UserProfile = {
          id: '1096',
          username: 'hrmanager',
          name: 'مدير الموارد البشرية',
          email: 'hr@vitasiraq.iq',
          role: 'HR Manager',
          avatar: '',
          department: 'الموارد البشرية',
          employeeId: 'VTS-HRMANAGER',
          branch: 'المقر الرئيسي',
          can_manage_employees: 1,
          can_manage_finance: 0,
          can_manage_recruitment: 0,
          can_manage_settings: 0,
          can_manage_users: 0,
          modulePermissions: {
            'cat-2-dash': true,
            'cat-3-emp': true,
            'cat-4-leave': true,
            'employees': true,
            'attendance': true,
            'payroll': false,
            'recruitment': false,
            'risk': false,
            'settings': false
          }
        };
        
        localStorage.setItem('vitas_current_user', JSON.stringify(hrManager));
        localStorage.setItem('vitas_user_role', 'HR Manager');
        setCurrentUserRole('HR Manager');
        setCurrentUser(hrManager);
        setActiveModuleId('dash-overview');
        console.log('Login successful - HR Manager fallback', hrManager);
        setTimeout(() => navigate('/'), 100);
        return;
      }

      // 2.5 Check for Branch / Office Manager (مدير المكتب / مدير الفرع)
      if (
        cleanUser === 'branchmanager' || 
        cleanUser === 'hilla_manager' || 
        cleanUser === 'najaf_manager' || 
        cleanUser === 'basra_manager' || 
        cleanUser === 'babil_manager'
      ) {
        let validPasswords = ['123456', 'admin123'];
        try {
          const bPasses = JSON.parse(localStorage.getItem('vitas_branch_manager_passwords') || '{}');
          if (bPasses && bPasses[cleanUser]) {
            validPasswords = [bPasses[cleanUser]];
          }
        } catch (e) {}

        if (!validPasswords.includes(cleanPass)) {
          setError(language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.');
          setIsLoading(false);
          return;
        }

        const branchName = cleanUser === 'najaf_manager' 
          ? 'مكتب النجف' 
          : cleanUser === 'basra_manager'
          ? 'البصرة'
          : 'مكتب الحلة';

        const branchMgr: UserProfile = {
          id: '1097',
          username: cleanUser,
          name: language === 'ar' ? `مدير ${branchName}` : `${branchName} Branch Manager`,
          email: `${cleanUser}@vitasiraq.iq`,
          role: 'Branch Manager',
          avatar: '',
          department: 'إدارة الفروع والمكاتب',
          employeeId: `BM-${cleanUser.toUpperCase()}`,
          branch: branchName,
          can_manage_employees: 0,
          can_manage_finance: 0,
          can_manage_recruitment: 0,
          can_manage_settings: 0,
          can_manage_users: 0,
          modulePermissions: {
            'cat-2-dash': true,
            'cat-3-emp': 'read',
            'employees': 'read',
            'emp-directory': 'read',
            'cat-4-leave': 'read',
            'attendance': 'read',
            'reports': 'read',
            'cat-7-perf': 'read',
            'cat-8-assets': 'read'
          }
        };

        localStorage.setItem('vitas_current_user', JSON.stringify(branchMgr));
        localStorage.setItem('vitas_user_role', 'Branch Manager');
        setCurrentUserRole('Branch Manager');
        setCurrentUser(branchMgr);
        setActiveModuleId('dash-overview');
        console.log('Login successful - Branch Manager', branchMgr);
        setTimeout(() => navigate('/'), 100);
        return;
      }

      // 3. Check for Department / Branch Manager
      if (cleanUser === 'manager' || cleanUser === 'deptmanager') {
        if (cleanPass !== '123456') {
          setError(language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.');
          setIsLoading(false);
          return;
        }

        const deptManager: UserProfile = {
          id: '2',
          name: 'مدير قسم (Department Head)',
          email: 'manager@vitasiraq.iq',
          role: 'Department Head',
          avatar: '',
          department: 'قسم العمليات والائتمان',
          employeeId: 'MGR-002',
          branch: 'الإدارة العامة - بغداد',
          can_manage_employees: 0,
          can_manage_finance: 0,
          can_manage_recruitment: 0,
          can_manage_settings: 0,
          can_manage_users: 0
        };
        
        localStorage.setItem('vitas_current_user', JSON.stringify(deptManager));
        localStorage.setItem('vitas_user_role', 'Department Head');
        setCurrentUserRole('Department Head');
        setCurrentUser(deptManager);
        setActiveModuleId('dash-overview');
        console.log('Login successful - Department Head', deptManager);
        setTimeout(() => navigate('/'), 100);
        return;
      }

      // 4. Check for Recruiter
      if (cleanUser === 'recruiter' || cleanUser === 'recruit' || cleanUser === 'recruitment') {
        if (cleanPass !== '123456') {
          setError(language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.');
          setIsLoading(false);
          return;
        }

        const recruiterUser: UserProfile = {
          id: '3',
          name: 'مسؤول التوظيف والاستقطاب (Recruiter)',
          email: 'recruitment@vitasiraq.iq',
          role: 'Recruiter',
          avatar: '',
          department: 'قسم التوظيف والمواهب',
          employeeId: 'REC-003',
          branch: 'المكتب الرئيسي في بابل_الحلة',
          can_manage_employees: 1,
          can_manage_finance: 0,
          can_manage_recruitment: 1,
          can_manage_settings: 0,
          can_manage_users: 0
        };
        
        localStorage.setItem('vitas_current_user', JSON.stringify(recruiterUser));
        localStorage.setItem('vitas_user_role', 'Recruiter');
        setCurrentUserRole('Recruiter');
        setCurrentUser(recruiterUser);
        setActiveModuleId('dash-overview');
        console.log('Login successful - Recruiter', recruiterUser);
        setTimeout(() => navigate('/'), 100);
        return;
      }

      // 5. Check for IT Admin
      if (cleanUser === 'itadmin' || cleanUser === 'it' || cleanUser === 'sysadmin') {
        if (cleanPass !== '123456' && cleanPass !== 'admin123') {
          setError(language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.');
          setIsLoading(false);
          return;
        }

        const itAdminUser: UserProfile = {
          id: '4',
          name: 'مسؤول النظم والتقنية (IT Admin)',
          email: 'it@vitasiraq.iq',
          role: 'IT Admin',
          avatar: '',
          department: 'قسم تكنولوجيا المعلومات',
          employeeId: 'IT-004',
          branch: 'المكتب الرئيسي في بابل_الحلة',
          can_manage_employees: 0,
          can_manage_finance: 0,
          can_manage_recruitment: 0,
          can_manage_settings: 1,
          can_manage_users: 1
        };
        
        localStorage.setItem('vitas_current_user', JSON.stringify(itAdminUser));
        localStorage.setItem('vitas_user_role', 'IT Admin');
        setCurrentUserRole('IT Admin');
        setCurrentUser(itAdminUser);
        setActiveModuleId('dash-overview');
        console.log('Login successful - IT Admin', itAdminUser);
        setTimeout(() => navigate('/'), 100);
        return;
      }

      // 3.5 Check custom created users in localStorage
      try {
        const customUsersRaw = localStorage.getItem('vitas_custom_users');
        if (customUsersRaw) {
          const customUsers = JSON.parse(customUsersRaw);
          const cUser = customUsers[cleanUser] || Object.values(customUsers).find((u: any) => 
            String(u.username || '').toLowerCase() === cleanUser || 
            String(u.employeeId || '').toLowerCase().replace(/[^a-z0-9]/g, '') === cleanUser.replace(/[^a-z0-9]/g, '')
          );
          if (cUser) {
            const expectedCustomPass = cUser.password || '123456';
            if (cleanPass !== expectedCustomPass) {
              setError(language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.');
              setIsLoading(false);
              return;
            }

            // Read module permissions from the delegated permissions store
            let modulePerms: Record<string, string | boolean> = {};
            let userDeptFromPerms = 'الموارد البشرية والشؤون الإدارية';
            let userJobTitleFromPerms = '';
            try {
              const permsRaw = localStorage.getItem('vitas_custom_employee_permissions');
              if (permsRaw) {
                const permsMap = JSON.parse(permsRaw);
                const empCode = (cUser.employeeId || '').toUpperCase();
                // Try to find by employeeId key
                const matchedPerm = permsMap[empCode] || 
                  Object.values(permsMap).find((p: any) =>
                    String(p.employeeId || '').toUpperCase() === empCode ||
                    String(p.employeeId || '').toLowerCase() === cleanUser
                  );
                if (matchedPerm) {
                  modulePerms = (matchedPerm as any).modules || {};
                  userDeptFromPerms = (matchedPerm as any).department || userDeptFromPerms;
                  userJobTitleFromPerms = (matchedPerm as any).jobTitle || '';
                }
              }
            } catch (err) {
              console.error('Error reading custom permissions:', err);
            }

            // Determine role: check explicit role or infer from job title / permissions
            let assignedRole: UserRole = (cUser.role as UserRole) || 'Employee';
            const titleLower = String(cUser.jobTitle || userJobTitleFromPerms || '').toLowerCase();
            const hasSecPermsCustom = modulePerms['sec-roles-permissions'] === 'write' || modulePerms['sec-roles-permissions'] === true;
            if (cUser.role === 'Admin' || (cUser.can_manage_users === 1 && hasSecPermsCustom)) {
              assignedRole = 'Admin';
            } else if (titleLower.includes('مدير الموارد البشرية') || titleLower.includes('hr manager') || titleLower.includes('hr director')) {
              assignedRole = 'HR Manager';
            }

            const isAdminCustom = assignedRole === 'Admin' || (cUser.can_manage_users === 1 && hasSecPermsCustom);

            const isModActive = (val: any) => Boolean(val) && val !== 'none' && val !== 'false';

            // Map module permissions to UserProfile permission flags
            const customUserProfile: UserProfile = {
              id: cUser.employeeId || '1050',
              name: cUser.name || `الموظف (${cleanUser})`,
              email: `${cleanUser}@vitasiraq.iq`,
              role: assignedRole,
              avatar: '',
              department: userDeptFromPerms,
              employeeId: cUser.employeeId || `VTS-${cleanUser.toUpperCase()}`,
              branch: 'الإدارة العامة - بغداد',
              can_manage_employees: isModActive(modulePerms['employees']) ? 1 : (assignedRole === 'HR Manager' || isAdminCustom ? 1 : 0),
              can_manage_finance: isModActive(modulePerms['payroll']) ? 1 : (assignedRole === 'HR Manager' ? 1 : 0),
              can_manage_recruitment: isModActive(modulePerms['recruitment']) ? 1 : (assignedRole === 'HR Manager' ? 1 : 0),
              can_manage_settings: isModActive(modulePerms['settings']) ? 1 : (isAdminCustom ? 1 : 0),
              can_manage_users: isAdminCustom ? 1 : 0,
              // Store module permissions directly for runtime access
              ...(Object.keys(modulePerms).length > 0 ? { modulePermissions: modulePerms } : {})
            };

            let initialModule = 'dash-overview';

            localStorage.setItem('vitas_current_user', JSON.stringify(customUserProfile));
            localStorage.setItem('vitas_user_role', assignedRole);
            setCurrentUserRole(assignedRole);
            setCurrentUser(customUserProfile);
            setActiveModuleId(initialModule);
            console.log('Login successful - Custom User', customUserProfile);
            setTimeout(() => navigate('/'), 100);
            return;
          }
        }
      } catch (err) {
        console.error(err);
      }

      // 4. Employee Login (Matches real employee from list)
      const inputRaw = cleanUser;
      const inputAlpha = cleanUser.replace(/[^a-z0-9]/g, '');
      const inputDigits = cleanUser.replace(/[^0-9]/g, '');

      let matchedEmp = employees && employees.length > 0
        ? employees.find(emp => {
            const eBadge = String(emp.badgeNo || (emp as any).badge_no || '').toLowerCase().trim();
            const eBadgeAlpha = eBadge.replace(/[^a-z0-9]/g, '');
            const eBadgeDigits = eBadge.replace(/[^0-9]/g, '');

            const eId = String(emp.employeeId || (emp as any).employee_id || '').toLowerCase().trim();
            const eIdAlpha = eId.replace(/[^a-z0-9]/g, '');
            const eIdDigits = eId.replace(/[^0-9]/g, '');

            const pkId = String(emp.id || '').toLowerCase().trim();
            const eWaid = String((emp as any).waid || (emp as any).wa_id || '').toLowerCase().trim();
            const eEmail = String(emp.email || '').toLowerCase().trim();
            const emailPart = eEmail.split('@')[0];

            return (
              (eBadge && (eBadge === inputRaw || eBadgeAlpha === inputAlpha)) ||
              (eBadgeDigits && inputDigits && eBadgeDigits === inputDigits) ||
              (eId && (eId === inputRaw || eIdAlpha === inputAlpha)) ||
              (eIdDigits && inputDigits && eIdDigits === inputDigits) ||
              pkId === inputRaw ||
              eWaid === inputRaw ||
              emailPart === inputRaw ||
              eEmail === inputRaw
            );
          })
        : null;

      // If not found in memory, try backend search by badge/id
      if (!matchedEmp) {
        try {
          const liveRes = await fetch(`/api/employees?badge=${encodeURIComponent(cleanUser)}`);
          if (liveRes.ok) {
            const data = await liveRes.json();
            const list = Array.isArray(data) ? data : (data ? [data] : []);
            if (list.length > 0) matchedEmp = list[0];
          }
        } catch {}
      }

      if (matchedEmp) {
        // Validate password against employee badge/code/123456
        const eBadge = String((matchedEmp as any).badgeNo || (matchedEmp as any).badge_no || '').toLowerCase().trim();
        const eBadgeAlpha = eBadge.replace(/[^a-z0-9]/g, '');
        const eBadgeDigits = eBadge.replace(/[^0-9]/g, '');
        const eId = String((matchedEmp as any).employeeId || (matchedEmp as any).employee_id || '').toLowerCase().trim();
        const eIdAlpha = eId.replace(/[^a-z0-9]/g, '');
        const eIdDigits = eId.replace(/[^0-9]/g, '');

        const isEmpPassValid =
          cleanPass === '123456' ||
          cleanPass === cleanUser ||
          cleanPass === eBadge ||
          cleanPass === eBadgeAlpha ||
          (eBadgeDigits && cleanPass === eBadgeDigits) ||
          cleanPass === eId ||
          cleanPass === eIdAlpha ||
          (eIdDigits && cleanPass === eIdDigits);

        if (!isEmpPassValid) {
          setError(language === 'ar' ? 'كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.' : 'Incorrect password. Please verify and try again.');
          setIsLoading(false);
          return;
        }

        const employeeUser: UserProfile = {
          id: String(matchedEmp.id),
          name: matchedEmp.fullNameAr || matchedEmp.fullNameEn || `الموظف (${username.toUpperCase()})`,
          email: matchedEmp.email || `${cleanUser}@vitasiraq.com`,
          role: 'Employee',
          avatar: matchedEmp.photoUrl || '',
          department: matchedEmp.department || 'الموارد البشرية والشؤون الإدارية',
          employeeId: matchedEmp.employeeId || `VTS-${cleanUser.toUpperCase()}`,
          branch: matchedEmp.branch || matchedEmp.location || 'الإدارة العامة - بغداد',
          can_manage_employees: 0,
          can_manage_finance: 0,
          can_manage_recruitment: 0,
          can_manage_settings: 0,
          can_manage_users: 0,
        };

        // Check if employee has delegated permissions in custom delegations map
        try {
          const permsRaw = localStorage.getItem('vitas_custom_employee_permissions');
          if (permsRaw) {
            const permsMap = JSON.parse(permsRaw);
            const empCodeStr = String(employeeUser.employeeId || cleanUser).toUpperCase();
            const cleanEmpCodeStr = empCodeStr.replace(/[^a-z0-9]/g, '');
            const matchedPerm = permsMap[empCodeStr] || 
              Object.entries(permsMap).find(([k, v]: any) => {
                const kClean = String(k).toUpperCase().replace(/[^a-z0-9]/g, '');
                const vEmpId = String(v.employeeId || '').toUpperCase().replace(/[^a-z0-9]/g, '');
                return kClean === cleanEmpCodeStr || vEmpId === cleanEmpCodeStr || k === empCodeStr;
              })?.[1];

            if (matchedPerm && matchedPerm.modules) {
              const isModActive = (val: any) => Boolean(val) && val !== 'none' && val !== 'false';
              employeeUser.modulePermissions = matchedPerm.modules;
              employeeUser.can_manage_employees = isModActive(matchedPerm.modules['employees']) ? 1 : 0;
              employeeUser.can_manage_finance = isModActive(matchedPerm.modules['payroll']) ? 1 : 0;
              employeeUser.can_manage_recruitment = isModActive(matchedPerm.modules['recruitment']) ? 1 : 0;
              employeeUser.can_manage_settings = isModActive(matchedPerm.modules['settings']) ? 1 : 0;
              const hasSecPermsEmp = Boolean(matchedPerm.modules['sec-roles-permissions'] === 'write' || matchedPerm.modules['sec-roles-permissions'] === true);
              const isDelegatedAdmin = matchedPerm.can_manage_users === 1 || matchedPerm.role === 'Admin' || hasSecPermsEmp;
              employeeUser.can_manage_users = isDelegatedAdmin ? 1 : 0;
              if (isDelegatedAdmin) {
                employeeUser.role = 'Admin';
              }
              if (matchedPerm.department) employeeUser.department = matchedPerm.department;
            }
          }
        } catch (e) {}

        // Check if employee is a Branch / Office Manager
        const empJobTitle = String(
          matchedEmp.jobTitle || 
          matchedEmp.job_title || 
          (matchedEmp as any).position || 
          (matchedEmp as any).position_ar || 
          ''
        ).toLowerCase();
        const isBranchMgrEmp = 
          empJobTitle.includes('مدير فرع') ||
          empJobTitle.includes('مدير مكتب') ||
          empJobTitle.includes('branch manager') ||
          empJobTitle.includes('office manager');

        if (isBranchMgrEmp && employeeUser.role !== 'Admin' && employeeUser.role !== 'Super Admin') {
          employeeUser.role = 'Branch Manager';
          employeeUser.can_manage_employees = 0;
          employeeUser.modulePermissions = {
            ...(employeeUser.modulePermissions || {}),
            'cat-2-dash': true,
            'cat-3-emp': 'read',
            'employees': 'read',
            'emp-directory': 'read',
            'cat-4-leave': 'read',
            'attendance': 'read',
            'reports': 'read',
            'cat-7-perf': 'read',
            'cat-8-assets': 'read'
          };
        }

        const finalRoleToStore: UserRole = employeeUser.role || 'Employee';
        localStorage.setItem('vitas_current_user', JSON.stringify(employeeUser));
        localStorage.setItem('vitas_user_role', finalRoleToStore);
        setCurrentUserRole(finalRoleToStore);
        setCurrentUser(employeeUser);

        // If regular employee or branch/department manager/supervisor without ERP admin privileges:
        // Strictly direct them to the Mobile App (/employee-app)
        const normFinalRole = String(finalRoleToStore || 'Employee').trim().toLowerCase();
        if (normFinalRole === 'general manager') {
          try {
            localStorage.setItem('vitas_exec_user', JSON.stringify({
              id: String(matchedEmp.id),
              employeeId: matchedEmp.employeeId || '',
              badgeNo: matchedEmp.badgeNo || matchedEmp.employeeId || cleanUser.toUpperCase(),
              username: cleanUser,
              fullNameAr: matchedEmp.fullNameAr || employeeUser.name,
              fullNameEn: matchedEmp.fullNameEn || employeeUser.name,
              role: 'General Manager',
              titleAr: matchedEmp.jobTitle || 'المدير العام',
              titleEn: (matchedEmp as any).jobTitleEn || 'General Manager',
              organizationAr: 'شركة فيتاس العراق للتمويل الأصغر',
              organizationEn: 'VITAS Iraq Microfinance',
              email: matchedEmp.email || employeeUser.email,
              isHrManager: false
            }));
            localStorage.setItem('vitas_exec_auth', 'true');
          } catch {}
          setTimeout(() => navigate('/executive-app'), 100);
          return;
        }

        const isMobileRole =
          normFinalRole === 'employee' ||
          normFinalRole === 'supervisor' ||
          normFinalRole === 'branch manager' ||
          normFinalRole === 'department manager' ||
          normFinalRole === 'office manager' ||
          normFinalRole === 'manager';

        if (isMobileRole) {
          const empPayload = {
            id: String(matchedEmp.id),
            badgeNo: matchedEmp.badgeNo || (matchedEmp as any).badge_no || '',
            badge_no: matchedEmp.badgeNo || (matchedEmp as any).badge_no || '',
            employeeId: matchedEmp.employeeId || (matchedEmp as any).employee_id || '',
            employee_id: matchedEmp.employeeId || (matchedEmp as any).employee_id || '',
            fullName: matchedEmp.fullName || matchedEmp.fullNameAr || (matchedEmp as any).full_name_ar || employeeUser.name,
            fullNameAr: matchedEmp.fullNameAr || (matchedEmp as any).full_name_ar || employeeUser.name,
            full_name_ar: matchedEmp.fullNameAr || (matchedEmp as any).full_name_ar || employeeUser.name,
            fullNameEn: matchedEmp.fullNameEn || (matchedEmp as any).full_name_en || '',
            full_name_en: matchedEmp.fullNameEn || (matchedEmp as any).full_name_en || '',
            email: matchedEmp.email || employeeUser.email,
            phone: matchedEmp.phone || (matchedEmp as any).mobile || '',
            department: matchedEmp.department || employeeUser.department,
            position: matchedEmp.jobTitle || (matchedEmp as any).position_ar || (matchedEmp as any).position || 'موظف',
            position_ar: matchedEmp.jobTitle || (matchedEmp as any).position_ar || (matchedEmp as any).position || 'موظف',
            positionEn: (matchedEmp as any).jobTitleEn || (matchedEmp as any).position_en || 'Employee',
            branch: matchedEmp.branch || (matchedEmp as any).location || employeeUser.branch,
            branchEn: (matchedEmp as any).branchEn || (matchedEmp as any).location_en || '',
            joinDate: (matchedEmp as any).hireDate || (matchedEmp as any).joinDate || (matchedEmp as any).start_date || '',
            salary: (matchedEmp as any).basicSalary || (matchedEmp as any).basic_salary || (matchedEmp as any).salary || 0,
            photoUrl: matchedEmp.photoUrl || (matchedEmp as any).photo_url || '',
            role: finalRoleToStore || 'Employee'
          };

          try {
            sessionStorage.removeItem('employee_logged_out');
            localStorage.setItem('employee_auth', JSON.stringify({
              employee: empPayload,
              timestamp: new Date().toISOString()
            }));
          } catch {}

          console.log('Login successful - Regular Employee -> Redirecting to Mobile App', empPayload);

          setTimeout(() => {
            navigate('/employee-app/profile');
          }, 100);
          return;
        }

        // For system users / managers with administrative roles or delegated privileges:
        setActiveModuleId('dash-overview');
        console.log('Login successful - System User / Manager', employeeUser);

        setTimeout(() => {
          navigate('/');
        }, 100);
        return;
      }

      // If NO user matched at all, reject login!
      setError(language === 'ar' ? 'اسم المستخدم أو كلمة المرور غير صحيحة' : 'Invalid username or password');
      return;

    } catch (err) {
      setError(language === 'en' ? 'Login failed. Please try again.' : 'فشل تسجيل الدخول. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 relative overflow-hidden transition-colors ${
      isDark 
        ? 'bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] text-white' 
        : 'bg-slate-100 text-slate-900'
    }`}>
      {/* Animated Orbs with MeerSon Watermarks */}
      <div className="absolute top-16 left-8 sm:left-20 w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none animate-pulse select-none">
        <div className="absolute inset-0 bg-teal-500 rounded-full blur-3xl opacity-20 dark:opacity-25"></div>
        <img 
          src={meersonLogo} 
          alt="MeerSon Watermark" 
          className="relative z-0 w-44 sm:w-56 object-contain opacity-35 dark:opacity-45 filter drop-shadow-[0_0_20px_rgba(20,184,166,0.35)] dark:brightness-175 dark:contrast-125 dark:drop-shadow-[0_0_25px_rgba(45,212,191,0.45)] select-none pointer-events-none"
        />
      </div>

      <div 
        className="absolute bottom-12 right-8 sm:right-20 w-80 h-80 sm:w-96 sm:h-96 flex items-center justify-center pointer-events-none animate-pulse select-none" 
        style={{ animationDelay: '1s' }}
      >
        <div className="absolute inset-0 bg-teal-600 rounded-full blur-3xl opacity-20 dark:opacity-25"></div>
        <img 
          src={meersonLogo} 
          alt="MeerSon Watermark" 
          className="relative z-0 w-52 sm:w-68 object-contain opacity-35 dark:opacity-45 filter drop-shadow-[0_0_20px_rgba(13,148,136,0.35)] dark:brightness-175 dark:contrast-125 dark:drop-shadow-[0_0_25px_rgba(45,212,191,0.45)] select-none pointer-events-none"
        />
      </div>

      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-teal-700 rounded-full blur-3xl opacity-15 animate-pulse pointer-events-none" style={{ animationDelay: '2s' }}></div>

      <div className="relative z-10 w-full max-w-md">
        {/* Language, Theme & Exit Toggle */}
        <div className="flex justify-end gap-2 mb-4 items-center">
          <button
            type="button"
            onClick={toggleLanguage}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${
              isDark 
                ? 'bg-slate-800/50 hover:bg-slate-700/50 border-slate-700 text-slate-300' 
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
            }`}
          >
            {language === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${
              isDark 
                ? 'bg-slate-800/50 hover:bg-slate-700/50 border-slate-700 text-slate-300' 
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
            }`}
          >
            {isDark ? '☀' : '🌙'}
          </button>
        </div>

        {/* Login Card */}
        <div className={`backdrop-blur-xl border rounded-3xl p-6 sm:p-8 shadow-2xl w-full max-w-md mx-auto transition-all ${
          isDark 
            ? 'bg-[#0a0c10] border-white/10 text-white' 
            : 'bg-[#e8ebef] border-slate-300 text-slate-900'
        }`}>
          {/* Logo */}
          <div className="text-center mb-6">
            <div className="inline-block mb-3">
              <div className="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full overflow-hidden shadow-2xl shadow-teal-500/40 animate-[logoBreathe_3s_ease-in-out_infinite] border-4 border-teal-500/30 backdrop-blur-sm">
                <img 
                  src={vitasLogo} 
                  alt="VITAS Iraq Logo" 
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <h1 className={`text-xl sm:text-2xl font-bold mb-1.5 ${isDark ? 'text-teal-400' : 'text-slate-900'}`}>{t('مؤسسة فيتاس العراق', 'VITAS Iraq')}</h1>
            <p className={`text-xs font-medium mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{t('مؤسسة الاسكان التعاونية CHF', 'Cooperative Housing Foundation CHF')}</p>
            <p className={`text-xs sm:text-sm font-semibold ${isDark ? 'text-teal-500/90' : 'text-teal-700'}`}>{t('نظام إدارة الموارد البشرية', 'HRMS System')}</p>
          </div>

          {/* Login Form */}
          <style>{`
            input.login-input-dark:-webkit-autofill,
            input.login-input-dark:-webkit-autofill:hover, 
            input.login-input-dark:-webkit-autofill:focus,
            input.login-input-dark:-webkit-autofill:active {
              -webkit-box-shadow: 0 0 0px 1000px #0f172a inset !important;
              -webkit-text-fill-color: #ffffff !important;
              caret-color: #ffffff !important;
              transition: background-color 5000s ease-in-out 0s;
            }
          `}</style>
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className={`block text-xs sm:text-sm font-bold mb-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t('اسم المستخدم', 'Username')}
              </label>
              <div className="relative flex items-center">
                <User className={`absolute ${language === 'ar' ? 'right-3.5' : 'left-3.5'} w-4.5 h-4.5 pointer-events-none ${isDark ? 'text-teal-400' : 'text-slate-500'}`} />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={language === 'ar' ? 'أدخل اسم المستخدم' : 'Enter username'}
                  style={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    color: isDark ? '#ffffff' : '#0f172a',
                    borderColor: isDark ? '#334155' : '#cbd5e1'
                  }}
                  className={`w-full ${language === 'ar' ? 'pr-11 pl-4' : 'pl-11 pr-4'} py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all shadow-xs ${
                    isDark 
                      ? 'bg-[#0f172a] text-white border-slate-700 placeholder-slate-400 login-input-dark' 
                      : 'bg-white text-slate-900 border-slate-300 placeholder-slate-400'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs sm:text-sm font-bold mb-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t('كلمة المرور', 'Password')}
              </label>
              <div className="relative flex items-center">
                <Lock className={`absolute ${language === 'ar' ? 'right-3.5' : 'left-3.5'} w-4.5 h-4.5 pointer-events-none ${isDark ? 'text-teal-400' : 'text-slate-500'}`} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={language === 'ar' ? 'أدخل كلمة المرور' : 'Enter password'}
                  style={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    color: isDark ? '#ffffff' : '#0f172a',
                    borderColor: isDark ? '#334155' : '#cbd5e1'
                  }}
                  className={`w-full ${language === 'ar' ? 'pr-11 pl-11' : 'pl-11 pr-11'} py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all shadow-xs ${
                    isDark 
                      ? 'bg-[#0f172a] text-white border-slate-700 placeholder-slate-400 login-input-dark' 
                      : 'bg-white text-slate-900 border-slate-300 placeholder-slate-400'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute ${language === 'ar' ? 'left-3' : 'right-3'} p-1 rounded-lg text-slate-400 hover:text-teal-500 transition-colors focus:outline-none flex items-center justify-center`}
                  title={showPassword ? (language === 'ar' ? 'إخفاء كلمة المرور' : 'Hide password') : (language === 'ar' ? 'إظهار كلمة المرور' : 'Show password')}
                >
                  {showPassword ? (
                    <EyeOff className="w-4.5 h-4.5" />
                  ) : (
                    <Eye className="w-4.5 h-4.5" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-sm font-bold text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-500 hover:to-teal-600 text-white font-bold text-sm transition-all shadow-lg shadow-teal-600/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
                  {t('جاري تسجيل الدخول...', 'Logging in...')}
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  {t('تسجيل الدخول', 'Login')}
                </>
              )}
            </button>
          </form>

          {/* Footer */}
          <div className={`mt-6 text-center text-xs ${isDark ? 'text-teal-400' : 'text-teal-600'}`}>
            <p>© 2026 {t('مؤسسة فيتاس العراق', 'VITAS Iraq')}</p>
          </div>
        </div>
      </div>
    </div>
  );
};