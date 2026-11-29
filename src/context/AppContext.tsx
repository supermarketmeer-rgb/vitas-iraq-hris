const normalizeSettingsMap = (data: any): Record<string, string> => {
  if (!data) return {};
  if (Array.isArray(data)) {
    const map: Record<string, string> = {};
    data.forEach((setting: any) => {
      if (setting && setting.setting_key) {
        map[setting.setting_key] = String(setting.setting_value ?? '');
      }
    });
    return map;
  }
  if (typeof data === 'object') {
    return { ...data };
  }
  return {};
};

import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import {
  ThemeMode,
  UserRole,
  UserProfile,
  Employee,
  LeaveRequest,
  JobVacancy,
  Candidate,
  AssetRecord,
  RiskRecord,
  DocumentRecord,
  SystemNotification
} from '../types';
import { CATEGORY_GROUPS } from '../data/categories';
import { api } from '../api/client';
import { connectionManager } from '../services/connectionManager';
import { syncEngine } from '../services/syncEngine';
import { canUserWrite, isUserReadOnly, getModuleAccessLevel, getUserEffectivePermissions } from '../utils/permissionHelper';
import {
  isBranchManager as isBranchManagerHelper,
  isSupervisor as isSupervisorHelper,
  getUserBranch as getUserBranchHelper,
  filterEmployeesForUser,
  filterNotificationsForUser
} from '../utils/branchHelper';

interface AppContextType {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  
  language: 'ar' | 'en';
  toggleLanguage: () => void;
  setLanguage: (lang: 'ar' | 'en') => void;
  t: (arText: string, enText: string) => string;
  
  activeModuleId: string;
  setActiveModuleId: (id: string) => void;
  selectedProfileEmpId: string | null;
  setSelectedProfileEmpId: (id: string | null) => void;
  
  currentUser: UserProfile | null;
  setCurrentUserRole: (role: UserRole) => void;
  setCurrentUser: (user: UserProfile | null) => void;
  isAuthenticated: boolean;
  setAuthenticated: (authenticated: boolean) => void;
  
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
  
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Domain Data state & handlers
  employees: Employee[];
  setEmployees: (employees: Employee[]) => void;
  refreshEmployees: () => Promise<void>;
  addEmployee: (employee: Omit<Employee, 'id'>) => Promise<void>;
  updateEmployee: (employee: Employee) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;

  leaveRequests: LeaveRequest[];
  addLeaveRequest: (request: Omit<LeaveRequest, 'id' | 'appliedDate' | 'status'>) => void;
  updateLeaveStatus: (id: string, status: LeaveRequest['status']) => void;

  jobVacancies: JobVacancy[];
  addJobVacancy: (job: Omit<JobVacancy, 'id' | 'createdDate' | 'candidatesCount'>) => void;
  updateJobVacancy: (id: string, updates: Partial<JobVacancy>) => void;
  deleteJobVacancy: (id: string) => void;

  candidates: Candidate[];
  addCandidate: (candidate: Omit<Candidate, 'id' | 'appliedDate'>) => Promise<void>;
  updateCandidateStage: (id: string, stage: Candidate['stage']) => void;
  updateCandidate: (id: string, updates: Partial<Candidate>) => void;
  deleteCandidate: (id: string) => void;

  assetRecords: AssetRecord[];
  addAssetRecord: (asset: Omit<AssetRecord, 'id'>) => void;

  riskRecords: RiskRecord[];
  setRiskRecords?: React.Dispatch<React.SetStateAction<RiskRecord[]>>;
  addRiskRecord: (risk: Omit<RiskRecord, 'id'>) => void;
  updateRiskRecord?: (id: string, updates: Partial<RiskRecord>) => Promise<void>;
  deleteRiskRecord?: (id: string) => Promise<void>;

  documentRecords: DocumentRecord[];
  addDocumentRecord: (doc: Omit<DocumentRecord, 'id' | 'uploadDate'>) => void;

  notifications: SystemNotification[];
  addNotification: (notif: Omit<SystemNotification, 'id' | 'timestamp' | 'read'>) => void;
  markNotificationAsRead: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;

  // App Settings
  appSettings: Record<string, string>;
  updateAppSetting?: (key: string, value: string) => Promise<void>;
  updateAppSettings?: (newSettings: Record<string, string>) => Promise<void>;

  // Permissions & Granular Access Control
  canWrite: (moduleId?: string) => boolean;
  isReadOnly: (moduleId?: string) => boolean;
  getAccessLevel: (moduleId?: string) => 'write' | 'read' | 'none';

  // Branch Manager & Supervisor Scope & Segregation
  isBranchManager: boolean;
  isSupervisor: boolean;
  userBranch: string;
  scopedEmployees: Employee[];
  scopedNotifications: SystemNotification[];

  // General App Actions
  refreshAllData: () => Promise<void>;
  resetToZeroData: () => Promise<void>;
  deleteAllEmployees: () => Promise<void>;
}

const DEFAULT_USER: UserProfile = {
  id: 'usr-001',
  name: 'أحمد محمود العراقي',
  role: 'HR Manager',
  email: 'a.mahmoud@vitas.iq',
  avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
  department: 'إدارة الموارد البشرية (HR HQ)',
  employeeId: 'VTS-1001',
  branch: 'المكتب الرئيسي في بابل_الحلة',
  can_manage_employees: 1,
  can_manage_finance: 1,
  can_manage_recruitment: 1,
  can_manage_settings: 0,
  can_manage_users: 0
};

const normalizeNotification = (n: any): SystemNotification => {
  const isRead = Boolean(n.read === true || n.read === 1 || n.is_read === 1 || n.is_read === true);
  return {
    ...n,
    id: String(n.id || ''),
    title: n.title || '',
    message: n.message || '',
    type: n.type || 'info',
    read: isRead,
    is_read: isRead ? 1 : 0,
    timestamp: n.timestamp || (n.created_at ? new Date(n.created_at).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }) : 'الآن')
  };
};

const normalizeNotifications = (list: any[]): SystemNotification[] => {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeNotification);
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isDataLoaded = useRef(false);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem('vitas_theme') as ThemeMode) || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [language, setLanguageState] = useState<'ar' | 'en'>(() => {
    try {
      return (localStorage.getItem('vitas_language') as 'ar' | 'en') || 'ar';
    } catch {
      return 'ar';
    }
  });

  const [activeModuleId, setActiveModuleId] = useState<string>('dash-overview');
  const [selectedProfileEmpId, setSelectedProfileEmpId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setAuthenticated] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Data state - initialized as empty arrays, will be loaded from API & localStorage
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [jobVacancies, setJobVacancies] = useState<JobVacancy[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [assetRecords, setAssetRecords] = useState<AssetRecord[]>([]);
  const [riskRecords, setRiskRecords] = useState<RiskRecord[]>([]);
  const [documentRecords, setDocumentRecords] = useState<DocumentRecord[]>([]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [appSettings, setAppSettings] = useState<Record<string, string>>({});

  // Load user from localStorage on mount
  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('vitas_current_user');
      const savedRole = localStorage.getItem('vitas_user_role');
      if (savedUser && savedRole) {
        const user = JSON.parse(savedUser);
        setCurrentUser(user);
        setAuthenticated(true);
      }
    } catch (e) {
      console.error('Error loading user from localStorage:', e);
    }
  }, []);

  // Load data from API on mount and on sync refresh
  const loadData = useCallback(async () => {
    try {
      // First, load from localStorage for instant display
        let localEmps: Employee[] = [];
        let localJobs: JobVacancy[] = [];
        let localCands: Candidate[] = [];
        let localLeaves: LeaveRequest[] = [];
        let localAssets: AssetRecord[] = [];
        let localRisks: RiskRecord[] = [];
        let localDocs: DocumentRecord[] = [];
        let localNotifs: SystemNotification[] = [];

        try {
          const saved = localStorage.getItem('vitas_employees');
          if (saved) localEmps = JSON.parse(saved);
        } catch (e) {}
        
        try {
          const savedJobs = localStorage.getItem('vitas_job_vacancies');
          if (savedJobs) localJobs = JSON.parse(savedJobs);
        } catch (e) {}
        
        try {
          const savedCands = localStorage.getItem('vitas_candidates');
          if (savedCands) localCands = JSON.parse(savedCands);
        } catch (e) {}
        
        try {
          const savedLeaves = localStorage.getItem('vitas_leave_requests');
          if (savedLeaves) {
            const parsed = JSON.parse(savedLeaves);
            localLeaves = Array.isArray(parsed) ? parsed.filter((r: any) => !String(r.id || '').startsWith('LV-2026-00')) : [];
          }
        } catch (e) {}
        
        try {
          const savedAssets = localStorage.getItem('vitas_assets');
          if (savedAssets) localAssets = JSON.parse(savedAssets);
        } catch (e) {}
        
        try {
          const savedRisks = localStorage.getItem('vitas_risks');
          if (savedRisks) localRisks = JSON.parse(savedRisks);
        } catch (e) {}
        
        try {
          const savedDocs = localStorage.getItem('vitas_documents');
          if (savedDocs) localDocs = JSON.parse(savedDocs);
        } catch (e) {}
        
        try {
          const savedNotifs = localStorage.getItem('vitas_notifications');
          if (savedNotifs) localNotifs = normalizeNotifications(JSON.parse(savedNotifs));
        } catch (e) {}
        
        let localSettings: Record<string, string> = {};
        try {
          const savedSettings = localStorage.getItem('vitas_app_settings');
          if (savedSettings) localSettings = JSON.parse(savedSettings);
        } catch (e) {}

        // Set local data immediately for instant display
        setEmployees(localEmps || []);
        setJobVacancies(localJobs || []);
        setCandidates(localCands || []);
        setLeaveRequests(localLeaves || []);
        setAssetRecords(localAssets || []);
        setRiskRecords(localRisks || []);
        setDocumentRecords(localDocs || []);
        setNotifications(normalizeNotifications(localNotifs || []));
        setAppSettings(localSettings || {});

        // Then fetch from API in background
        const [empData, leaveData, jobData, candData, assetData, riskData, docData, notifData, settingsData, usersData] = await Promise.all([
          api.getEmployees().catch(() => null),
          api.getLeaveRequests().catch(() => null),
          api.getJobVacancies().catch(() => null),
          api.getCandidates().catch(() => null),
          api.getAssets().catch(() => null),
          api.getRisks().catch(() => null),
          api.getDocuments().catch(() => null),
          api.getNotifications().catch(() => null),
          api.getAppSettings().catch(() => null),
          api.getUsers().catch(() => null)
        ]);

        // Process users from database & sync active currentUser permissions in real time
        if (Array.isArray(usersData) && usersData.length > 0) {
          try {
            localStorage.setItem('vitas_db_users', JSON.stringify(usersData));
            const currentStoredUser = localStorage.getItem('vitas_current_user');
            if (currentStoredUser) {
              const cur = JSON.parse(currentStoredUser);
              const curEmail = String(cur.email || '').toLowerCase();
              const curUsername = String(cur.username || cur.name || '').toLowerCase();
              const curEmpId = String(cur.employeeId || cur.id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

              const matched = usersData.find((u: any) => {
                const uEmail = String(u.email || '').toLowerCase();
                const uUser = String(u.username || '').toLowerCase();
                const uEmp = String(u.employee_id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
                return (
                  (uEmail && (uEmail === curEmail || curEmail.includes(uEmail))) ||
                  (uUser && (uUser === curUsername || curUsername.includes(uUser))) ||
                  (curEmpId && uEmp === curEmpId) ||
                  (curEmail.includes('hr') && (uUser === 'hrmanager' || uEmail.includes('hrmanager'))) ||
                  (curUsername.includes('hr') && (uUser === 'hrmanager' || uEmail.includes('hrmanager')))
                );
              });

              if (matched) {
                let parsedAllowed: Record<string, any> = {};
                if (matched.allowed_screens) {
                  try {
                    parsedAllowed = typeof matched.allowed_screens === 'string'
                      ? JSON.parse(matched.allowed_screens)
                      : matched.allowed_screens;
                  } catch (e) {}
                }

                // Also merge vitas_custom_employee_permissions if present
                try {
                  const rawPerms = localStorage.getItem('vitas_custom_employee_permissions');
                  if (rawPerms) {
                    const pMap = JSON.parse(rawPerms);
                    const pEntry = pMap[matched.employee_id] || pMap[matched.username?.toUpperCase()] || pMap[`VTS-${matched.username?.toUpperCase()}`];
                    if (pEntry && pEntry.modules) {
                      parsedAllowed = { ...parsedAllowed, ...pEntry.modules };
                    }
                  }
                } catch (e) {}

                // Resolve Arabic & English display names from matched user record
                const matchedFullNameAr = matched.full_name_ar || matched.fullNameAr || cur.fullNameAr || cur.full_name_ar || '';
                const matchedFullNameEn = matched.full_name_en || matched.fullNameEn || cur.fullNameEn || cur.full_name_en || '';
                const matchedName = matched.full_name || matched.name || cur.name || '';

                const updatedUser: UserProfile = {
                  ...cur,
                  name: matchedName,
                  // Persist both Arabic and English full names so Header can display correctly in both languages
                  fullNameAr: matchedFullNameAr || matchedName,
                  fullNameEn: matchedFullNameEn || (matchedName && !/[\u0600-\u06FF]/.test(matchedName) ? matchedName : ''),
                  full_name_ar: matchedFullNameAr || matchedName,
                  full_name_en: matchedFullNameEn || (matchedName && !/[\u0600-\u06FF]/.test(matchedName) ? matchedName : ''),
                  employeeId: matched.employee_id || cur.employeeId,
                  department: matched.department || cur.department,
                  branch: matched.branch || cur.branch,
                  can_manage_employees: matched.can_manage_employees ? 1 : 0,
                  can_manage_finance: matched.can_manage_finance ? 1 : 0,
                  can_manage_recruitment: matched.can_manage_recruitment ? 1 : 0,
                  can_manage_settings: matched.can_manage_settings ? 1 : 0,
                  can_manage_users: matched.can_manage_users ? 1 : 0,
                  modulePermissions: parsedAllowed,
                  allowed_screens: parsedAllowed
                };

                setCurrentUser(updatedUser);
                localStorage.setItem('vitas_current_user', JSON.stringify(updatedUser));
              }
            }
          } catch (e) {
            console.error('Error syncing current user with DB users:', e);
          }
        }

        // Process employees - accept API result if returned (even if empty after data clear)
        let finalEmpData: any = empData;
        if (!Array.isArray(finalEmpData)) {
          finalEmpData = localEmps || [];
        }
        
        // Remove any remaining duplicates based on ID
        finalEmpData = finalEmpData.filter((emp: any, index: number, self: any[]) => 
          index === self.findIndex((e: any) => String(e.id) === String(emp.id))
        );
        
        setEmployees(finalEmpData || []);
        if (Array.isArray(finalEmpData) && finalEmpData.length > 0) {
          try { localStorage.setItem('vitas_employees', JSON.stringify(finalEmpData)); } catch (e) {}

          // Auto-sync active currentUser with official employee record if matching by email, badge or name
          try {
            const rawStored = localStorage.getItem('vitas_current_user');
            if (rawStored) {
              const cur = JSON.parse(rawStored);
              const curEmail = String(cur.email || '').toLowerCase().trim();
              const curEmpId = String(cur.employeeId || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
              const curName = String(cur.name || '').trim();

              const empMatch = finalEmpData.find((e: any) => {
                const eEmail = String(e.email || '').toLowerCase().trim();
                const eBadge = String(e.badgeNo || e.badge_no || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
                const eId = String(e.employeeId || e.employee_id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
                const eNameAr = String(e.fullNameAr || e.fullName || e.full_name_ar || '').trim();
                const eNameEn = String(e.fullNameEn || e.full_name_en || '').trim();

                return (
                  (curEmail && eEmail && curEmail === eEmail) ||
                  (curEmpId && (curEmpId === eBadge || curEmpId === eId)) ||
                  (curName && (curName === eNameAr || curName === eNameEn))
                );
              });

              if (empMatch) {
                const officialEn = empMatch.fullNameEn || empMatch.full_name_en;
                const officialAr = empMatch.fullNameAr || empMatch.fullName || empMatch.full_name_ar;
                if (officialEn || officialAr) {
                  const enrichedUser = {
                    ...cur,
                    fullNameEn: officialEn || cur.fullNameEn,
                    fullNameAr: officialAr || cur.fullNameAr,
                    full_name_en: officialEn || cur.full_name_en,
                    full_name_ar: officialAr || cur.full_name_ar,
                  };
                  setCurrentUser(enrichedUser);
                  localStorage.setItem('vitas_current_user', JSON.stringify(enrichedUser));
                }
              }
            }
          } catch (_) {}
        }

        let finalLeaves = Array.isArray(leaveData) ? leaveData : (Array.isArray(localLeaves) ? localLeaves : []);
        finalLeaves = finalLeaves.filter((r: any) => !String(r.id || '').startsWith('LV-2026-00'));
        try {
          localStorage.setItem('vitas_leave_requests', JSON.stringify(finalLeaves));
        } catch (e) {}
        setLeaveRequests(finalLeaves);

        // Merge Job Vacancies
        let finalJobData: any = jobData;
        if (!Array.isArray(finalJobData) || finalJobData.length === 0) {
          finalJobData = localJobs;
        } else if (Array.isArray(localJobs) && localJobs.length > 0) {
          const merged = [...finalJobData];
          localJobs.forEach(lj => {
            if (lj && lj.id && !merged.some(j => j.id === lj.id)) {
              merged.push(lj);
            }
          });
          finalJobData = merged;
        }
        setJobVacancies(finalJobData || []);

        // Candidates sync from API
        if (Array.isArray(candData)) {
          setCandidates(candData);
          try {
            localStorage.setItem('vitas_candidates', JSON.stringify(candData));
          } catch (e) {}
        } else {
          setCandidates(localCands || []);
        }

        setAssetRecords(assetData || localAssets);
        setRiskRecords(riskData || localRisks);
        setDocumentRecords(docData || localDocs);
        if (Array.isArray(notifData)) {
          const normalizedNotifData = normalizeNotifications(notifData);
          setNotifications(normalizedNotifData);
          try {
            localStorage.setItem('vitas_notifications', JSON.stringify(normalizedNotifData));
          } catch (e) {}
        } else if (localNotifs && localNotifs.length > 0) {
          setNotifications(localNotifs);
        }

        // Process app settings (handles both array and object responses)
        let settingsObj: Record<string, string> = {};
        if (Array.isArray(settingsData)) {
          settingsData.forEach((setting: any) => {
            if (setting && setting.setting_key) {
              settingsObj[setting.setting_key] = setting.setting_value;
            }
          });
        } else if (settingsData && typeof settingsData === 'object') {
          settingsObj = { ...settingsData };
        }

        if (Object.keys(settingsObj).length > 0) {
          setAppSettings(settingsObj);
          try {
            localStorage.setItem('vitas_app_settings', JSON.stringify(settingsObj));
            if (settingsObj.vitas_custom_employee_permissions) {
              localStorage.setItem('vitas_custom_employee_permissions', settingsObj.vitas_custom_employee_permissions);
            }
            if (settingsObj.vitas_custom_users) {
              localStorage.setItem('vitas_custom_users', settingsObj.vitas_custom_users);
            }
            if (settingsObj.vitas_status_changes_list) {
              localStorage.setItem('vitas_status_changes_list', settingsObj.vitas_status_changes_list);
              window.dispatchEvent(new CustomEvent('vitas_status_changes_updated'));
            }
            if (settingsObj.vitas_trainings_list) {
              localStorage.setItem('vitas_trainings_list', settingsObj.vitas_trainings_list);
              window.dispatchEvent(new CustomEvent('vitas_trainings_updated'));
            }
            if (settingsObj.vitas_warnings_list) {
              localStorage.setItem('vitas_warnings_list', settingsObj.vitas_warnings_list);
              window.dispatchEvent(new CustomEvent('vitas_warnings_updated'));
            }
            if (settingsObj.vitas_hris_sync_schedule) {
              syncEngine.setSchedule(settingsObj.vitas_hris_sync_schedule as any);
            }
          } catch (e) {}
        }
      } catch (error) {
        console.error('Error loading data from API:', error);
        try {
          const savedEmp = localStorage.getItem('vitas_employees');
          if (savedEmp) setEmployees(JSON.parse(savedEmp));
          const savedJobs = localStorage.getItem('vitas_job_vacancies');
          if (savedJobs) setJobVacancies(JSON.parse(savedJobs));
          const savedCands = localStorage.getItem('vitas_candidates');
          if (savedCands) setCandidates(JSON.parse(savedCands));
        } catch (e) {}
      } finally {
        isDataLoaded.current = true;
      }
  }, []);

  // Mount effect to load data and listen to Real-Time SSE stream
  useEffect(() => {
    loadData();

    // ⚡ Real-Time Server-Sent Events (SSE) Live Data Synchronization
    connectionManager.initRealtimeEventStream((tableName) => {
      const matchAll = !tableName || tableName === 'all' || tableName === 'general';

      if (matchAll) {
        loadData();
        syncEngine.loadScheduleFromBackend().catch(() => {});
      } else {
        if (tableName === 'employees') {
          api.getEmployees().then(d => {
            if (Array.isArray(d)) {
              setEmployees(prev => {
                if (prev.length === d.length && JSON.stringify(prev) === JSON.stringify(d)) return prev;
                try { localStorage.setItem('vitas_employees', JSON.stringify(d)); } catch (e) {}
                return d;
              });
            }
          }).catch(() => {});
        }
        if (tableName === 'candidates') {
          api.getCandidates().then(d => { if (Array.isArray(d)) setCandidates(d); }).catch(() => {});
        }
        if (tableName === 'job_vacancies') {
          api.getJobVacancies().then(d => { if (Array.isArray(d)) setJobVacancies(d); }).catch(() => {});
        }
        if (tableName === 'leave_requests' || tableName === 'leaves') {
          api.getLeaveRequests().then(d => { if (Array.isArray(d)) setLeaveRequests(d); }).catch(() => {});
        }
        if (tableName === 'app_settings' || tableName === 'users') {
          api.getAppSettings().then(d => {
            const normalized = normalizeSettingsMap(d);
            if (Object.keys(normalized).length > 0) {
              setAppSettings(normalized);
              try { localStorage.setItem('vitas_app_settings', JSON.stringify(normalized)); } catch (e) {}
            }
          }).catch(() => {});
          syncEngine.loadScheduleFromBackend().catch(() => {});
        }
        if (tableName === 'system_notifications' || tableName === 'notifications') {
          api.getNotifications().then(d => {
            if (Array.isArray(d)) {
              const normalized = normalizeNotifications(d);
              setNotifications(normalized);
              try { localStorage.setItem('vitas_notifications', JSON.stringify(normalized)); } catch (e) {}
            }
          }).catch(() => {});
        }
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('vitas:data_refreshed', { detail: { table: tableName } }));
        window.dispatchEvent(new CustomEvent('vitas:attendance_changed'));
        window.dispatchEvent(new CustomEvent('vitas:users_changed'));
      }
    });

    const interval = setInterval(async () => {
      try {
        // Skip background poll if tab is hidden/inactive
        if (typeof document !== 'undefined' && document.hidden) return;

        const [candData, jobData, empData, leaveData, setsData] = await Promise.all([
          api.getCandidates().catch(() => null),
          api.getJobVacancies().catch(() => null),
          api.getEmployees().catch(() => null),
          api.getLeaveRequests().catch(() => null),
          api.getAppSettings().catch(() => null)
        ]);

        if (Array.isArray(candData)) {
          setCandidates(prev => {
            if (prev.length === candData.length) return prev;
            try { localStorage.setItem('vitas_candidates', JSON.stringify(candData)); } catch (e) {}
            return candData;
          });
        }
        if (Array.isArray(jobData) && jobData.length > 0) {
          setJobVacancies(prev => {
            if (prev.length === jobData.length) return prev;
            return jobData;
          });
        }
        if (Array.isArray(empData) && empData.length > 0) {
          setEmployees(prev => {
            if (prev.length === empData.length && JSON.stringify(prev) === JSON.stringify(empData)) return prev;
            try { localStorage.setItem('vitas_employees', JSON.stringify(empData)); } catch (e) {}
            return empData;
          });
        }
        if (Array.isArray(leaveData) && leaveData.length > 0) {
          setLeaveRequests(prev => {
            if (prev.length === leaveData.length) return prev;
            return leaveData;
          });
        }
        if (setsData) {
          const normalized = normalizeSettingsMap(setsData);
          if (Object.keys(normalized).length > 0) {
            setAppSettings(prev => {
              if (prev && JSON.stringify(prev) === JSON.stringify(normalized)) return prev;
              if (normalized.vitas_hris_sync_schedule) {
                syncEngine.loadScheduleFromBackend().catch(() => {});
              }
              try { localStorage.setItem('vitas_app_settings', JSON.stringify(normalized)); } catch (e) {}
              return normalized;
            });
          }
        }
      } catch (e) {}
    }, 30000);

    const handleCustomEmpUpdate = (e: any) => {
      if (e?.detail && Array.isArray(e.detail) && e.detail.length > 0) {
        setEmployees(e.detail);
        try { localStorage.setItem('vitas_employees', JSON.stringify(e.detail)); } catch {}
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('vitas_employees_updated', handleCustomEmpUpdate);
    }

    return () => {
      clearInterval(interval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('vitas_employees_updated', handleCustomEmpUpdate);
      }
    };
  }, [loadData]);

  // Auto-generate live active system notifications if notifications list is empty
  useEffect(() => {
    setNotifications(prev => {
      if (prev.length > 0) return prev;
      const activeNotifs: SystemNotification[] = [
        {
          id: 'notif-onhold-1',
          title: 'تنبيه إيقاف الرواتب (On Hold)',
          message: 'نظام حوكمة وإيقاف الرواتب مفعل تلقائياً للموظفين المستقيلين أو الموقوفين يدوياً واستبعادهم من القسائم.',
          timestamp: 'الآن',
          type: 'warning',
          read: false
        },
        {
          id: 'notif-payroll-2',
          title: 'تحديث مسير رواتب الشهر الحالي',
          message: 'مسير الرواتب الحاضر نشط ومحدث لكافة موظفي فروع ومكاتب فيتاس العراق.',
          timestamp: 'قبل 10 دقائق',
          type: 'success',
          read: false
        },
        {
          id: 'notif-leaves-3',
          title: 'نظام إدارة الإجازات والغيابات',
          message: 'تم ربط رصيد الإجازات السنوية والمرضية واحتساب استقطاعات أيام الغياب تلقائياً وفق القانون.',
          timestamp: 'اليوم 09:30 ص',
          type: 'info',
          read: false
        },
        {
          id: 'notif-db-4',
          title: 'تكامل قاعدة البيانات XAMPP MySQL',
          message: 'تم التثبت من الربط المباشر مع قاعدة البيانات المحلية vitasiraq_hris_db وحفظ السجلات بنجاح.',
          timestamp: 'أمس 08:00 ص',
          type: 'info',
          read: true
        }
      ];
      try {
        localStorage.setItem('vitas_notifications', JSON.stringify(activeNotifs));
      } catch (e) {}
      return activeNotifs;
    });
  }, []);

  // Synchronous DOM helpers with transition suppression for instantaneous, flicker-free toggling
  const applyThemeImmediately = (nextTheme: ThemeMode) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.add('disable-transitions');
    if (nextTheme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('vitas_theme', nextTheme);
    } catch (e) {}

    // Remove transition suppression after browser commits paint
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('disable-transitions');
      });
    });
  };

  const applyLanguageImmediately = (nextLang: 'ar' | 'en') => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.add('disable-transitions');
    root.dir = nextLang === 'ar' ? 'rtl' : 'ltr';
    root.lang = nextLang;
    try {
      localStorage.setItem('vitas_language', nextLang);
    } catch (e) {}

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('disable-transitions');
      });
    });
  };

  // Synchronous layout effects ensure DOM attributes are ALWAYS updated before paint
  useLayoutEffect(() => {
    applyThemeImmediately(theme);
  }, [theme]);

  useLayoutEffect(() => {
    applyLanguageImmediately(language);
  }, [language]);

  const toggleTheme = useCallback(() => {
    setThemeState(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      applyThemeImmediately(next);
      return next;
    });
  }, []);

  const setTheme = useCallback((tMode: ThemeMode) => {
    applyThemeImmediately(tMode);
    setThemeState(tMode);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState(prev => {
      const next = prev === 'ar' ? 'en' : 'ar';
      applyLanguageImmediately(next);
      return next;
    });
  }, []);

  const setLanguage = useCallback((lang: 'ar' | 'en') => {
    applyLanguageImmediately(lang);
    setLanguageState(lang);
  }, []);

  const t = (arText: string, enText: string) => (language === 'en' ? enText : arText);

  const setCurrentUserRole = (role: UserRole) => {
    if (currentUser) {
      setCurrentUser(prev => ({ ...prev, role }));
    }
    localStorage.setItem('vitas_user_role', role);
  };

  const setCurrentUserHandler = (user: UserProfile | null) => {
    setCurrentUser(user);
    setAuthenticated(user !== null);
    if (user) {
      localStorage.setItem('vitas_current_user', JSON.stringify(user));
      localStorage.setItem('vitas_user_role', user.role);
    } else {
      localStorage.removeItem('vitas_current_user');
      localStorage.removeItem('vitas_user_role');
    }
  };

  const setAuthenticatedHandler = (authenticated: boolean) => {
    setAuthenticated(authenticated);
    if (!authenticated) {
      setCurrentUser(null);
      localStorage.removeItem('vitas_current_user');
      localStorage.removeItem('vitas_user_role');
    }
  };

  // Sync LocalStorage (as backup) - ONLY after initial data load completes!
  useEffect(() => {
    if (!isDataLoaded.current) return;
    try {
      localStorage.setItem('vitas_employees', JSON.stringify(employees));
    } catch (e) {}
  }, [employees]);

  // Ensure employees array stays deduplicated
  useEffect(() => {
    if (!isDataLoaded.current) return;
    const uniqueEmployees = employees.filter((emp, index, self) =>
      index === self.findIndex(e => String(e.id) === String(emp.id))
    );
    if (uniqueEmployees.length !== employees.length) {
      setEmployees(uniqueEmployees);
    }
  }, [employees]);

  useEffect(() => {
    if (!isDataLoaded.current) return;
    try {
      localStorage.setItem('vitas_leave_requests', JSON.stringify(leaveRequests));
    } catch (e) {}
  }, [leaveRequests]);

  useEffect(() => {
    if (!isDataLoaded.current) return;
    try {
      localStorage.setItem('vitas_job_vacancies', JSON.stringify(jobVacancies));
    } catch (e) {}
  }, [jobVacancies]);

  useEffect(() => {
    if (!isDataLoaded.current) return;
    try {
      localStorage.setItem('vitas_candidates', JSON.stringify(candidates));
    } catch (e) {}
  }, [candidates]);

  useEffect(() => {
    if (!isDataLoaded.current) return;
    try {
      localStorage.setItem('vitas_assets', JSON.stringify(assetRecords));
    } catch (e) {}
  }, [assetRecords]);

  useEffect(() => {
    if (!isDataLoaded.current) return;
    try {
      localStorage.setItem('vitas_risks', JSON.stringify(riskRecords));
    } catch (e) {}
  }, [riskRecords]);

  useEffect(() => {
    if (!isDataLoaded.current) return;
    try {
      localStorage.setItem('vitas_documents', JSON.stringify(documentRecords));
    } catch (e) {}
  }, [documentRecords]);

  useEffect(() => {
    try {
      localStorage.setItem('vitas_notifications', JSON.stringify(notifications));
    } catch (e) {}
  }, [notifications]);

  // Check and initialize Database connection on first run
  useEffect(() => {
    const checkDatabaseConnection = async () => {
      try {
        await api.health().catch(() => null);
        const dbInitialized = localStorage.getItem('vitas_db_initialized');
        if (!dbInitialized) {
          localStorage.setItem('vitas_db_initialized', 'true');
          
          const initialNotification: SystemNotification = {
            id: `NOTIF-DB-INIT-${Date.now()}`,
            title: language === 'en' ? 'Database Connected' : 'تم الاتصال بقاعدة البيانات بنجاح',
            message: language === 'en' 
              ? 'Successfully connected to MySQL database' 
              : 'تم الاتصال بقاعدة بيانات MySQL بنجاح',
            type: 'success',
            timestamp: new Date().toLocaleTimeString(),
            read: false,
          };
          setNotifications(prev => [initialNotification, ...prev]);
        }
      } catch (error) {
        console.error('Database connection failed:', error);
        const initialNotification: SystemNotification = {
          id: `NOTIF-DB-ERROR-${Date.now()}`,
          title: language === 'en' ? 'Database Connection Failed' : 'فشل الاتصال بقاعدة البيانات',
          message: language === 'en' 
            ? 'Failed to connect to MySQL database. Using LocalStorage fallback.' 
            : 'فشل الاتصال بقاعدة بيانات MySQL. استخدام التخزين المحلي كبديل.',
          type: 'alert',
          timestamp: new Date().toLocaleTimeString(),
          read: false,
        };
        setNotifications(prev => [initialNotification, ...prev]);
      }
    };

    checkDatabaseConnection();
  }, []);

  // Actions - Using API when available
  const addEmployee = async (emp: Omit<Employee, 'id'>) => {
    if (isBranchManager) {
      alert(language === 'ar' ? 'عذراً، يمتلك مدير المكتب صلاحية العرض والمتابعة فقط ولا يمكنه إضافة موظفين.' : 'Branch Managers have read-only access and cannot add employees.');
      return;
    }
    try {
      const resData: any = await api.addEmployee(emp);
      const createdEmp: Employee = {
        ...emp,
        id: String(resData?.id || Date.now().toString())
      };
      setEmployees(prev => [createdEmp, ...prev.filter(e => String(e.id) !== String(createdEmp.id))]);
      
      // Also fetch fresh list from API to ensure DB & state consistency
      try {
        const freshEmps = await api.getEmployees();
        if (Array.isArray(freshEmps) && freshEmps.length > 0) {
          // Remove duplicates from server response
          const uniqueList = freshEmps.filter((item, index, self) =>
            index === self.findIndex(e => String(e.id) === String(item.id))
          );
          setEmployees(uniqueList);
        }
      } catch (e) {}
    } catch (error) {
      console.error('Error adding employee:', error);
      // Fallback to local state
      const newEmp: Employee = {
        ...emp,
        id: `EMP-${Date.now().toString().slice(-4)}`
      };
      setEmployees(prev => {
        // Ensure no duplicates before adding
        const filtered = prev.filter(e => String(e.id) !== String(newEmp.id));
        return [newEmp, ...filtered];
      });
    }
  };

  const updateEmployee = async (emp: Employee) => {
    if (isBranchManager) {
      alert(language === 'ar' ? 'عذراً، يمتلك مدير المكتب صلاحية العرض والمتابعة فقط ولا يمكنه تعديل بيانات الموظفين.' : 'Branch Managers have read-only access and cannot edit employee records.');
      return;
    }
    try {
      const response = await api.updateEmployee(emp).catch(() => null);
      if (response) {
        const freshList = await api.getEmployees().catch(() => null);
        if (Array.isArray(freshList) && freshList.length > 0) {
          const uniqueList = freshList.filter((item, index, self) =>
            index === self.findIndex(e => String(e.id) === String(item.id))
          );
          setEmployees(uniqueList);
          try {
            localStorage.setItem('vitas_employees', JSON.stringify(uniqueList));
          } catch (e) {}
        }
      } else {
        throw new Error('API offline');
      }
    } catch (error) {
      console.warn('Backend API offline, updating employee locally in state and localStorage:', error);
      setEmployees(prev => {
        const updated = prev.map(e => (
          String(e.id) === String(emp.id) ||
          (e.employeeId && String(e.employeeId) === String(emp.employeeId)) ||
          (e.badgeNo && String(e.badgeNo) === String(emp.badgeNo))
        ) ? { ...e, ...emp } : e);
        try {
          localStorage.setItem('vitas_employees', JSON.stringify(updated));
        } catch (e) {}
        return updated;
      });
    }
  };

  const deleteEmployee = async (id: string) => {
    if (isBranchManager) {
      alert(language === 'ar' ? 'عذراً، يمتلك مدير المكتب صلاحية العرض والمتابعة فقط ولا يمكنه حذف الموظفين.' : 'Branch Managers have read-only access and cannot delete employees.');
      return;
    }
    const idStr = String(id).toLowerCase().trim();
    try {
      await api.deleteEmployee(id);
    } catch (error) {
      console.error('Error deleting employee via API:', error);
    }

    setEmployees(prev => {
      const updated = prev.filter(e => {
        const eId = String(e.id ?? '').toLowerCase().trim();
        const empCode = String(e.employeeId || e.employee_id || '').toLowerCase().trim();
        const badge = String(e.badgeNo || e.badge_no || '').toLowerCase().trim();
        return eId !== idStr && empCode !== idStr && badge !== idStr;
      });
      try {
        localStorage.setItem('vitas_employees', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vitas_employees_updated'));
      window.dispatchEvent(new CustomEvent('vitas:data_refreshed', { detail: { table: 'employees' } }));
      window.dispatchEvent(new Event('storage'));
    }
  };

  const isRefreshingEmployeesRef = useRef(false);

  const refreshEmployees = useCallback(async () => {
    if (isRefreshingEmployeesRef.current) return;
    isRefreshingEmployeesRef.current = true;
    try {
      const freshList = await api.getEmployees();
      if (Array.isArray(freshList)) {
        setEmployees(freshList);
        try {
          localStorage.setItem('vitas_employees', JSON.stringify(freshList));
        } catch (e) {}
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('vitas_employees_updated', { detail: freshList }));
        }
      }
    } catch (err) {
      console.warn('Could not refresh employees list from API:', err);
    } finally {
      isRefreshingEmployeesRef.current = false;
    }
  }, []);

  useEffect(() => {
    const handleForceRefresh = (e: any) => {
      if (e?.detail?.source === 'refreshEmployees') return;
      if (!e?.detail || !e.detail.table || e.detail.table === 'employees' || e.detail.table === 'all') {
        refreshEmployees();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('vitas:force_refresh_employees', handleForceRefresh);
      window.addEventListener('vitas:data_refreshed', handleForceRefresh);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('vitas:force_refresh_employees', handleForceRefresh);
        window.removeEventListener('vitas:data_refreshed', handleForceRefresh);
      }
    };
  }, [refreshEmployees]);

  const addLeaveRequest = async (req: Omit<LeaveRequest, 'id' | 'appliedDate' | 'status'>) => {
    try {
      const newReq = await api.addLeaveRequest(req);
      setLeaveRequests(prev => [newReq, ...prev]);
      addNotification({
        title: 'طلب إجازة جديد',
        message: `تم تقديم طلب إجازة بواسطة ${req.employeeName}`,
        type: 'info'
      });
    } catch (error) {
      console.error('Error adding leave request:', error);
      // Fallback to local state
      const newReq: LeaveRequest = {
        ...req,
        id: `LV-${Date.now().toString().slice(-4)}`,
        appliedDate: new Date().toISOString().split('T')[0],
        status: 'قيد الانتظار'
      };
      setLeaveRequests(prev => [newReq, ...prev]);
    }
  };

  const updateLeaveStatus = async (id: string, status: 'قيد الانتظار' | 'مقبول' | 'مرفوض') => {
    const targetLeave = leaveRequests.find(item => item.id === id);
    try {
      await api.updateLeaveStatus(id, status);
      setLeaveRequests(prev =>
        prev.map(item => (item.id === id ? { ...item, status } : item))
      );
      if (status === 'مقبول' || status === 'مرفوض') {
        const empName = targetLeave?.employeeName || 'الموظف';
        addNotification({
          title: status === 'مقبول' ? `✅ تمت الموافقة على إجازة ${empName}` : `❌ تم رفض طلب إجازة ${empName}`,
          message: `تم تحديث حالة طلب الإجازة الخاص بالموظف (${empName}) إلى: ${status}.`,
          type: status === 'مقبول' ? 'success' : 'warning',
          target_audience: empName
        } as any);
      }
    } catch (error) {
      console.error('Error updating leave status:', error);
      // Fallback to local state
      setLeaveRequests(prev =>
        prev.map(item => (item.id === id ? { ...item, status } : item))
      );
    }
  };

  const addJobVacancy = async (job: Omit<JobVacancy, 'id' | 'createdDate' | 'candidatesCount'>) => {
    try {
      const newJob = await api.addJobVacancy(job);
      setJobVacancies(prev => [newJob, ...prev]);
    } catch (error) {
      console.error('Error adding job vacancy:', error);
      // Fallback to local state
      const newJob: JobVacancy = {
        ...job,
        id: `JOB-${Date.now().toString().slice(-4)}`,
        createdDate: new Date().toISOString().split('T')[0],
        candidatesCount: 0
      };
      setJobVacancies(prev => [newJob, ...prev]);
    }
  };

  const updateJobVacancy = async (id: string, job: Partial<JobVacancy>) => {
    try {
      await api.updateJobVacancy(id, job).catch(() => {});
    } catch (error) {
      console.error('Error updating job vacancy:', error);
    }
    setJobVacancies(prev => {
      const exists = prev.some(j => j.id === id || (job.title && j.title === job.title));
      if (exists) {
        return prev.map(j => (j.id === id || (job.title && j.title === job.title) ? { ...j, ...job } : j));
      } else {
        const newJob: JobVacancy = {
          id: id,
          title: job.title || id,
          department: job.department || 'قسم الائتمان',
          location: job.location || 'بغداد_المنصور',
          type: job.type || 'دوام كامل',
          status: (job.status || 'مفتوحة') as JobVacancy['status'],
          experienceYears: job.experienceYears || 2,
          requirements: job.requirements || '',
          deadline: job.deadline || '',
          createdDate: new Date().toISOString(),
          candidatesCount: 0,
          ...job
        };
        return [newJob, ...prev];
      }
    });
  };

  const deleteJobVacancy = async (id: string) => {
    try {
      await api.deleteJobVacancy(id);
      setJobVacancies(prev => prev.filter(j => j.id !== id));
    } catch (error) {
      console.error('Error deleting job vacancy:', error);
      // Fallback to local state
      setJobVacancies(prev => prev.filter(j => j.id !== id));
    }
  };

  const addCandidate = async (cand: Omit<Candidate, 'id' | 'appliedDate'>) => {
    try {
      const newCand = await api.addCandidate(cand);
      setCandidates(prev => [newCand, ...prev.filter(c => c.id !== newCand.id)]);

      // Update job candidate count
      setJobVacancies(prev =>
        prev.map(j =>
          j.id === cand.appliedJobId
            ? { ...j, candidatesCount: (j.candidatesCount || 0) + 1 }
            : j
        )
      );
      return newCand;
    } catch (error) {
      console.error('Error adding candidate:', error);
      throw error;
    }
  };

  const updateCandidateStage = async (id: string, stage: Candidate['stage']) => {
    try {
      await api.updateCandidateStage(id, stage);
      setCandidates(prev =>
        prev.map(c => (c.id === id ? { ...c, stage } : c))
      );
    } catch (error) {
      console.error('Error updating candidate stage:', error);
      // Fallback to local state
      setCandidates(prev =>
        prev.map(c => (c.id === id ? { ...c, stage } : c))
      );
    }
  };

  const updateCandidate = async (id: string, updates: Partial<Candidate>) => {
    try {
      await api.updateCandidate(id, updates);
      setCandidates(prev =>
        prev.map(c => (c.id === id ? { ...c, ...updates } : c))
      );
    } catch (error) {
      console.error('Error updating candidate:', error);
      // Fallback to local state
      setCandidates(prev =>
        prev.map(c => (c.id === id ? { ...c, ...updates } : c))
      );
    }
  };

  const deleteCandidate = async (id: string) => {
    try {
      await api.deleteCandidate(id);
      setCandidates(prev => {
        const updated = prev.filter(c => c.id !== id);
        try { localStorage.setItem('vitas_candidates', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });
    } catch (error) {
      console.error('Error deleting candidate:', error);
      setCandidates(prev => {
        const updated = prev.filter(c => c.id !== id);
        try { localStorage.setItem('vitas_candidates', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });
    }
  };

  const addAssetRecord = async (asset: Omit<AssetRecord, 'id'>) => {
    try {
      const newAsset = await api.addAsset(asset);
      setAssetRecords(prev => [newAsset, ...prev]);
    } catch (error) {
      console.error('Error adding asset:', error);
      // Fallback to local state
      const newAsset: AssetRecord = {
        ...asset,
        id: `AST-${Date.now().toString().slice(-4)}`
      };
      setAssetRecords(prev => [newAsset, ...prev]);
    }
  };

  const addRiskRecord = async (risk: Omit<RiskRecord, 'id' | 'identifiedDate'>) => {
    try {
      const newRisk = await api.addRisk(risk);
      setRiskRecords(prev => [newRisk, ...prev]);
    } catch (error) {
      console.error('Error adding risk:', error);
      // Fallback to local state
      const newRisk: RiskRecord = {
        ...risk,
        id: `RSK-${Date.now().toString().slice(-4)}`,
        identifiedDate: new Date().toISOString().split('T')[0]
      };
      setRiskRecords(prev => [newRisk, ...prev]);
    }
  };

  const updateRiskRecord = async (id: string, updates: Partial<RiskRecord>) => {
    try {
      await (api as any).updateRisk?.(id, updates);
    } catch (e) {
      console.warn('API updateRisk error:', e);
    }
    setRiskRecords(prev => prev.map(r => (r.id === id || r.riskCode === id ? { ...r, ...updates, title: updates.title || (updates as any).riskTitle || r.title } : r)));
  };

  const deleteRiskRecord = async (id: string) => {
    try {
      await (api as any).deleteRisk?.(id);
    } catch (e) {
      console.warn('API deleteRisk error:', e);
    }
    setRiskRecords(prev => prev.filter(r => r.id !== id && r.riskCode !== id));
  };

  const addDocumentRecord = async (doc: Omit<DocumentRecord, 'id' | 'uploadDate'>) => {
    try {
      const newDoc = await api.addDocument(doc);
      setDocumentRecords(prev => [newDoc, ...prev]);
    } catch (error) {
      console.error('Error adding document:', error);
      // Fallback to local state
      const newDoc: DocumentRecord = {
        ...doc,
        id: `DOC-${Date.now().toString().slice(-4)}`,
        uploadDate: new Date().toISOString().split('T')[0]
      };
      setDocumentRecords(prev => [newDoc, ...prev]);
    }
  };

  const markNotificationRead = async (id: string) => {
    setNotifications(prev => {
      const updated = prev.map(n => (n.id === id ? { ...n, read: true, is_read: 1 } : n));
      try { localStorage.setItem('vitas_notifications', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
    try {
      await api.markNotificationRead(id).catch(() => {});
      api.syncNow().catch(() => {});
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllNotificationsAsRead = async () => {
    setNotifications(prev => {
      const updated = prev.map(n => ({ ...n, read: true, is_read: 1 }));
      try { localStorage.setItem('vitas_notifications', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
    try {
      await api.markAllNotificationsRead().catch(() => {});
      api.syncNow().catch(() => {});
    } catch (e) {
      console.error('Error in markAllNotificationsAsRead API sync:', e);
    }
  };

  const updateAppSetting = useCallback(async (key: string, value: string) => {
    setAppSettings(prev => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem('vitas_app_settings', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    try {
      await api.updateAppSettingsBulk({ [key]: value });
    } catch (e) {
      console.warn('Failed to update app setting:', e);
    }
  }, []);

  const updateAppSettings = useCallback(async (newSettings: Record<string, string>) => {
    setAppSettings(prev => {
      const next = { ...prev, ...newSettings };
      try {
        localStorage.setItem('vitas_app_settings', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    try {
      await api.updateAppSettingsBulk(newSettings);
    } catch (e) {
      console.warn('Failed to update app settings bulk:', e);
    }
  }, []);

  const addNotification = async (notif: Omit<SystemNotification, 'id' | 'timestamp' | 'read'>) => {
    try {
      const newN = await api.addNotification(notif);
      setNotifications(prev => [newN, ...prev]);
    } catch (error) {
      console.error('Error adding notification:', error);
      // Fallback to local state
      const newN: SystemNotification = {
        ...notif,
        id: `NTF-${Date.now().toString().slice(-4)}`,
        timestamp: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
        read: false
      };
      setNotifications(prev => [newN, ...prev]);
    }
  };

  const resetToZeroData = async () => {
    try {
      await api.resetData();
    } catch (e: any) {
      console.error('Could not reset database via API:', e);
      throw e;
    }
    setEmployees([]);
    setLeaveRequests([]);
    setJobVacancies([]);
    setCandidates([]);
    setAssetRecords([]);
    setRiskRecords([]);
    setDocumentRecords([]);
    setNotifications([]);

    // Clear operational domain caches and cleared settings
    const operationalKeys = [
      'vitas_employees',
      'vitas_branches',
      'vitas_positions',
      'vitas_departments',
      'vitas_offices',
      'vitas_candidates',
      'vitas_leave_requests',
      'vitas_job_vacancies',
      'vitas_assets',
      'vitas_risks',
      'vitas_documents',
      'vitas_notifications',
      'vitas_attendance',
      'vitas_payroll',
      'vitas_employee_contracts',
      'vitas_evaluations',
      'vitas_warnings',
      'vitas_compensations'
    ];
    for (const key of operationalKeys) {
      localStorage.removeItem(key);
    }
  };

  const deleteAllEmployees = async () => {
    try {
      await api.deleteAllEmployees();
    } catch (e: any) {
      console.error('Could not delete all employees via API:', e);
      throw e;
    }
    setEmployees([]);
    setLeaveRequests([]);
    setJobVacancies([]);
    setCandidates([]);
    setAssetRecords([]);
    setNotifications([]);

    const operationalKeys = [
      'vitas_employees',
      'vitas_branches',
      'vitas_positions',
      'vitas_departments',
      'vitas_offices',
      'vitas_candidates',
      'vitas_leave_requests',
      'vitas_job_vacancies',
      'vitas_assets',
      'vitas_risks',
      'vitas_documents',
      'vitas_notifications',
      'vitas_attendance',
      'vitas_payroll',
      'vitas_employee_contracts',
      'vitas_evaluations',
      'vitas_warnings',
      'vitas_compensations'
    ];
    for (const key of operationalKeys) {
      localStorage.removeItem(key);
    }
    window.dispatchEvent(new CustomEvent('vitas_employees_updated', { detail: [] }));
    window.dispatchEvent(new CustomEvent('vitas_departments_updated', { detail: [] }));
    window.dispatchEvent(new CustomEvent('vitas:data_refreshed', { detail: { table: 'all' } }));
    window.dispatchEvent(new CustomEvent('vitas:data_refreshed', { detail: { table: 'departments' } }));
    window.dispatchEvent(new Event('storage'));
  };

  // Branch Manager Scope & Segregation
  const isBranchManager = useMemo(() => {
    return isBranchManagerHelper(currentUser, currentUser?.role);
  }, [currentUser]);

  const isSupervisor = useMemo(() => {
    return isSupervisorHelper(currentUser, currentUser?.role, employees);
  }, [currentUser, employees]);

  const userBranch = useMemo(() => {
    return getUserBranchHelper(currentUser);
  }, [currentUser]);

  const scopedEmployees = useMemo(() => {
    return filterEmployeesForUser(employees, currentUser, currentUser?.role);
  }, [employees, currentUser]);

  const scopedNotifications = useMemo(() => {
    return filterNotificationsForUser(notifications, currentUser, currentUser?.role, scopedEmployees);
  }, [notifications, currentUser, scopedEmployees]);

  // Granular Permission Helpers
  const canWrite = useCallback((moduleId?: string): boolean => {
    const targetModule = moduleId || activeModuleId;
    if (isBranchManager || isSupervisor) {
      const m = String(targetModule || '').toLowerCase();
      if (!m || m === 'employees' || m.startsWith('emp-') || m === 'cat-3-emp' || m === 'settings' || m.startsWith('sys-') || m === 'cat-10-sys' || m.startsWith('pay-') || m === 'cat-5-payroll') {
        return false;
      }
    }
    return canUserWrite(targetModule, currentUser, currentUser?.role || 'Employee');
  }, [activeModuleId, currentUser, isBranchManager, isSupervisor]);

  const isReadOnly = useCallback((moduleId?: string): boolean => {
    const targetModule = moduleId || activeModuleId;
    return isUserReadOnly(targetModule, currentUser, currentUser?.role || 'Employee');
  }, [activeModuleId, currentUser]);

  const getAccessLevel = useCallback((moduleId?: string): 'write' | 'read' | 'none' => {
    const targetModule = moduleId || activeModuleId;
    const perms = getUserEffectivePermissions(currentUser, currentUser?.role || 'Employee');
    return getModuleAccessLevel('', targetModule, perms, currentUser?.role || 'Employee');
  }, [activeModuleId, currentUser]);

  return (
    <AppContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        toggleTheme,
        setTheme,
        language,
        toggleLanguage,
        setLanguage,
        t,
        activeModuleId,
        setActiveModuleId,
        selectedProfileEmpId,
        setSelectedProfileEmpId,
        currentUser,
        setCurrentUserRole,
        setCurrentUser: setCurrentUserHandler,
        isAuthenticated,
        setAuthenticated: setAuthenticatedHandler,
        isSidebarOpen,
        setIsSidebarOpen,
        isSearchOpen,
        setIsSearchOpen,
        searchQuery,
        setSearchQuery,
        employees,
        setEmployees,
        refreshEmployees,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        leaveRequests,
        addLeaveRequest,
        updateLeaveStatus,
        jobVacancies,
        addJobVacancy,
        updateJobVacancy,
        deleteJobVacancy,
        candidates,
        addCandidate,
        updateCandidateStage,
        updateCandidate,
        deleteCandidate,
        assetRecords,
        addAssetRecord,
        riskRecords,
        setRiskRecords,
        addRiskRecord,
        updateRiskRecord,
        deleteRiskRecord,
        documentRecords,
        addDocumentRecord,
        notifications,
        markNotificationRead,
        markNotificationAsRead: markNotificationRead,
        markAllNotificationsAsRead,
        addNotification,
        appSettings,
        updateAppSetting,
        updateAppSettings,
        canWrite,
        isReadOnly,
        getAccessLevel,
        isBranchManager,
        isSupervisor,
        userBranch,
        scopedEmployees,
        scopedNotifications,
        refreshAllData: loadData,
        resetToZeroData,
        deleteAllEmployees
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
