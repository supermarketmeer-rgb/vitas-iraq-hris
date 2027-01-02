import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { formatDistrictName } from '../../data/iraqLocations';
import { playNotificationChime } from '../../utils/webPushClient';

export interface ExecutiveDecision {
  id: string;
  source?: 'leave' | 'ticket';
  sourceId?: string;
  type: 'leave' | 'complaint' | 'suggestion' | 'hire' | 'bonus' | 'contract' | 'overtime' | 'termination' | 'budget';
  titleAr: string;
  titleEn: string;
  requesterName: string;
  requesterRole: string;
  requesterPhoto?: string;
  department: string;
  branch: string;
  date: string;
  priority: 'urgent' | 'high' | 'normal';
  detailsAr: string;
  detailsEn: string;
  amountOrDuration?: string;
  status: 'pending' | 'approved' | 'rejected' | 'revision';
  decisionNote?: string;
  decisionDate?: string;
  policyCompliance: 'compliant' | 'exception_required' | 'requires_audit';
  impactSummaryAr: string;
  impactSummaryEn: string;
}

export interface BranchPerformance {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  governorate: string;
  managerName: string;
  managerPhone: string;
  managerNationality?: string;
  headcount: number;
  activeToday: number;
  attendanceRate: number;
  monthlyPayrollIqd: number;
  budgetUtilizationPct: number;
  performanceScore: number;
  operationalStatus: 'optimal' | 'warning' | 'audit_pending';
  activeAlert?: string;
}

export interface ExecutiveDecree {
  id: string;
  number: string;
  year: number;
  titleAr: string;
  titleEn: string;
  category: 'organizational' | 'financial' | 'security' | 'promotions' | 'circular';
  priority: 'urgent' | 'normal' | 'confidential';
  date: string;
  issuedBy: string;
  targetAudienceAr: string;
  targetAudienceEn: string;
  contentAr: string;
  contentEn: string;
  acknowledgmentRate: number;
  status: 'active' | 'archived';
}

export interface StrategicKPIs {
  totalStaff: number;
  activeBranches: number;
  monthlyPayrollTotalIqd: number;
  pendingDecisionsCount: number;
  todayAttendancePct: number;
  turnoverRatePct: number;
  criticalVacancies: number;
  budgetAdherencePct: number;
  socialSecurityCompliancePct: number;
}

export interface DepartmentSummary {
  nameAr: string;
  nameEn: string;
  count: number;
  pct: number;
  color: string;
}

export interface LeadershipMember {
  id: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  phone: string;
  nationality?: string;
  email: string;
  status: string;
}

export interface WorkforceStats {
  nationalizationPct: number;
  femalePct: number;
  femaleCount: number;
  permanentPct: number;
}

interface ExecutiveContextType {
  executiveUser: any;
  setExecutiveUser: (user: any) => void;
  generalManagers: any[];
  isAuthenticated: boolean;
  loginAsGeneralManager: (user?: any) => void;
  logout: () => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  language: 'ar' | 'en';
  toggleLanguage: () => void;
  t: (ar: string, en: string) => string;

  // Live Data
  isLoading: boolean;
  refreshData: () => Promise<void>;
  kpis: StrategicKPIs;
  decisions: ExecutiveDecision[];
  branches: BranchPerformance[];
  decrees: ExecutiveDecree[];
  departments: DepartmentSummary[];
  executiveTeam: LeadershipMember[];
  workforceStats: WorkforceStats;

  // Decision Actions
  approveDecision: (id: string, note?: string) => void;
  rejectDecision: (id: string, reason: string) => void;
  requestRevision: (id: string, comment: string) => void;

  // Decree Actions
  issueDecree: (decree: Omit<ExecutiveDecree, 'id' | 'acknowledgmentRate' | 'status'>) => void;

  // Emergency Actions
  triggerEmergencyAlert: (title: string, message: string) => void;
  emergencyAlert: { active: boolean; title: string; message: string; timestamp?: string } | null;
  clearEmergencyAlert: () => void;
}

const EMPTY_KPIS: StrategicKPIs = {
  totalStaff: 0,
  activeBranches: 0,
  monthlyPayrollTotalIqd: 0,
  pendingDecisionsCount: 0,
  todayAttendancePct: 0,
  turnoverRatePct: 0,
  criticalVacancies: 0,
  budgetAdherencePct: 100,
  socialSecurityCompliancePct: 100
};

const DEPT_COLORS = [
  'bg-teal-500',
  'bg-amber-500',
  'bg-sky-500',
  'bg-purple-500',
  'bg-emerald-500',
  'bg-rose-500',
  'bg-indigo-500',
  'bg-cyan-500'
];

const ExecutiveContext = createContext<ExecutiveContextType | undefined>(undefined);

const normalizeLeaveStatus = (raw: string): ExecutiveDecision['status'] => {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'approved' || s.includes('موافق') || s.includes('مقبول') || s.includes('معتمد')) return 'approved';
  if (s === 'rejected' || s.includes('مرفوض')) return 'rejected';
  if (s === 'revision' || s.includes('مراجعة') || s.includes('استيفاء')) return 'revision';
  return 'pending';
};

const normalizeTicketStatus = (raw: string): ExecutiveDecision['status'] => {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'resolved' || s === 'closed' || s.includes('مغلق') || s.includes('تم الحل') || s.includes('مكتمل')) return 'approved';
  if (s === 'rejected' || s.includes('مرفوض')) return 'rejected';
  if (s === 'in progress' || s.includes('قيد المراجعة') || s.includes('قيد المعالجة')) return 'revision';
  return 'pending';
};

const isDirectReportOfExecutive = (emp: any, execUser: any): boolean => {
  if (!emp || !execUser) return false;
  // HR Manager (Lebanon Branch) directly oversees the HR department staff
  const isHrMgr = Boolean(execUser.isHrManager || String(execUser.role || '').toLowerCase().includes('hr manager'));
  if (isHrMgr) {
    const dept = `${emp.department || ''} ${emp.position || ''}`.toLowerCase();
    return dept.includes('موارد بشرية') || dept.includes('الموارد البشرية') || dept.includes('human resource') || /\bhr\b/.test(dept);
  }
  const sup1 = String(emp.supervisor_name || emp.supervisorName || '').trim().toLowerCase();
  const sup2 = String(emp.admin_supervisor_name || emp.adminSupervisorName || '').trim().toLowerCase();
  const gmEn = String(execUser.fullNameEn || execUser.full_name_en || '').trim().toLowerCase();
  const gmAr = String(execUser.fullNameAr || execUser.full_name_ar || '').trim().toLowerCase();
  const gmBadge = String(execUser.badgeNo || execUser.badge_no || '').trim().toLowerCase();
  const matches = (s: string) =>
    !!s && (
      (gmEn && (s === gmEn || s.includes(gmEn) || gmEn.includes(s))) ||
      (gmAr && (s === gmAr || s.includes(gmAr) || gmAr.includes(s))) ||
      (gmBadge && s === gmBadge)
    );
  return matches(sup1) || matches(sup2);
};

const isActiveEmployee = (emp: any): boolean => {
  const st = String(emp?.status || 'active').trim().toLowerCase();
  return !st.includes('terminat') && !st.includes('resign') && !st.includes('inactive') && !st.includes('مستقيل') && !st.includes('مفصول') && !st.includes('منتهي');
};

const mapEmployeeToExecUser = (emp: any) => ({
  id: emp.id || emp.employee_id || 'exec-gm',
  employeeId: emp.employee_id || emp.employeeId || emp.id || '',
  badgeNo: emp.badge_no || emp.badgeNo || emp.employee_id || 'GM',
  fullNameAr: emp.full_name_ar || emp.fullNameAr || emp.full_name_en || emp.fullName || 'المدير العام',
  fullNameEn: emp.full_name_en || emp.fullNameEn || emp.full_name_ar || emp.fullName || 'General Manager',
  role: emp.position || emp.job_title || 'General Manager',
  titleAr: emp.position_ar || emp.position || emp.job_title || 'المدير العام',
  titleEn: emp.position || emp.job_title_en || emp.job_title || 'General Manager',
  organizationAr: 'شركة فيتاس العراق للتمويل الأصغر',
  organizationEn: 'VITAS Iraq Microfinance',
  avatar: emp.photoUrl || emp.photo_url || emp.avatar || emp.photo || '',
  photoUrl: emp.photoUrl || emp.photo_url || emp.avatar || emp.photo || '',
  email: emp.email || emp.work_email || '',
  phone: emp.phone || emp.mobile || ''
});

export const ExecutiveContextProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return (localStorage.getItem('vitas_theme') as 'dark' | 'light') || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [language, setLanguage] = useState<'ar' | 'en'>(() => {
    try {
      return (localStorage.getItem('vitas_language') as 'ar' | 'en') || 'ar';
    } catch {
      return 'ar';
    }
  });

  const applyThemeToDOM = (nextTheme: 'dark' | 'light') => {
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
    } catch {}

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('disable-transitions');
      });
    });
  };

  const applyLanguageToDOM = (nextLang: 'ar' | 'en') => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.add('disable-transitions');
    root.dir = nextLang === 'ar' ? 'rtl' : 'ltr';
    root.lang = nextLang;
    try {
      localStorage.setItem('vitas_language', nextLang);
    } catch {}

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('disable-transitions');
      });
    });
  };

  React.useLayoutEffect(() => {
    applyThemeToDOM(theme);
  }, [theme]);

  React.useLayoutEffect(() => {
    applyLanguageToDOM(language);
  }, [language]);

  const [executiveUser, setExecutiveUser] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('vitas_exec_user');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      id: 'exec-gm',
      badgeNo: 'GM',
      fullNameAr: 'المدير العام',
      fullNameEn: 'General Manager',
      role: 'General Manager',
      titleAr: 'المدير العام',
      titleEn: 'General Manager',
      organizationAr: 'شركة فيتاس العراق للتمويل الأصغر',
      organizationEn: 'VITAS Iraq Microfinance',
      avatar: '',
      email: '',
      phone: ''
    };
  });

  const [generalManagers, setGeneralManagers] = useState<any[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vitas_exec_auth') === 'true';
    } catch {
      return false;
    }
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [kpis, setKpis] = useState<StrategicKPIs>(EMPTY_KPIS);
  const [decisions, setDecisions] = useState<ExecutiveDecision[]>([]);
  const prevPendingCountRef = React.useRef<number | null>(null);
  const [branches, setBranches] = useState<BranchPerformance[]>([]);
  const [decrees, setDecrees] = useState<ExecutiveDecree[]>([]);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [executiveTeam, setExecutiveTeam] = useState<LeadershipMember[]>([]);
  const [workforceStats, setWorkforceStats] = useState<WorkforceStats>({
    nationalizationPct: 0,
    femalePct: 0,
    femaleCount: 0,
    permanentPct: 0
  });
  const [emergencyAlert, setEmergencyAlert] = useState<{ active: boolean; title: string; message: string; timestamp?: string } | null>(null);

  const refreshData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];

      const [empRes, settingsRes, leavesRes, attRes, newsRes, ticketsRes, hodRes] = await Promise.all([
        fetch('/api/employees').catch(() => null),
        fetch('/api/settings/app').catch(() => null),
        fetch('/api/leave-requests').catch(() => null),
        fetch(`/api/attendance?start_date=${today}&end_date=${today}`).catch(() => null),
        fetch('/api/news').catch(() => null),
        fetch('/api/support-tickets').catch(() => null),
        fetch('/api/department-heads').catch(() => null)
      ]);

      const rawEmployees: any[] = empRes && empRes.ok ? await empRes.json() : [];
      const settings: Record<string, any> = settingsRes && settingsRes.ok ? await settingsRes.json() : {};
      const rawLeaves: any[] = leavesRes && leavesRes.ok ? await leavesRes.json() : [];
      const rawAttendance: any[] = attRes && attRes.ok ? await attRes.json() : [];
      const rawNews: any[] = newsRes && newsRes.ok ? await newsRes.json() : [];
      const rawTickets: any[] = ticketsRes && ticketsRes.ok ? await ticketsRes.json() : [];
      const rawHods: any[] = hodRes && hodRes.ok ? await hodRes.json() : [];

      const hodBadgeSet = new Set<string>();
      (Array.isArray(rawHods) ? rawHods : []).forEach((h: any) => {
        const b = String(h?.badge_no || h?.badgeNo || h?.employee_id || '').trim().toUpperCase();
        if (b) hodBadgeSet.add(b);
      });

      const usdToIqd = Number(settings.usd_to_iqd_rate || 1310);

      const allEmps = Array.isArray(rawEmployees) ? rawEmployees : [];
      const activeEmps = allEmps.filter(isActiveEmployee);
      const inactiveCount = Math.max(0, allEmps.length - activeEmps.length);
      const totalStaff = activeEmps.length;

      // Detect real General Managers from DB
      const gms = activeEmps.filter((e: any) => {
        const pos = `${e.position || ''} ${e.job_title || ''} ${e.position_ar || ''}`.toLowerCase();
        return (
          pos.includes('general manager') ||
          pos.includes('co-general manager') ||
          pos.includes('ceo') ||
          pos.includes('managing director') ||
          pos.includes('المدير العام') ||
          pos.includes('مدير عام')
        );
      });
      setGeneralManagers(gms.map(mapEmployeeToExecUser));

      // Populate/refresh executiveUser with real GM record from DB (preserve HR Manager account!)
      let activeGmUser = executiveUser;
      const isLoggedInHrMgr = Boolean(executiveUser?.isHrManager || String(executiveUser?.role || '').toLowerCase().includes('hr manager'));
      if (!isLoggedInHrMgr && gms.length > 0) {
        const currentBadge = String(executiveUser?.badgeNo || '').toUpperCase();
        const matched = gms.find((g: any) => String(g.badge_no || g.badgeNo || '').toUpperCase() === currentBadge) || gms[0];
        const freshGm = mapEmployeeToExecUser(matched);
        activeGmUser = freshGm;
        setExecutiveUser(freshGm);
        try { localStorage.setItem('vitas_exec_user', JSON.stringify(freshGm)); } catch {}
      }

      // Attendance lookup for today
      const presentIds = new Set<string>();
      (Array.isArray(rawAttendance) ? rawAttendance : []).forEach((a: any) => {
        const st = String(a.status || '').toLowerCase();
        if (a.check_in || a.checkIn || st.includes('present') || st.includes('حاضر') || st.includes('late') || st.includes('متأخر')) {
          if (a.employee_id) presentIds.add(String(a.employee_id));
          if (a.badge_no) presentIds.add(String(a.badge_no).toUpperCase());
        }
      });

      // Compute monthly payroll + branches + departments + workforce stats
      let totalPayrollIqd = 0;
      let femaleCount = 0;
      let iraqiCount = 0;
      let permanentCount = 0;

      const branchMap = new Map<string, {
        name: string;
        nameEn?: string;
        governorate: string;
        employees: any[];
        payrollIqd: number;
        activeToday: number;
      }>();

      const deptMap = new Map<string, number>();

      activeEmps.forEach((e: any) => {
        const rawSalary = Number(e.basic_salary || e.base_salary || e.baseSalary || 0);
        const salaryIqd = rawSalary > 0 && rawSalary < 20000 ? rawSalary * usdToIqd : rawSalary;
        const allowancesIqd =
          Number(e.transportation_allowance || 0) +
          Number(e.certificate_allowance || 0) +
          Number(e.risk_allowance || 0) +
          Number(e.other_allowances || 0);
        const empTotalIqd = salaryIqd + (allowancesIqd > 0 && allowancesIqd < 10000 ? allowancesIqd * usdToIqd : allowancesIqd);
        totalPayrollIqd += empTotalIqd;

        const gender = String(e.gender || '').toLowerCase();
        if (gender === 'female' || gender === 'f' || gender.includes('أنثى') || gender.includes('انثى')) femaleCount++;

        const nat = String(e.nationality || 'Iraqi').toLowerCase();
        if (!nat || nat.includes('iraq') || nat.includes('عراق')) iraqiCount++;

        const contract = String(e.contract_type || e.employment_type || '').toLowerCase();
        if (!contract || contract.includes('permanent') || contract.includes('دائم') || contract.includes('full')) permanentCount++;

        const rawBranch = String(e.branch || e.location || e.work_location || 'HQ - Baghdad').trim();
        const normKey = formatDistrictName(rawBranch, 'ar') || rawBranch;
        const nameEn = formatDistrictName(rawBranch, 'en') || rawBranch;
        const gov = String(e.governorate || e.city || normKey.split('-')[0] || normKey).trim();
        if (!branchMap.has(normKey)) {
          branchMap.set(normKey, { name: normKey, nameEn, governorate: gov, employees: [], payrollIqd: 0, activeToday: 0 });
        }
        const bEntry = branchMap.get(normKey)!;
        bEntry.employees.push(e);
        bEntry.payrollIqd += empTotalIqd;
        const empIdStr = String(e.id || '');
        const empBadgeStr = String(e.badge_no || '').toUpperCase();
        if (presentIds.has(empIdStr) || (empBadgeStr && presentIds.has(empBadgeStr))) {
          bEntry.activeToday++;
        }

        const deptName = String(e.department || 'General').trim();
        deptMap.set(deptName, (deptMap.get(deptName) || 0) + 1);
      });

      // Build live branches array
      const isMainOffice = (name: string) => {
        const n = String(name || '').trim().toLowerCase();
        return n === 'main office' || n === 'المكتب الرئيسي' || n === 'head office' || n === 'hq' || n === 'المركز الرئيسي' || n.includes('hq -');
      };

      const findStrictBranchManager = (emps: any[]) => {
        const getPos = (e: any) =>
          `${e.position || ''} ${e.position_ar || ''} ${e.position_en || ''} ${e.job_title || ''}`.toLowerCase().trim();
        const isSub = (pos: string) =>
          pos.includes('assistant') || pos.includes('deputy') || pos.includes('acting') ||
          pos.includes('مساعد') || pos.includes('نائب') || pos.includes('وكالة') || pos.includes('متدرب');

        return (
          emps.find(e => {
            const p = getPos(e);
            if (isSub(p)) return false;
            return p.includes('senior office manager') || p.includes('office manager') || p.includes('branch manager') || p.includes('مدير مكتب') || p.includes('مدير فرع');
          }) ||
          emps.find(e => {
            const p = getPos(e);
            if (isSub(p)) return false;
            return p.includes('manager') || p.includes('مدير');
          }) ||
          emps.find(e => {
            const p = getPos(e);
            return p.includes('acting office manager') || p.includes('deputy office manager') || p.includes('assistant office manager') || p.includes('نائب مدير') || p.includes('مساعد مدير');
          }) ||
          emps.find(e => {
            const p = getPos(e);
            return p.includes('office coordinator') || p.includes('coordinator') || p.includes('منسق');
          }) ||
          (emps.length === 1 ? emps[0] : null)
        );
      };

      const liveBranches: BranchPerformance[] = Array.from(branchMap.values())
        .sort((a, b) => b.employees.length - a.employees.length)
        .map((b, idx) => {
          const mainFlag = isMainOffice(b.name);
          const mgr = mainFlag ? null : findStrictBranchManager(b.employees);
          const hc = b.employees.length;
          const attRate = hc > 0 && presentIds.size > 0 ? Math.round((b.activeToday / hc) * 1000) / 10 : 0;
          return {
            id: `br-${idx + 1}`,
            code: `BR-${String(idx + 1).padStart(2, '0')}`,
            nameAr: b.name,
            nameEn: b.nameEn || b.name,
            governorate: b.governorate,
            managerName: mainFlag
              ? 'مدراء الأقسام (المكتب الرئيسي)'
              : mgr
                ? (mgr.full_name_ar || mgr.full_name_en || mgr.fullName || '—')
                : '—',
            managerPhone: mgr ? (mgr.phone || mgr.mobile || '') : '',
            managerNationality: mgr ? (mgr.nationality || 'Iraq') : 'Iraq',
            headcount: hc,
            activeToday: b.activeToday,
            attendanceRate: attRate,
            monthlyPayrollIqd: Math.round(b.payrollIqd),
            budgetUtilizationPct: 100,
            performanceScore: attRate > 0 ? Math.min(100, Math.round(attRate)) : 100,
            operationalStatus: 'optimal'
          };
        });
      setBranches(liveBranches);

      // Build live departments array
      const liveDepts: DepartmentSummary[] = Array.from(deptMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([name, count], idx) => ({
          nameAr: name,
          nameEn: name,
          count,
          pct: totalStaff > 0 ? Math.round((count / totalStaff) * 1000) / 10 : 0,
          color: DEPT_COLORS[idx % DEPT_COLORS.length]
        }));
      setDepartments(liveDepts);

      // Build live executive/leadership team: STRICTLY HODs only under General Managers (never include other General Managers)
      const gmBadgeSet = new Set<string>();
      gms.forEach((g: any) => {
        const b = String(g?.badge_no || g?.badgeNo || g?.employee_id || '').trim().toUpperCase();
        if (b) gmBadgeSet.add(b);
      });

      const isEmployeeHod = (e: any): boolean => {
        const candidates = [e.badge_no, e.badgeNo, e.employee_id, e.employeeId]
          .map((v: any) => String(v || '').trim().toUpperCase())
          .filter(Boolean);
        const p = `${e.position || ''} ${e.position_ar || ''} ${e.job_title || ''}`.toLowerCase();
        if (
          candidates.some(c => gmBadgeSet.has(c)) ||
          p.includes('general manager') ||
          p.includes('co-general') ||
          p.includes('ceo') ||
          p.includes('managing director') ||
          p.includes('المدير العام') ||
          p.includes('مدير عام')
        ) {
          return false;
        }
        if (hodBadgeSet.size > 0) {
          return candidates.some(c => hodBadgeSet.has(c));
        }
        if (
          p.includes('assistant') ||
          p.includes('officer') ||
          p.includes('coordinator') ||
          p.includes('deputy') ||
          p.includes('مساعد') ||
          p.includes('موظف') ||
          p.includes('منسق') ||
          p.includes('نائب')
        ) {
          return false;
        }
        return (
          p.includes('head of') ||
          p.includes('director') ||
          p.includes('chief') ||
          p.includes('مدير ادارة') ||
          p.includes('مدير إدارة') ||
          p.includes('مدير قسم') ||
          p.includes('رئيس قسم') ||
          p.includes('مدير')
        );
      };

      const leaders: LeadershipMember[] = isLoggedInHrMgr
        ? activeEmps
            .filter((e: any) => isDirectReportOfExecutive(e, activeGmUser))
            .map((e: any) => ({
              id: String(e.id),
              nameAr: e.full_name_ar || e.full_name_en || '—',
              nameEn: e.full_name_en || e.full_name_ar || '—',
              roleAr: e.position_ar || e.position || e.job_title || '—',
              roleEn: e.position || e.job_title || '—',
              phone: e.phone || e.mobile || '',
              nationality: e.nationality || 'Iraq',
              email: e.email || e.work_email || '',
              status: e.status || 'Active'
            }))
        : (() => {
            const nonGmHods = (Array.isArray(rawHods) ? rawHods : []).filter((h: any) => {
              const b = String(h?.badge_no || h?.badgeNo || h?.employee_id || '').trim().toUpperCase();
              const pos = String(h?.hod_position || h?.position || '').toLowerCase();
              const matchedAll = allEmps.find(
                (e: any) => String(e.badge_no || e.badgeNo || e.employee_id || '').trim().toUpperCase() === b
              );
              if (matchedAll && !isActiveEmployee(matchedAll)) return false;
              return (
                !gmBadgeSet.has(b) &&
                !pos.includes('general manager') &&
                !pos.includes('co-general') &&
                !pos.includes('المدير العام') &&
                !pos.includes('مدير عام')
              );
            });
            if (nonGmHods.length > 0) {
              return nonGmHods.map((h: any, i: number) => {
                const b = String(h?.badge_no || h?.badgeNo || h?.employee_id || '').trim().toUpperCase();
                const emp = activeEmps.find(
                  (e: any) => String(e.badge_no || e.badgeNo || e.employee_id || '').trim().toUpperCase() === b
                );
                return {
                  id: String(emp?.id || h?.id || `hod-${i}`),
                  nameAr: emp?.full_name_ar || h?.hod_name || emp?.full_name_en || '—',
                  nameEn: emp?.full_name_en || h?.hod_name || emp?.full_name_ar || '—',
                  roleAr: emp?.position_ar || h?.hod_position || emp?.position || '—',
                  roleEn: h?.hod_position || emp?.position || emp?.job_title || '—',
                  phone: emp?.phone || emp?.mobile || '',
                  nationality: emp?.nationality || (String(h?.office_name || '').toLowerCase().includes('lebanon') || String(h?.office_name || '').includes('بيروت') ? 'Lebanon' : 'Iraq'),
                  email: emp?.email || emp?.work_email || '',
                  status: emp?.status || 'Active'
                };
              });
            }
            return activeEmps.filter(isEmployeeHod).map((e: any) => ({
              id: String(e.id),
              nameAr: e.full_name_ar || e.full_name_en || '—',
              nameEn: e.full_name_en || e.full_name_ar || '—',
              roleAr: e.position_ar || e.position || e.job_title || '—',
              roleEn: e.position || e.job_title || '—',
              phone: e.phone || e.mobile || '',
              nationality: e.nationality || 'Iraq',
              email: e.email || e.work_email || '',
              status: e.status || 'Active'
            }));
          })();
      setExecutiveTeam(leaders);

      setWorkforceStats({
        nationalizationPct: totalStaff > 0 ? Math.round((iraqiCount / totalStaff) * 1000) / 10 : 0,
        femalePct: totalStaff > 0 ? Math.round((femaleCount / totalStaff) * 1000) / 10 : 0,
        femaleCount,
        permanentPct: totalStaff > 0 ? Math.round((permanentCount / totalStaff) * 1000) / 10 : 0
      });

      // Map live leave_requests (STRICTLY filtered to direct reports of the logged-in GM per Org Chart)
      const empById = new Map<string, any>();
      allEmps.forEach((e: any) => {
        if (e.id) empById.set(String(e.id), e);
        if (e.employee_id) empById.set(String(e.employee_id).toUpperCase(), e);
        if (e.employeeId) empById.set(String(e.employeeId).toUpperCase(), e);
        if (e.badge_no) empById.set(String(e.badge_no).toUpperCase(), e);
        if (e.badgeNo) empById.set(String(e.badgeNo).toUpperCase(), e);
        if (e.email) empById.set(String(e.email).toLowerCase(), e);
      });

      const directLeaveDecisions: ExecutiveDecision[] = (Array.isArray(rawLeaves) ? rawLeaves : [])
        .filter((lr: any) => {
          const empKey = String(lr.employee_id || lr.employeeId || '');
          const emp = empById.get(empKey) || empById.get(empKey.toUpperCase()) || empById.get(empKey.toLowerCase());
          return isDirectReportOfExecutive(emp, activeGmUser);
        })
        .map((lr: any) => {
          const empKey = String(lr.employee_id || lr.employeeId || '');
          const emp = empById.get(empKey) || empById.get(empKey.toUpperCase()) || empById.get(empKey.toLowerCase());
          const requesterName = emp ? (emp.full_name_ar || emp.full_name_en || empKey) : (empKey || 'موظف');
          const requesterRole = emp ? (emp.position || emp.job_title || 'موظف') : 'موظف';
          const dept = emp ? (emp.department || 'عام') : 'عام';
          const branch = emp ? (emp.branch || emp.location || 'المقر العام') : 'المقر العام';
          const leaveType = lr.leave_type || lr.leaveType || 'إجازة سنوية';
          const days = Number(lr.total_days || lr.totalDays || 1);
          const startDate = String(lr.start_date || lr.startDate || '').slice(0, 10);
          const endDate = String(lr.end_date || lr.endDate || '').slice(0, 10);

          return {
            id: `leave-${lr.id}`,
            source: 'leave' as const,
            sourceId: String(lr.id),
            type: 'leave' as const,
            titleAr: `طلب ${leaveType} - ${requesterName}`,
            titleEn: `${leaveType} Request - ${emp?.full_name_en || requesterName}`,
            requesterName,
            requesterRole,
            department: dept,
            branch,
            date: String(lr.applied_date || lr.appliedDate || startDate).slice(0, 10),
            priority: days >= 5 ? 'urgent' : 'normal',
            detailsAr: lr.reason || `طلب إجازة من ${startDate} إلى ${endDate} (${days} أيام).`,
            detailsEn: lr.reason || `Leave request from ${startDate} to ${endDate} (${days} days).`,
            amountOrDuration: `${days} أيام (${startDate} → ${endDate})`,
            status: normalizeLeaveStatus(lr.status),
            policyCompliance: 'compliant',
            impactSummaryAr: `إشراف مباشر • القسم: ${dept} • الفرع: ${branch}`,
            impactSummaryEn: `Direct Report • Dept: ${dept} • Branch: ${branch}`
          };
        });

      // Complaints & Suggestions from ANY employee across the organization ALWAYS reach the General Managers
      const complaintSuggestionDecisions: ExecutiveDecision[] = (Array.isArray(rawTickets) ? rawTickets : [])
        .filter((tk: any) => {
          const text = `${tk.ticket_type || ''} ${tk.category || ''} ${tk.subject || ''}`.toLowerCase();
          return (
            text.includes('شكوى') ||
            text.includes('شكاو') ||
            text.includes('مقترح') ||
            text.includes('اقتراح') ||
            text.includes('complaint') ||
            text.includes('suggestion') ||
            text.includes('feedback') ||
            text.includes('grievance')
          );
        })
        .map((tk: any) => {
          const text = `${tk.ticket_type || ''} ${tk.category || ''}`.toLowerCase();
          const isSuggestion = text.includes('مقترح') || text.includes('اقتراح') || text.includes('suggestion');
          const requesterName = tk.full_name_ar || tk.full_name_en || tk.emp_code || 'موظف';
          const dept = tk.department || 'عام';
          const branch = tk.branch || 'المقر العام';
          return {
            id: `ticket-${tk.id}`,
            source: 'ticket' as const,
            sourceId: String(tk.id),
            type: isSuggestion ? ('suggestion' as const) : ('complaint' as const),
            titleAr: tk.subject || (isSuggestion ? 'مقترح موظف' : 'شكوى موظف'),
            titleEn: tk.subject || (isSuggestion ? 'Employee Suggestion' : 'Employee Complaint'),
            requesterName,
            requesterRole: tk.position || 'موظف',
            department: dept,
            branch,
            date: String(tk.created_at || today).slice(0, 10),
            priority: isSuggestion ? 'normal' : 'urgent',
            detailsAr: tk.description || tk.subject || '',
            detailsEn: tk.description || tk.subject || '',
            amountOrDuration: isSuggestion ? 'مقترح' : 'شكوى',
            status: normalizeTicketStatus(tk.status),
            decisionNote: tk.hr_response || undefined,
            policyCompliance: 'compliant',
            impactSummaryAr: `توجيه مباشر للمدراء العامين • ${dept} • ${branch}`,
            impactSummaryEn: `Direct to General Managers • ${dept} • ${branch}`
          };
        });

      const liveDecisions: ExecutiveDecision[] = [...complaintSuggestionDecisions, ...directLeaveDecisions]
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      const pendingNow = liveDecisions.filter(d => d.status === 'pending').length;
      if (prevPendingCountRef.current !== null && pendingNow > prevPendingCountRef.current) {
        playNotificationChime();
      }
      prevPendingCountRef.current = pendingNow;
      setDecisions(liveDecisions);

      // Map live company_news to ExecutiveDecree
      const liveDecrees: ExecutiveDecree[] = (Array.isArray(rawNews) ? rawNews : []).map((n: any, idx: number) => ({
        id: String(n.id || `news-${idx}`),
        number: `تعميم #${n.id || idx + 1}`,
        year: new Date(n.publish_date || n.created_at || Date.now()).getFullYear(),
        titleAr: n.title_ar || n.title_en || 'تعميم إداري',
        titleEn: n.title_en || n.title_ar || 'Administrative Circular',
        category: (['organizational', 'financial', 'security', 'promotions', 'circular'].includes(n.category) ? n.category : 'circular') as ExecutiveDecree['category'],
        priority: (n.priority === 'urgent' || n.priority === 'high' ? 'urgent' : n.priority === 'confidential' ? 'confidential' : 'normal'),
        date: String(n.publish_date || n.created_at || today).slice(0, 10),
        issuedBy: n.published_by || 'الإدارة العامة',
        targetAudienceAr: n.target_audience === 'all' || !n.target_audience ? 'كافة الفروع والموظفين' : String(n.target_audience),
        targetAudienceEn: n.target_audience === 'all' || !n.target_audience ? 'All Branches & Staff' : String(n.target_audience),
        contentAr: n.content_ar || n.content_en || '',
        contentEn: n.content_en || n.content_ar || '',
        acknowledgmentRate: 100,
        status: n.status === 'archived' ? 'archived' : 'active'
      }));
      setDecrees(liveDecrees);

      const totalPresentToday = liveBranches.reduce((sum, b) => sum + b.activeToday, 0);
      const todayAttendancePct = totalStaff > 0 && presentIds.size > 0
        ? Math.round((totalPresentToday / totalStaff) * 1000) / 10
        : 0;
      const turnoverRatePct = allEmps.length > 0
        ? Math.round((inactiveCount / allEmps.length) * 1000) / 10
        : 0;

      setKpis({
        totalStaff,
        activeBranches: liveBranches.length,
        monthlyPayrollTotalIqd: Math.round(totalPayrollIqd),
        pendingDecisionsCount: liveDecisions.filter(d => d.status === 'pending').length,
        todayAttendancePct,
        turnoverRatePct,
        criticalVacancies: 0,
        budgetAdherencePct: 100,
        socialSecurityCompliancePct: 100
      });
    } catch (err) {
      console.error('ExecutiveContext live fetch error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshData(false);
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      refreshData(true);
    }, 15000);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshData(true);
      }
    };

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PUSH_RECEIVED') {
        playNotificationChime();
        refreshData(true);
      } else if (event.data?.type === 'BADGE_SYNC') {
        refreshData(true);
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, [executiveUser?.badgeNo, isAuthenticated]);

  useEffect(() => {
    const pendingCount = decisions.filter(d => d.status === 'pending').length;
    setKpis(prev => ({ ...prev, pendingDecisionsCount: pendingCount }));
  }, [decisions]);

  const toggleTheme = () => setTheme(prev => {
    const next = prev === 'dark' ? 'light' : 'dark';
    applyThemeToDOM(next);
    return next;
  });
  const toggleLanguage = () => setLanguage(prev => {
    const next = prev === 'ar' ? 'en' : 'ar';
    applyLanguageToDOM(next);
    return next;
  });
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);

  const loginAsGeneralManager = (user?: any) => {
    const chosen = user || generalManagers[0] || executiveUser;
    if (chosen) {
      setExecutiveUser(chosen);
      try { localStorage.setItem('vitas_exec_user', JSON.stringify(chosen)); } catch {}
    }
    setIsAuthenticated(true);
    try { localStorage.setItem('vitas_exec_auth', 'true'); } catch {}
  };

  const logout = () => {
    setIsAuthenticated(false);
    try { localStorage.removeItem('vitas_exec_auth'); } catch {}
  };

  const persistDecisionStatus = async (id: string, dbStatus: string, note?: string) => {
    const target = decisions.find(d => d.id === id);
    const actor = executiveUser?.fullNameAr || executiveUser?.fullNameEn || 'المدير العام';
    try {
      if (target?.source === 'ticket' && target.sourceId) {
        const ticketStatus =
          dbStatus === 'مقبول' || dbStatus === 'موافق عليه' ? 'Resolved' :
          dbStatus === 'مرفوض' ? 'Closed' : 'In Progress';
        const res = await fetch(`/api/support-tickets/${encodeURIComponent(target.sourceId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: ticketStatus,
            hr_response: note || dbStatus,
            resolved_by: actor
          })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } else {
        const leaveId = target?.sourceId || String(id).replace(/^leave-/, '');
        const res = await fetch(`/api/leave-requests/${encodeURIComponent(leaveId)}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: dbStatus,
            approvedBy: actor
          })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(errData?.error || `HTTP ${res.status}`);
        }
      }
    } catch (err: any) {
      console.error('Failed to persist executive decision:', err);
      if (typeof window !== 'undefined') {
        window.alert(`تعذر حفظ القرار في السحابة: ${err?.message || 'خطأ في الاتصال'}`);
      }
      refreshData().catch(() => {});
    }
  };

  const approveDecision = (id: string, note?: string) => {
    const finalNote = note || 'تمت المصادقة والاعتماد بموجب الصلاحيات المخولة للمدير العام.';
    persistDecisionStatus(id, 'مقبول', finalNote);
    setDecisions(prev => prev.map(d => {
      if (d.id === id) {
        return {
          ...d,
          status: 'approved',
          decisionNote: finalNote,
          decisionDate: new Date().toISOString()
        };
      }
      return d;
    }));
  };

  const rejectDecision = (id: string, reason: string) => {
    const finalReason = reason || 'مرفوض لعدم استيفاء المبررات التشغيلية أو المالية.';
    persistDecisionStatus(id, 'مرفوض', finalReason);
    setDecisions(prev => prev.map(d => {
      if (d.id === id) {
        return {
          ...d,
          status: 'rejected',
          decisionNote: finalReason,
          decisionDate: new Date().toISOString()
        };
      }
      return d;
    }));
  };

  const requestRevision = (id: string, comment: string) => {
    const finalComment = comment || 'يرجى استيفاء البيانات وتقديم دراسة جدوى مفصلة.';
    persistDecisionStatus(id, 'قيد المراجعة', finalComment);
    setDecisions(prev => prev.map(d => {
      if (d.id === id) {
        return {
          ...d,
          status: 'revision',
          decisionNote: finalComment,
          decisionDate: new Date().toISOString()
        };
      }
      return d;
    }));
  };

  const issueDecree = async (decreeData: Omit<ExecutiveDecree, 'id' | 'acknowledgmentRate' | 'status'>) => {
    try {
      const res = await fetch('/api/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title_ar: decreeData.titleAr,
          title_en: decreeData.titleEn,
          content_ar: decreeData.contentAr,
          content_en: decreeData.contentEn,
          category: decreeData.category,
          target_audience: 'all',
          priority: decreeData.priority,
          published_by: decreeData.issuedBy,
          publish_date: decreeData.date,
          status: 'published'
        })
      });
      if (res.ok) {
        await refreshData();
        return;
      }
    } catch (err) {
      console.error('Failed to persist decree to /api/news:', err);
    }

    const newDecree: ExecutiveDecree = {
      ...decreeData,
      id: `dcr-${Date.now()}`,
      acknowledgmentRate: 0,
      status: 'active'
    };
    setDecrees(prev => [newDecree, ...prev]);
  };

  const triggerEmergencyAlert = (title: string, message: string) => {
    setEmergencyAlert({
      active: true,
      title,
      message,
      timestamp: new Date().toLocaleTimeString('ar-IQ')
    });
  };

  const clearEmergencyAlert = () => {
    setEmergencyAlert(null);
  };

  return (
    <ExecutiveContext.Provider
      value={{
        executiveUser,
        setExecutiveUser,
        generalManagers,
        isAuthenticated,
        loginAsGeneralManager,
        logout,
        theme,
        toggleTheme,
        language,
        toggleLanguage,
        t,
        isLoading,
        refreshData,
        kpis,
        decisions,
        branches,
        decrees,
        departments,
        executiveTeam,
        workforceStats,
        approveDecision,
        rejectDecision,
        requestRevision,
        issueDecree,
        triggerEmergencyAlert,
        emergencyAlert,
        clearEmergencyAlert
      }}
    >
      {children}
    </ExecutiveContext.Provider>
  );
};

export const useExecutiveContext = () => {
  const context = useContext(ExecutiveContext);
  if (!context) {
    throw new Error('useExecutiveContext must be used within an ExecutiveContextProvider');
  }
  return context;
};
