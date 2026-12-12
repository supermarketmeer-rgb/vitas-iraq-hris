import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  UserCheck,
  Clock,
  Building2,
  Search,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  FileSpreadsheet,
  Download,
  Filter,
  Sparkles,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  ArrowLeftRight,
  Briefcase
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import {
  ATTENDANCE_EXCEPTION_CATALOG,
  EFFECT_MODE_LABELS,
  EXCEPTION_CATEGORIES,
  EXCEPTION_WEEKDAYS,
  getExceptionCatalogByCode,
  type ExceptionDurationType,
  type ExceptionEffectMode,
} from '../../data/attendanceExceptionCatalog';
import { getDepartmentName } from '../../utils/orgDictionary';

const EXTRA_DEPT_EN_MAP: Record<string, string> = {
  'اداره المخاطر': 'Risk Management',
  'ادارة المخاطر': 'Risk Management',
  'إدارة المخاطر': 'Risk Management',
  'الامن': 'Security',
  'الأمن': 'Security',
  'الائتمان': 'Credit',
  'قسم الائتمان': 'Credit',
  'الاستحصال والتحصيل': 'Collection & Recovery',
  'الامتثال': 'Compliance',
  'قسم الامتثال': 'Compliance',
  'التدقيق الداخلي': 'Internal Audit',
  'التسويق': 'Marketing',
  'التسويق والعلاقات العامه': 'Marketing & PR',
  'التسويق والعلاقات العامة': 'Marketing & PR',
  'الحسابات': 'Accounting',
  'الحسبابات': 'Accounting',
  'الماليه والمحاسبه': 'Finance & Accounting',
  'المالية والمحاسبة': 'Finance & Accounting',
  'الموارد البشريه': 'Human Resources',
  'الموارد البشرية': 'Human Resources',
  'تكنولوجيا المعلومات': 'Information Technology',
  'المشتريات والتسهيلات': 'Procurement & Facilities',
  'الخزينه': 'Treasury',
  'الخزينة': 'Treasury',
  'قسم الخزينه': 'Treasury',
  'قسم الخزينة': 'Treasury',
  'العمليات': 'Operations',
  'العمليات واداره الفروع': 'Operations & Branch Management',
  'العمليات وإدارة الفروع': 'Operations & Branch Management',
  'الشؤون القانونيه': 'Legal Affairs',
  'الشؤون القانونية': 'Legal Affairs',
  'الشؤون الاداريه': 'Administration',
  'الشؤون الإدارية': 'Administration',
  'الاداره العامه': 'General Management',
  'الإدارة العامة': 'General Management',
  'نظم المعلومات الاداريه': 'MIS',
  'نظم المعلومات الإدارية': 'MIS',
};

function normalizeArDeptKey(s: string): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

// Interfaces
export interface DirectSupervisorRecord {
  id?: number;
  badge_no: string;
  supervisor_name: string;
  supervisor_position: string;
  created_at?: string;
  updated_at?: string;
}

export interface AttendanceExceptionRecord {
  id?: number;
  badge_no: string;
  employee_code?: string;
  office_name: string;
  job_title: string;
  loan_officer_name: string;
  arrival_time: string;
  reason: string;
  timesheet_rule: string;
  name_en?: string;
  job_title_en?: string;
  system_id?: string;
  notes?: string;
  is_active?: number | boolean;
  exception_type?: ExceptionDurationType;
  exception_code?: string;
  exception_category?: string;
  effect_mode?: ExceptionEffectMode;
  required_days?: string;
  daily_reduction_hours?: number;
  effective_from?: string;
  effective_to?: string;
  approved_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface HODRecord {
  id?: number;
  badge_no: string;
  office_name: string;
  hod_name: string;
  hod_position: string;
  created_at?: string;
  updated_at?: string;
}

export interface MGRecord {
  id?: number;
  badge_no: string;
  mg_name: string;
  mg_position: string;
  departments: string[];
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

interface Props {
  employees?: any[];
  onBackToDirectory?: () => void;
}

export const EmployeeManagementTables: React.FC<Props> = ({ employees = [], onBackToDirectory }) => {
  const { theme, language } = useApp();
  const isDark = theme === 'dark';
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);

  // Active Tab
  const [activeTab, setActiveTab] = useState<'supervisors' | 'exceptions' | 'hods' | 'mgs'>('supervisors');

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [officeFilter, setOfficeFilter] = useState('All');

  // Data States
  const [supervisors, setSupervisors] = useState<DirectSupervisorRecord[]>([]);
  const [exceptions, setExceptions] = useState<AttendanceExceptionRecord[]>([]);
  const [hods, setHods] = useState<HODRecord[]>([]);
  const [mgs, setMgs] = useState<MGRecord[]>([]);
  const [officialDepartments, setOfficialDepartments] = useState<any[]>([]);
  const [lebanonEmployees, setLebanonEmployees] = useState<any[]>([]);

  // Loading & Action States
  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Modals
  const [isSupervisorModalOpen, setIsSupervisorModalOpen] = useState(false);
  const [editingSupervisor, setEditingSupervisor] = useState<DirectSupervisorRecord | null>(null);

  const [isExceptionModalOpen, setIsExceptionModalOpen] = useState(false);
  const [editingException, setEditingException] = useState<AttendanceExceptionRecord | null>(null);

  const [isHodModalOpen, setIsHodModalOpen] = useState(false);
  const [editingHod, setEditingHod] = useState<HODRecord | null>(null);

  const [isMgModalOpen, setIsMgModalOpen] = useState(false);
  const [editingMg, setEditingMg] = useState<MGRecord | null>(null);
  const [customDeptInput, setCustomDeptInput] = useState('');

  // Rotation Modal State
  const [isRotationModalOpen, setIsRotationModalOpen] = useState(false);
  const [rotationMode, setRotationMode] = useState<'matrix' | 'swap'>('matrix');
  const [swapMgA, setSwapMgA] = useState<string>('');
  const [swapMgB, setSwapMgB] = useState<string>('');
  const [rotationDeptMap, setRotationDeptMap] = useState<Record<string, string>>({});
  const [isRotating, setIsRotating] = useState(false);

  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    type: 'supervisor' | 'exception' | 'hod' | 'mg';
    id: number;
    title: string;
  } | null>(null);

  // Form states with auto-fill
  const [supervisorForm, setSupervisorForm] = useState({
    badge_no: '',
    supervisor_name: '',
    supervisor_position: ''
  });

  const [exceptionCategoryFilter, setExceptionCategoryFilter] = useState<string>('All');
  const [exceptionForm, setExceptionForm] = useState({
    badge_no: '',
    employee_code: '',
    office_name: '',
    job_title: '',
    loan_officer_name: '',
    arrival_time: '',
    reason: '',
    timesheet_rule: '',
    name_en: '',
    job_title_en: '',
    system_id: '',
    notes: '',
    is_active: 1,
    exception_type: 'partial' as ExceptionDurationType,
    exception_code: '',
    exception_category: '',
    effect_mode: 'diff_as_outside_office' as ExceptionEffectMode,
    required_days: '',
    daily_reduction_hours: 0,
    effective_from: '',
    effective_to: '',
    approved_by: ''
  });

  const resetEmptyExceptionForm = () => ({
    badge_no: '',
    employee_code: '',
    office_name: '',
    job_title: '',
    loan_officer_name: '',
    arrival_time: '',
    reason: '',
    timesheet_rule: 'يحسب وقت الحضور مع الاجازات و يعتبر الفرق الغير مبرر كله كعمل خارج المكتب',
    name_en: '',
    job_title_en: '',
    system_id: '',
    notes: '',
    is_active: 1,
    exception_type: 'partial' as ExceptionDurationType,
    exception_code: '',
    exception_category: '',
    effect_mode: 'diff_as_outside_office' as ExceptionEffectMode,
    required_days: '',
    daily_reduction_hours: 0,
    effective_from: '',
    effective_to: '',
    approved_by: ''
  });

  const handleSelectExceptionCode = (code: string) => {
    const item = getExceptionCatalogByCode(code);
    if (!item) {
      setExceptionForm(prev => ({ ...prev, exception_code: '' }));
      return;
    }
    setExceptionForm(prev => ({
      ...prev,
      exception_code: item.code,
      exception_category: item.categoryAr,
      exception_type: item.defaultDurationType,
      effect_mode: item.defaultEffectMode,
      reason: item.titleAr + (item.scopeAr ? ` — ${item.scopeAr}` : ''),
      timesheet_rule: item.defaultRuleAr,
      daily_reduction_hours: item.defaultReductionHours ?? (item.defaultEffectMode === 'reduced_hours' ? 1 : 0),
      arrival_time:
        item.defaultEffectMode === 'full_exempt'
          ? 'معفى من البصمة — دوام كامل'
          : item.defaultEffectMode === 'morning_punch_only'
          ? 'بصمة الدخول الصباحي فقط'
          : item.defaultEffectMode === 'shift_24_48'
          ? 'مناوبة 24 ساعة واستراحة يومين'
          : item.defaultEffectMode === 'reduced_hours'
          ? `ساعات مخفضة (${item.defaultReductionHours || 1} ساعة يومياً)`
          : prev.arrival_time,
    }));
  };

  const toggleExceptionWeekday = (dayKey: string) => {
    setExceptionForm(prev => {
      const current = String(prev.required_days || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const next = current.includes(dayKey)
        ? current.filter(d => d !== dayKey)
        : [...current, dayKey];
      return {
        ...prev,
        required_days: next.join(','),
        arrival_time: next.length > 0 ? `أيام الحضور المطلوبة: ${next.join('، ')}` : prev.arrival_time,
      };
    });
  };

  const [hodForm, setHodForm] = useState({
    badge_no: '',
    office_name: '',
    hod_name: '',
    hod_position: ''
  });

  const [mgForm, setMgForm] = useState<{
    badge_no: string;
    mg_name: string;
    mg_position: string;
    departments: string[];
    notes: string;
  }>({
    badge_no: '',
    mg_name: '',
    mg_position: '',
    departments: [],
    notes: ''
  });

  // Toast Helper
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Fetch all tables data
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [supRes, excRes, hodRes, mgRes, deptRes, lebRes] = await Promise.all([
        fetch('/api/direct-supervisors').catch(() => null),
        fetch('/api/attendance-exceptions').catch(() => null),
        fetch('/api/department-heads').catch(() => null),
        fetch('/api/mgs').catch(() => null),
        fetch('/api/settings/departments').catch(() => null),
        fetch('/api/regional/lebanon/employees').catch(() => null)
      ]);

      if (supRes && supRes.ok) {
        const supData = await supRes.json();
        setSupervisors(Array.isArray(supData) ? supData : []);
      }
      if (excRes && excRes.ok) {
        const excData = await excRes.json();
        setExceptions(Array.isArray(excData) ? excData : []);
      }
      if (hodRes && hodRes.ok) {
        const hodData = await hodRes.json();
        setHods(Array.isArray(hodData) ? hodData : []);
      }
      if (mgRes && mgRes.ok) {
        const mgData = await mgRes.json();
        setMgs(Array.isArray(mgData) ? mgData : []);
      }
      if (deptRes && deptRes.ok) {
        const deptData = await deptRes.json();
        setOfficialDepartments(Array.isArray(deptData) ? deptData : []);
      }
      if (lebRes && lebRes.ok) {
        const lebData = await lebRes.json();
        const rawLeb = Array.isArray(lebData) ? lebData : (Array.isArray(lebData?.data) ? lebData.data : []);
        const normalizedLeb = rawLeb.map((l: any) => ({
          ...l,
          id: `LEB-${l.id}`,
          badgeNo: l.badge_no || l.badgeNo || l.employee_id || l.employeeId || `LEB-${l.id}`,
          badge_no: l.badge_no || l.badgeNo || l.employee_id || l.employeeId || `LEB-${l.id}`,
          employeeId: l.employee_id || l.employeeId || l.badge_no || `LEB-${l.id}`,
          employee_id: l.employee_id || l.employeeId || l.badge_no || `LEB-${l.id}`,
          name: l.name || l.full_name_ar || l.name_en || l.full_name_en || '',
          full_name_ar: l.name || l.full_name_ar || l.name_en || l.full_name_en || '',
          full_name_en: l.name_en || l.full_name_en || l.name || '',
          jobTitle: l.job_title || l.jobTitle || l.job_title_en || l.position || '',
          job_title: l.job_title || l.jobTitle || l.job_title_en || l.position || '',
          position_ar: l.job_title || l.position_ar || l.job_title_en || '',
          position_en: l.job_title_en || l.position_en || l.job_title || '',
          branch: l.branch || 'Lebanon Regional Office - Beirut',
          branch_en: 'Lebanon Regional Office - Beirut',
          isLebanon: true
        }));
        setLebanonEmployees(normalizedLeb);
      }
    } catch (e) {
      console.error('Error fetching data:', e);
      showToast(t('حدث خطأ في تحميل البيانات من الخادم', 'Error loading data from server'), 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Combined lookup pool: Iraq employees + Lebanon Regional Office staff
  const allEmployeesForLookup = useMemo(() => {
    return [...(employees || []), ...(lebanonEmployees || [])];
  }, [employees, lebanonEmployees]);

  // Helper: Find employee by Badge No or Name (includes Iraq & Lebanon staff)
  const findEmployeeByBadge = (badge: string) => {
    if (!badge || !allEmployeesForLookup.length) return null;
    const cleanBadge = badge.trim().toLowerCase();
    return allEmployeesForLookup.find(
      e =>
        (e.badgeNo && String(e.badgeNo).toLowerCase() === cleanBadge) ||
        (e.badge_no && String(e.badge_no).toLowerCase() === cleanBadge) ||
        (e.employeeId && String(e.employeeId).toLowerCase() === cleanBadge) ||
        (e.employee_id && String(e.employee_id).toLowerCase() === cleanBadge) ||
        (e.name && String(e.name).toLowerCase() === cleanBadge) ||
        (e.full_name_ar && String(e.full_name_ar).toLowerCase() === cleanBadge) ||
        (e.full_name_en && String(e.full_name_en).toLowerCase() === cleanBadge)
    );
  };

  // Auto-fill Supervisor Form on Badge Change
  const handleSupervisorBadgeChange = (val: string) => {
    const emp = findEmployeeByBadge(val);
    if (emp) {
      setSupervisorForm({
        badge_no: emp.badgeNo || emp.badge_no || emp.employeeId || emp.employee_id || val,
        supervisor_name: emp.name || emp.full_name_ar || emp.full_name_en || '',
        supervisor_position: emp.jobTitle || emp.job_title || emp.position_ar || emp.position || ''
      });
      showToast(t(`تم ملء بيانات المشرف تلقائياً للموظف: ${emp.name || emp.full_name_ar}`, 'Auto-filled supervisor details successfully!'));
    } else {
      setSupervisorForm(prev => ({ ...prev, badge_no: val }));
    }
  };

  // Auto-fill Exception Form on Badge Change
  const handleExceptionBadgeChange = (val: string) => {
    const emp = findEmployeeByBadge(val);
    if (emp) {
      setExceptionForm(prev => ({
        ...prev,
        badge_no: emp.badgeNo || emp.badge_no || emp.employeeId || emp.employee_id || val,
        employee_code: emp.employeeId || emp.employee_id || emp.waid || emp.badgeNo || emp.badge_no || '',
        office_name: emp.branch || emp.branch_en || emp.location || emp.location_ar || '',
        job_title: emp.jobTitle || emp.job_title || emp.position_ar || emp.position || '',
        loan_officer_name: emp.full_name_ar || emp.name || '',
        name_en: emp.full_name_en || '',
        job_title_en: emp.position_en || emp.jobTitle || '',
        system_id: emp.employeeId || emp.employee_id || emp.waid || ''
      }));
      showToast(t(`تم ملء بيانات الاستثناء تلقائياً للموظف: ${emp.name || emp.full_name_ar}`, 'Auto-filled exception employee details successfully!'));
    } else {
      setExceptionForm(prev => ({ ...prev, badge_no: val }));
    }
  };

  // Auto-fill HOD Form on Badge Change
  const handleHodBadgeChange = (val: string) => {
    const emp = findEmployeeByBadge(val);
    if (emp) {
      setHodForm({
        badge_no: emp.badgeNo || emp.badge_no || emp.employeeId || emp.employee_id || val,
        office_name: emp.branch_en || emp.branchEn || emp.branch || emp.location_en || emp.location || '',
        hod_name: emp.full_name_en || emp.fullNameEn || emp.name || emp.full_name_ar || '',
        hod_position: emp.position_en || emp.positionEn || emp.jobTitle || emp.job_title || emp.position || ''
      });
      showToast(t(`تم ملء بيانات رئيس القسم تلقائياً: ${emp.full_name_en || emp.name || emp.full_name_ar}`, 'Auto-filled HOD details successfully!'));
    } else {
      setHodForm(prev => ({ ...prev, badge_no: val }));
    }
  };

  // Auto-fill MG Form on Badge Change
  const handleMgBadgeChange = (val: string) => {
    const emp = findEmployeeByBadge(val);
    if (emp) {
      setMgForm(prev => ({
        ...prev,
        badge_no: emp.badgeNo || emp.badge_no || emp.employeeId || emp.employee_id || val,
        mg_name: language === 'en'
          ? (emp.full_name_en || emp.fullNameEn || emp.name || emp.full_name_ar || '')
          : (emp.full_name_ar || emp.name || emp.full_name_en || ''),
        mg_position: emp.jobTitle || emp.job_title || emp.position_en || emp.position_ar || emp.position || 'General Manager'
      }));
      showToast(t(`تم ملء بيانات المدير العام تلقائياً: ${emp.name || emp.full_name_ar}`, 'Auto-filled General Manager details successfully!'));
    } else {
      setMgForm(prev => ({ ...prev, badge_no: val }));
    }
  };

  // Save General Manager (MG)
  const handleSaveMg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mgForm.badge_no.trim() || !mgForm.mg_name.trim()) {
      showToast(t('يرجى إدخال رقم الباج واسم المدير العام', 'Badge number and MG name are required'), 'error');
      return;
    }
    try {
      const url = editingMg ? `/api/mgs/${editingMg.id}` : '/api/mgs';
      const method = editingMg ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mgForm)
      });
      if (!res.ok) throw new Error('Failed to save MG');
      showToast(
        editingMg
          ? t('تم تحديث بيانات المدير العام والأقسام التابعة له بنجاح', 'General Manager & departments updated successfully')
          : t('تمت إضافة المدير العام والأقسام التابعة له بنجاح', 'General Manager added successfully')
      );
      setIsMgModalOpen(false);
      setEditingMg(null);
      setCustomDeptInput('');
      fetchData();
    } catch (err: any) {
      showToast(err.message || t('فشل حفظ بيانات المدير العام', 'Failed to save General Manager'), 'error');
    }
  };

  // Open Rotation Modal
  const openRotationModal = (mode: 'matrix' | 'swap' = 'matrix') => {
    const map: Record<string, string> = {};
    allDepartments.forEach(dept => {
      const owner = mgs.find(m => (m.departments || []).some(d => d.toLowerCase() === dept.toLowerCase()));
      map[dept] = owner?.id ? String(owner.id) : '';
    });
    setRotationDeptMap(map);
    setSwapMgA(mgs[0]?.id ? String(mgs[0].id) : '');
    setSwapMgB(mgs[1]?.id ? String(mgs[1].id) : '');
    setRotationMode(mode);
    setIsRotationModalOpen(true);
  };

  // Execute Swap between two MGs
  const handleSwapMgs = async () => {
    if (!swapMgA || !swapMgB || swapMgA === swapMgB) {
      showToast(t('يرجى اختيار مديرين عامين مختلفين للتبادل', 'Please select two different General Managers to swap'), 'error');
      return;
    }
    setIsRotating(true);
    try {
      const res = await fetch('/api/mgs/rotate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'swap', mgIdA: Number(swapMgA), mgIdB: Number(swapMgB) })
      });
      if (!res.ok) throw new Error('Swap failed');
      showToast(t('تم تبادل الأقسام بين المديرين العامين بسلاسة بنجاح', 'Departments swapped smoothly between General Managers!'));
      setIsRotationModalOpen(false);
      fetchData();
    } catch (err: any) {
      showToast(err.message || t('فشل تنفيذ التبادل', 'Failed to swap departments'), 'error');
    } finally {
      setIsRotating(false);
    }
  };

  // Save Rotation Matrix (reassigning departments across MGs in one batch)
  const handleSaveRotationMatrix = async () => {
    setIsRotating(true);
    try {
      const grouped: Record<string, string[]> = {};
      mgs.forEach(m => {
        if (m.id != null) grouped[String(m.id)] = [];
      });
      Object.entries(rotationDeptMap).forEach(([dept, mgId]) => {
        const key = String(mgId || '');
        if (key && grouped[key]) {
          grouped[key].push(dept);
        }
      });
      const assignments = Object.entries(grouped).map(([mgId, departments]) => ({
        mgId: Number(mgId),
        departments
      }));
      const res = await fetch('/api/mgs/rotate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'assign', assignments })
      });
      if (!res.ok) throw new Error('Rotation save failed');
      showToast(t('تم حفظ تدوير الأقسام بين المدراء العامين بنجاح', 'Department rotation saved successfully!'));
      setIsRotationModalOpen(false);
      fetchData();
    } catch (err: any) {
      showToast(err.message || t('فشل حفظ التدوير', 'Failed to save rotation'), 'error');
    } finally {
      setIsRotating(false);
    }
  };

  // Save Supervisor (Add / Edit)
  const handleSaveSupervisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supervisorForm.badge_no.trim() || !supervisorForm.supervisor_name.trim()) {
      showToast(t('يرجى إدخال رقم الباج واسم المشرف المباشر', 'Badge number and supervisor name are required'), 'error');
      return;
    }

    try {
      const url = editingSupervisor ? `/api/direct-supervisors/${editingSupervisor.id}` : '/api/direct-supervisors';
      const method = editingSupervisor ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supervisorForm)
      });

      if (!res.ok) throw new Error('Failed to save');

      showToast(
        editingSupervisor
          ? t('تم تحديث بيانات المشرف المباشر بنجاح', 'Direct supervisor updated successfully')
          : t('تمت إضافة المشرف المباشر بنجاح', 'Direct supervisor added successfully')
      );
      setIsSupervisorModalOpen(false);
      setEditingSupervisor(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message || t('فشل حفظ البيانات', 'Failed to save data'), 'error');
    }
  };

  // Save Exception (Add / Edit)
  const handleSaveException = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exceptionForm.badge_no.trim()) {
      showToast(t('يرجى إدخال رقم الباج (Badge No)', 'Badge number is required'), 'error');
      return;
    }

    try {
      const url = editingException ? `/api/attendance-exceptions/${editingException.id}` : '/api/attendance-exceptions';
      const method = editingException ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(exceptionForm)
      });

      if (!res.ok) throw new Error('Failed to save');

      showToast(
        editingException
          ? t('تم تحديث استثناء الدوام بنجاح', 'Attendance exception updated successfully')
          : t('تمت إضافة استثناء الدوام بنجاح', 'Attendance exception added successfully')
      );
      setIsExceptionModalOpen(false);
      setEditingException(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message || t('فشل حفظ البيانات', 'Failed to save data'), 'error');
    }
  };

  // Save HOD (Add / Edit)
  const handleSaveHod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hodForm.badge_no.trim() || !hodForm.hod_name.trim()) {
      showToast(t('يرجى إدخال رقم الباج واسم الـ HOD', 'Badge number and HOD name are required'), 'error');
      return;
    }

    try {
      const url = editingHod ? `/api/department-heads/${editingHod.id}` : '/api/department-heads';
      const method = editingHod ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hodForm)
      });

      if (!res.ok) throw new Error('Failed to save');

      showToast(
        editingHod
          ? t('تم تحديث بيانات الـ HOD بنجاح', 'HOD updated successfully')
          : t('تمت إضافة الـ HOD بنجاح', 'HOD added successfully')
      );
      setIsHodModalOpen(false);
      setEditingHod(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message || t('فشل حفظ البيانات', 'Failed to save data'), 'error');
    }
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deleteConfirmation) return;
    try {
      let endpoint = '';
      if (deleteConfirmation.type === 'supervisor') endpoint = `/api/direct-supervisors/${deleteConfirmation.id}`;
      else if (deleteConfirmation.type === 'exception') endpoint = `/api/attendance-exceptions/${deleteConfirmation.id}`;
      else if (deleteConfirmation.type === 'hod') endpoint = `/api/department-heads/${deleteConfirmation.id}`;
      else if (deleteConfirmation.type === 'mg') endpoint = `/api/mgs/${deleteConfirmation.id}`;

      const res = await fetch(endpoint, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');

      showToast(t('تم الحذف بنجاح', 'Record deleted successfully'));
      setDeleteConfirmation(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message || t('فشل الحذف', 'Delete failed'), 'error');
    }
  };

  // Filtered lists
  const filteredSupervisors = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return supervisors.filter(s =>
      (s.supervisor_name || '').toLowerCase().includes(q) ||
      (s.supervisor_position || '').toLowerCase().includes(q) ||
      (s.badge_no || '').toLowerCase().includes(q)
    );
  }, [supervisors, searchTerm]);

  const filteredExceptions = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return exceptions.filter(exc => {
      const matchSearch =
        (exc.badge_no || '').toLowerCase().includes(q) ||
        (exc.employee_code || '').toLowerCase().includes(q) ||
        (exc.office_name || '').toLowerCase().includes(q) ||
        (exc.loan_officer_name || '').toLowerCase().includes(q) ||
        (exc.name_en || '').toLowerCase().includes(q) ||
        (exc.job_title || '').toLowerCase().includes(q) ||
        (exc.reason || '').toLowerCase().includes(q) ||
        (exc.timesheet_rule || '').toLowerCase().includes(q) ||
        (exc.exception_code || '').toLowerCase().includes(q) ||
        (exc.exception_category || '').toLowerCase().includes(q) ||
        (exc.approved_by || '').toLowerCase().includes(q);

      const matchOffice = officeFilter === 'All' || String(exc.office_name || '').trim() === officeFilter;
      const matchCategory = exceptionCategoryFilter === 'All' || String(exc.exception_category || '').trim() === exceptionCategoryFilter;
      return matchSearch && matchOffice && matchCategory;
    });
  }, [exceptions, searchTerm, officeFilter, exceptionCategoryFilter]);

  const filteredHods = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return hods.filter(h => {
      const matchSearch =
        (h.badge_no || '').toLowerCase().includes(q) ||
        (h.office_name || '').toLowerCase().includes(q) ||
        (h.hod_name || '').toLowerCase().includes(q) ||
        (h.hod_position || '').toLowerCase().includes(q);

      const matchOffice = officeFilter === 'All' || h.office_name === officeFilter;
      return matchSearch && matchOffice;
    });
  }, [hods, searchTerm, officeFilter]);

  const filteredMgs = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return mgs.filter(m =>
      (m.badge_no || '').toLowerCase().includes(q) ||
      (m.mg_name || '').toLowerCase().includes(q) ||
      (m.mg_position || '').toLowerCase().includes(q) ||
      (m.departments || []).some(d => d.toLowerCase().includes(q))
    );
  }, [mgs, searchTerm]);

  // Convert any Arabic/mixed department name to its clean English name for MGs screen
  const toEnglishDepartment = (raw: string): string => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    // If already clean English (no Arabic chars), return as-is
    if (!/[\u0600-\u06FF]/.test(trimmed)) return trimmed;

    const normKey = normalizeArDeptKey(trimmed);
    // 1. Check official departments registry from DB
    const matched = officialDepartments.find(d => {
      const kAr = normalizeArDeptKey(d.name_ar || d.name || '');
      const kEn = normalizeArDeptKey(d.name_en || '');
      return (kAr && kAr === normKey) || (kEn && kEn === normKey);
    });
    if (matched?.name_en && !/[\u0600-\u06FF]/.test(matched.name_en)) {
      return String(matched.name_en).trim();
    }

    // 2. Check explicit Arabic -> English department map
    if (EXTRA_DEPT_EN_MAP[trimmed]) return EXTRA_DEPT_EN_MAP[trimmed];
    if (EXTRA_DEPT_EN_MAP[normKey]) return EXTRA_DEPT_EN_MAP[normKey];

    // 3. Fallback to orgDictionary
    const dictEn = getDepartmentName(trimmed, 'en');
    if (dictEn && !/[\u0600-\u06FF]/.test(dictEn)) return dictEn.trim();
    return trimmed;
  };

  // All unique English departments across official registry, employees, and MGs
  const allDepartments = useMemo(() => {
    const byLower = new Map<string, string>();
    const addDept = (raw: any) => {
      const en = toEnglishDepartment(String(raw || ''));
      if (!en) return;
      const key = en.toLowerCase();
      if (!byLower.has(key)) byLower.set(key, en);
    };

    officialDepartments.forEach(d => addDept(d.name_en || d.name_ar || d.name));
    employees.forEach(emp => addDept(emp.departmentEn || emp.department_en || emp.department || emp.department_ar));
    mgs.forEach(m => (m.departments || []).forEach(d => addDept(d)));
    mgForm.departments.forEach(d => addDept(d));

    return Array.from(byLower.values()).sort((a, b) => a.localeCompare(b));
  }, [officialDepartments, employees, mgs, mgForm.departments]);

  // Unique Offices for filtering — strictly derived from the currently active tab so filter labels match table rows 1-to-1
  const uniqueOffices = useMemo(() => {
    const set = new Set<string>();
    if (activeTab === 'exceptions') {
      exceptions.forEach(e => {
        const v = String(e.office_name || '').trim();
        if (v) set.add(v);
      });
    } else if (activeTab === 'hods') {
      hods.forEach(h => {
        const v = String(h.office_name || '').trim();
        if (v) set.add(v);
      });
    } else {
      employees.forEach(emp => {
        const b = String(emp.branch || emp.branch_en || '').trim();
        if (b) set.add(b);
      });
    }
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [activeTab, exceptions, hods, employees]);

  const formatExceptionCategory = (rawCat?: string) => {
    const clean = String(rawCat || '').trim();
    if (!clean) return t('تصنيف عام', 'General');
    const found = EXCEPTION_CATEGORIES.find(c => c.ar === clean || c.en.toLowerCase() === clean.toLowerCase());
    if (!found) return clean;
    return language === 'ar' ? found.ar : found.en;
  };

  // Export Table to Excel
  const exportToExcel = (type: 'supervisors' | 'exceptions' | 'hods' | 'mgs') => {
    const wb = XLSX.utils.book_new();
    if (type === 'supervisors') {
      const data = filteredSupervisors.map(s => ({
        'Badge No': s.badge_no,
        'Direct supervisor Name': s.supervisor_name,
        'Direct supervisor position name': s.supervisor_position
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Direct Supervisors');
      XLSX.writeFile(wb, 'direct_supervisors.xlsx');
    } else if (type === 'exceptions') {
      const data = filteredExceptions.map(e => ({
        'رمز الاستثناء / Code': e.exception_code || '',
        'التصنيف الرئيسي / Category': e.exception_category || '',
        'Badge No': e.badge_no,
        'Employee Code': e.employee_code || '',
        'نوع الاستثناء / Type':
          e.exception_type === 'permanent'
            ? 'دائمي (Permanent)'
            : e.exception_type === 'temporary'
            ? 'مؤقت بفترة (Temporary)'
            : 'جزئي (Partial)',
        'الأثر بالتايمشيت / Effect': e.effect_mode ? (EFFECT_MODE_LABELS[e.effect_mode]?.ar || e.effect_mode) : '',
        'المكتب / Office': e.office_name,
        'العنوان الوظيفي / Job Title': e.job_title,
        'اسم الموظف / Employee Name': e.loan_officer_name,
        'أيام الحضور المطلوبة / Days': e.required_days || '',
        'تخفيض يومي (ساعة) / Reduction': e.daily_reduction_hours || 0,
        'وقت الحضور الى المكتب': e.arrival_time,
        'من تاريخ / From': e.effective_from || '',
        'إلى تاريخ / To': e.effective_to || '',
        'جهة الاعتماد / Approved By': e.approved_by || '',
        'أسباب الاستثناء / Reason': e.reason,
        'القاعدة لنظام تايم شيت': e.timesheet_rule,
        'الاسم (EN)': e.name_en,
        'العنوان الوظيفي (EN)': e.job_title_en,
        'رقم الهوية المعرف بالنظام': e.system_id
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Attendance Exceptions');
      XLSX.writeFile(wb, 'attendance_exceptions.xlsx');
    } else if (type === 'hods') {
      const data = filteredHods.map(h => ({
        'Badge No': h.badge_no,
        'Office Name': h.office_name,
        'HOD Name': h.hod_name,
        'HOD Position': h.hod_position
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'HODs');
      XLSX.writeFile(wb, 'department_heads_hods.xlsx');
    } else if (type === 'mgs') {
      const data = filteredMgs.map(m => ({
        'Badge No': m.badge_no,
        'MG Name': m.mg_name,
        'MG Position': m.mg_position,
        'Supervised Departments': (m.departments || []).join(', '),
        'Notes': m.notes || ''
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'MGs');
      XLSX.writeFile(wb, 'general_managers_mgs.xlsx');
    }
  };

  return (
    <div className={`p-4 sm:p-6 space-y-6 min-h-screen ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md text-xs sm:text-sm font-medium animate-in fade-in slide-in-from-top-4 duration-200 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-600 text-white border border-emerald-400/40'
              : 'bg-rose-600 text-white border border-rose-400/40'
          }`}
        >
          {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header Banner - High contrast & crisp in both Light & Dark modes */}
      <div
        className={`rounded-2xl p-6 border relative overflow-hidden transition-colors ${
          isDark
            ? 'bg-[#0f172a] border-slate-800 shadow-xl'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
        style={{
          backgroundColor: isDark ? '#0f172a' : '#ffffff',
          color: isDark ? '#f8fafc' : '#0f172a'
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider border ${
                  isDark
                    ? 'bg-teal-500/20 text-teal-300 border-teal-500/30'
                    : 'bg-teal-100 text-teal-900 border-teal-300'
                }`}
                style={{
                  backgroundColor: isDark ? 'rgba(20, 184, 166, 0.2)' : '#ccfbf1',
                  color: isDark ? '#5eead4' : '#0f766e',
                  borderColor: isDark ? 'rgba(20, 184, 166, 0.4)' : '#5eead4'
                }}
              >
                {t('إدارة الموارد البشرية والدوام', 'HR & Attendance Management')}
              </span>
              {onBackToDirectory && (
                <button
                  type="button"
                  onClick={onBackToDirectory}
                  className={`flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
                    isDark ? 'text-slate-400 hover:text-teal-300' : 'text-slate-600 hover:text-teal-800'
                  }`}
                  style={{ color: isDark ? '#94a3b8' : '#475569' }}
                >
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                  <span>{t('العودة إلى دليل الموظفين', 'Back to Employee Directory')}</span>
                </button>
              )}
            </div>
            <h1
              className={`text-xl sm:text-2xl font-black tracking-tight ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
              style={{ color: isDark ? '#ffffff' : '#0f172a' }}
            >
              {t('جداول المشرفين المباشرين، الاستثناءات، ورؤساء الأقسام (HODs)', 'Direct Supervisors, Exceptions & HODs Management')}
            </h1>
            <p
              className={`text-xs sm:text-sm mt-1 max-w-2xl font-medium leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}
              style={{ color: isDark ? '#cbd5e1' : '#334155' }}
            >
              {t(
                'صفحة مركزية موحدة تتيح إضافة وتعديل وحذف المشرفين المباشرين، استثناءات سياسة الدوام والتايمشيت، ورؤساء الأقسام، مع ميزة التعبئة التلقائية الذكية عبر رقم الباج (Badge No).',
                'Centralized management for Direct Supervisors, Timesheet Exceptions, and HODs with smart auto-fill from Badge No.'
              )}
            </p>
          </div>

          {/* Quick Counter Cards */}
          <div className="flex items-center gap-3">
            {/* Card 1: Supervisors */}
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center gap-3 ${
                isDark ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-50 border-slate-200 shadow-xs'
              }`}
              style={{
                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                borderColor: isDark ? '#334155' : '#e2e8f0'
              }}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-100 text-teal-800'
                }`}
                style={{
                  backgroundColor: isDark ? 'rgba(20, 184, 166, 0.2)' : '#ccfbf1',
                  color: isDark ? '#5eead4' : '#0f766e'
                }}
              >
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <p
                  className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                  style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                >
                  {t('المشرفين المباشرين', 'Supervisors')}
                </p>
                <p
                  className={`text-lg font-black ${isDark ? 'text-teal-300' : 'text-teal-800'}`}
                  style={{ color: isDark ? '#5eead4' : '#0f766e' }}
                >
                  {supervisors.length}
                </p>
              </div>
            </div>

            {/* Card 2: Exceptions */}
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center gap-3 ${
                isDark ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-50 border-slate-200 shadow-xs'
              }`}
              style={{
                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                borderColor: isDark ? '#334155' : '#e2e8f0'
              }}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-800'
                }`}
                style={{
                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.2)' : '#fef3c7',
                  color: isDark ? '#fcd34d' : '#b45309'
                }}
              >
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p
                  className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                  style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                >
                  {t('استثناءات الدوام', 'Exceptions')}
                </p>
                <p
                  className={`text-lg font-black ${isDark ? 'text-amber-300' : 'text-amber-800'}`}
                  style={{ color: isDark ? '#fcd34d' : '#b45309' }}
                >
                  {exceptions.length}
                </p>
              </div>
            </div>

            {/* Card 3: HODs */}
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center gap-3 ${
                isDark ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-50 border-slate-200 shadow-xs'
              }`}
              style={{
                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                borderColor: isDark ? '#334155' : '#e2e8f0'
              }}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-800'
                }`}
                style={{
                  backgroundColor: isDark ? 'rgba(99, 102, 241, 0.2)' : '#e0e7ff',
                  color: isDark ? '#a5b4fc' : '#4338ca'
                }}
              >
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <p
                  className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                  style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                >
                  {t('رؤساء الأقسام HODs', 'HODs')}
                </p>
                <p
                  className={`text-lg font-black ${isDark ? 'text-indigo-300' : 'text-indigo-800'}`}
                  style={{ color: isDark ? '#a5b4fc' : '#4338ca' }}
                >
                  {hods.length}
                </p>
              </div>
            </div>

            {/* Card 4: MGs */}
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center gap-3 ${
                isDark ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-50 border-slate-200 shadow-xs'
              }`}
              style={{
                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                borderColor: isDark ? '#334155' : '#e2e8f0'
              }}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-800'
                }`}
                style={{
                  backgroundColor: isDark ? 'rgba(168, 85, 247, 0.2)' : '#f3e8ff',
                  color: isDark ? '#d8b4fe' : '#7e22ce'
                }}
              >
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <p
                  className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                  style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                >
                  {t('المدراء العامون MGs', 'MGs')}
                </p>
                <p
                  className={`text-lg font-black ${isDark ? 'text-purple-300' : 'text-purple-800'}`}
                  style={{ color: isDark ? '#d8b4fe' : '#7e22ce' }}
                >
                  {mgs.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Main Tabs Nav with strong contrast and clear text */}
        <div className={`flex items-center gap-2.5 mt-6 border-t pt-4 overflow-x-auto ${
          isDark ? 'border-slate-800' : 'border-slate-200'
        }`}>
          {/* Tab 1 Button */}
          <button
            type="button"
            onClick={() => setActiveTab('supervisors')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 shrink-0 cursor-pointer ${
              activeTab === 'supervisors'
                ? 'bg-teal-700 text-white shadow-lg shadow-teal-700/30 ring-2 ring-teal-600'
                : isDark
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300'
            }`}
            style={{
              backgroundColor: activeTab === 'supervisors' ? '#0f766e' : (isDark ? '#1e293b' : '#f1f5f9'),
              color: activeTab === 'supervisors' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a'),
              borderColor: activeTab === 'supervisors' ? '#0d9488' : (isDark ? '#334155' : '#cbd5e1')
            }}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span style={{ color: activeTab === 'supervisors' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a') }}>
              {t('1. جدول المشرفين المباشرين', '1. Direct Supervisors')}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-black ${
                activeTab === 'supervisors'
                  ? 'bg-white text-teal-900'
                  : isDark
                  ? 'bg-slate-700 text-slate-200'
                  : 'bg-slate-200 text-slate-900 border border-slate-300'
              }`}
              style={{
                backgroundColor: activeTab === 'supervisors' ? '#ffffff' : (isDark ? '#334155' : '#e2e8f0'),
                color: activeTab === 'supervisors' ? '#0f766e' : (isDark ? '#f1f5f9' : '#0f172a')
              }}
            >
              {supervisors.length}
            </span>
          </button>

          {/* Tab 2 Button */}
          <button
            type="button"
            onClick={() => setActiveTab('exceptions')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 shrink-0 cursor-pointer ${
              activeTab === 'exceptions'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30 ring-2 ring-amber-500'
                : isDark
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300'
            }`}
            style={{
              backgroundColor: activeTab === 'exceptions' ? '#d97706' : (isDark ? '#1e293b' : '#f1f5f9'),
              color: activeTab === 'exceptions' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a'),
              borderColor: activeTab === 'exceptions' ? '#b45309' : (isDark ? '#334155' : '#cbd5e1')
            }}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span style={{ color: activeTab === 'exceptions' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a') }}>
              {t('2. جدول الاستثناءات (الدوام والتايمشيت)', '2. Attendance Exceptions')}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-black ${
                activeTab === 'exceptions'
                  ? 'bg-white text-amber-900'
                  : isDark
                  ? 'bg-slate-700 text-slate-200'
                  : 'bg-slate-200 text-slate-900 border border-slate-300'
              }`}
              style={{
                backgroundColor: activeTab === 'exceptions' ? '#ffffff' : (isDark ? '#334155' : '#e2e8f0'),
                color: activeTab === 'exceptions' ? '#b45309' : (isDark ? '#f1f5f9' : '#0f172a')
              }}
            >
              {exceptions.length}
            </span>
          </button>

          {/* Tab 3 Button */}
          <button
            type="button"
            onClick={() => setActiveTab('hods')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 shrink-0 cursor-pointer ${
              activeTab === 'hods'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-500'
                : isDark
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300'
            }`}
            style={{
              backgroundColor: activeTab === 'hods' ? '#4f46e5' : (isDark ? '#1e293b' : '#f1f5f9'),
              color: activeTab === 'hods' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a'),
              borderColor: activeTab === 'hods' ? '#4338ca' : (isDark ? '#334155' : '#cbd5e1')
            }}
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span style={{ color: activeTab === 'hods' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a') }}>
              {t('3. جدول الـ HODs (رؤساء الأقسام)', '3. HODs (Heads of Depts)')}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-black ${
                activeTab === 'hods'
                  ? 'bg-white text-indigo-900'
                  : isDark
                  ? 'bg-slate-700 text-slate-200'
                  : 'bg-slate-200 text-slate-900 border border-slate-300'
              }`}
              style={{
                backgroundColor: activeTab === 'hods' ? '#ffffff' : (isDark ? '#334155' : '#e2e8f0'),
                color: activeTab === 'hods' ? '#4338ca' : (isDark ? '#f1f5f9' : '#0f172a')
              }}
            >
              {hods.length}
            </span>
          </button>

          {/* Tab 4 Button: MGs */}
          <button
            type="button"
            onClick={() => setActiveTab('mgs')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 shrink-0 cursor-pointer ${
              activeTab === 'mgs'
                ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30 ring-2 ring-purple-500'
                : isDark
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300'
            }`}
            style={{
              backgroundColor: activeTab === 'mgs' ? '#7c3aed' : (isDark ? '#1e293b' : '#f1f5f9'),
              color: activeTab === 'mgs' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a'),
              borderColor: activeTab === 'mgs' ? '#6d28d9' : (isDark ? '#334155' : '#cbd5e1')
            }}
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            <span style={{ color: activeTab === 'mgs' ? '#ffffff' : (isDark ? '#e2e8f0' : '#0f172a') }}>
              {t('4. MGs (المدراء العامون)', '4. MGs')}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-black ${
                activeTab === 'mgs'
                  ? 'bg-white text-purple-900'
                  : isDark
                  ? 'bg-slate-700 text-slate-200'
                  : 'bg-slate-200 text-slate-900 border border-slate-300'
              }`}
              style={{
                backgroundColor: activeTab === 'mgs' ? '#ffffff' : (isDark ? '#334155' : '#e2e8f0'),
                color: activeTab === 'mgs' ? '#7c3aed' : (isDark ? '#f1f5f9' : '#0f172a')
              }}
            >
              {mgs.length}
            </span>
          </button>
        </div>
      </div>

      {/* Action Bar (Search, Office Filter, Add Button, Export) */}
      <div className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3 rtl:right-3 rtl:left-auto text-slate-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder={t('البحث بالاسم، رقم الباج (Badge No)، العنوان أو المكتب...', 'Search by name, Badge No, title, or office...')}
              className={`w-full rounded-xl pl-3 pr-9 py-2 text-xs sm:text-sm border font-medium transition-all ${
                isDark
                  ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-teal-500'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-500 focus:border-teal-600 focus:bg-white'
              }`}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute top-1/2 -translate-y-1/2 left-3 rtl:left-3 rtl:right-auto text-slate-400 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Office Filter for Exceptions & HODs */}
          {(activeTab === 'exceptions' || activeTab === 'hods') && (
            <div className="flex items-center gap-1.5 min-w-[160px]">
              <Filter className="w-4 h-4 text-slate-500" />
              <select
                value={officeFilter}
                onChange={e => setOfficeFilter(e.target.value)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              >
                {uniqueOffices.map(off => (
                  <option key={off} value={off}>
                    {off === 'All' ? t('جميع المكاتب والفروع', 'All Offices & Branches') : off}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Exception Category Filter (EX-01..EX-23 Main Categories) */}
          {activeTab === 'exceptions' && (
            <div className="flex items-center gap-1.5 min-w-[170px]">
              <select
                value={exceptionCategoryFilter}
                onChange={e => setExceptionCategoryFilter(e.target.value)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              >
                <option value="All">{t('جميع تصنيفات الاستثناءات', 'All Exception Categories')}</option>
                {EXCEPTION_CATEGORIES.map(cat => (
                  <option key={cat.ar} value={cat.ar}>
                    {language === 'ar' ? cat.ar : cat.en}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Refresh Button */}
          <button
            onClick={fetchData}
            disabled={isLoading}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              isDark ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-800'
            }`}
            title={t('تحديث البيانات', 'Refresh data')}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-teal-600' : ''}`} />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Export to Excel */}
          <button
            onClick={() => exportToExcel(activeTab)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              isDark
                ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-emerald-400'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t('تصدير إكسل', 'Export Excel')}</span>
          </button>

          {/* Add New Record Button */}
          {activeTab === 'supervisors' && (
            <button
              onClick={() => {
                setEditingSupervisor(null);
                setSupervisorForm({ badge_no: '', supervisor_name: '', supervisor_position: '' });
                setIsSupervisorModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-teal-700 hover:bg-teal-800 text-white shadow-md shadow-teal-700/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('إضافة مشرف مباشر', 'Add Supervisor')}</span>
            </button>
          )}

          {activeTab === 'exceptions' && (
            <button
              onClick={() => {
                setEditingException(null);
                setExceptionForm(resetEmptyExceptionForm());
                setIsExceptionModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('إضافة استثناء دوام', 'Add Exception')}</span>
            </button>
          )}

          {activeTab === 'hods' && (
            <button
              onClick={() => {
                setEditingHod(null);
                setHodForm({ badge_no: '', office_name: '', hod_name: '', hod_position: '' });
                setIsHodModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('إضافة رئيس قسم (HOD)', 'Add HOD')}</span>
            </button>
          )}

          {activeTab === 'mgs' && (
            <>
              <button
                type="button"
                onClick={() => openRotationModal('matrix')}
                disabled={mgs.length === 0}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                  mgs.length === 0
                    ? 'opacity-45 cursor-not-allowed bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                    : isDark
                    ? 'bg-purple-500/20 border-purple-500/40 text-purple-200 hover:bg-purple-500/30 cursor-pointer'
                    : 'bg-purple-50 border-purple-300 text-purple-900 hover:bg-purple-100 cursor-pointer'
                }`}
                title={t('تدوير الأقسام بين المدراء العامين بسلاسة', 'Rotate or swap supervised departments between General Managers')}
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>{t('تدوير الأقسام (Rotation)', 'Rotate Departments')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingMg(null);
                  setMgForm({ badge_no: '', mg_name: '', mg_position: 'General Manager', departments: [], notes: '' });
                  setCustomDeptInput('');
                  setIsMgModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-600/25 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('إضافة مدير عام (MG)', 'Add MG')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: Direct Supervisors Table */}
      {activeTab === 'supervisors' && (
        <div className={`rounded-2xl border overflow-hidden shadow-sm ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-right rtl:text-right ltr:text-left text-xs">
              <thead className={`border-b font-bold whitespace-nowrap ${
                isDark ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-800 border-slate-300'
              }`}>
                <tr>
                  <th className="py-3.5 px-4">#</th>
                  <th className="py-3.5 px-4">Badge No</th>
                  <th className="py-3.5 px-4">Direct supervisor Name</th>
                  <th className="py-3.5 px-4">Direct supervisor position name</th>
                  <th className="py-3.5 px-4 text-center">{t('الإجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600" />
                      <span>{t('جاري تحميل بيانات المشرفين المباشرين...', 'Loading direct supervisors...')}</span>
                    </td>
                  </tr>
                ) : filteredSupervisors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      <UserCheck className="w-8 h-8 mx-auto mb-2 opacity-50 text-teal-600" />
                      <p className={`font-bold text-sm ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        {t('لا توجد بيانات مشرفين مباشرين مسجلة', 'No direct supervisors found')}
                      </p>
                      <p className={`text-xs mt-1 font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {t('اضغط على "إضافة مشرف مباشر" وسيقوم النظام بتعبئة الاسم والمنصب تلقائياً عند إدخال رقم الباج.', 'Click "Add Supervisor" to add. Entering Badge No auto-fills details.')}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredSupervisors.map((s, idx) => (
                    <tr
                      key={s.id || idx}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-1 rounded-md text-xs font-mono font-bold border ${
                          isDark ? 'bg-teal-500/20 text-teal-300 border-teal-500/30' : 'bg-teal-50 text-teal-800 border-teal-200'
                        }`}>
                          {s.badge_no}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold flex items-center gap-2">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          isDark ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-100 text-teal-800'
                        }`}>
                          {s.supervisor_name.charAt(0)}
                        </div>
                        <span className={isDark ? 'text-slate-100' : 'text-slate-900'}>{s.supervisor_name}</span>
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {s.supervisor_position || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSupervisor(s);
                              setSupervisorForm({
                                badge_no: s.badge_no,
                                supervisor_name: s.supervisor_name,
                                supervisor_position: s.supervisor_position
                              });
                              setIsSupervisorModalOpen(true);
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(14, 165, 233, 0.2)' : '#e0f2fe',
                              borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : '#7dd3fc',
                              color: isDark ? '#38bdf8' : '#0369a1'
                            }}
                            title={t('تعديل المشرف المباشر', 'Edit Direct Supervisor')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (s.id) {
                                setDeleteConfirmation({
                                  isOpen: true,
                                  type: 'supervisor',
                                  id: s.id,
                                  title: `${s.supervisor_name} (${s.badge_no})`
                                });
                              }
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(244, 63, 94, 0.2)' : '#ffe4e6',
                              borderColor: isDark ? 'rgba(251, 113, 133, 0.4)' : '#fca5a5',
                              color: isDark ? '#fb7185' : '#be123c'
                            }}
                            title={t('حذف المشرف المباشر', 'Delete Direct Supervisor')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Attendance Exceptions Table */}
      {activeTab === 'exceptions' && (
        <div className={`rounded-2xl border overflow-hidden shadow-sm ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-right rtl:text-right ltr:text-left text-xs">
              <thead className={`border-b font-bold whitespace-nowrap ${
                isDark ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-800 border-slate-300'
              }`}>
                <tr>
                  <th className="py-3.5 px-3">#</th>
                  <th className="py-3.5 px-3">Badge No</th>
                  <th className="py-3.5 px-3">{t('رمز وتصنيف الاستثناء', 'Code & Category')}</th>
                  <th className="py-3.5 px-3">{t('النوع والأثر بالتايمشيت', 'Type & Timesheet Effect')}</th>
                  <th className="py-3.5 px-3">{t('المكتب', 'Office')}</th>
                  <th className="py-3.5 px-3">{t('اسم الموظف والمنصب', 'Employee & Title')}</th>
                  <th className="py-3.5 px-3">{t('الجدول / الأيام / الساعات', 'Schedule / Days / Hours')}</th>
                  <th className="py-3.5 px-3">{t('فترة السريان', 'Effective Period')}</th>
                  <th className="py-3.5 px-3">{t('السبب والاعتماد', 'Reason & Approval')}</th>
                  <th className="py-3.5 px-3">{t('القاعدة لنظام تايم شيت', 'Timesheet Rule')}</th>
                  <th className="py-3.5 px-3 text-center">{t('الإجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {isLoading ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-500 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                      <span>{t('جاري تحميل جدول الاستثناءات...', 'Loading attendance exceptions...')}</span>
                    </td>
                  </tr>
                ) : filteredExceptions.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-500">
                      <Clock className="w-8 h-8 mx-auto mb-2 opacity-50 text-amber-600" />
                      <p className={`font-bold text-sm ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        {t('جدول الاستثناءات فارغ ومجهز للإدخال', 'Attendance exceptions table is empty and ready for data entry')}
                      </p>
                      <p className={`text-xs mt-1 max-w-lg mx-auto font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {t(
                          'يشمل جميع العناوين الوظيفية (المدراء العامون GMs، مسؤولو القروض، وأي موظف آخر) مع دعم الاستثناء الجزئي لساعات الدوام والاستثناء الدائمي (دوام كامل دائماً).',
                          'Supports all job titles (GMs, Loan Officers, and any other role) with both Partial Hours and Permanent Full Attendance exceptions.'
                        )}
                      </p>
                      <button
                        onClick={() => {
                          setEditingException(null);
                          setExceptionForm(resetEmptyExceptionForm());
                          setIsExceptionModalOpen(true);
                        }}
                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-md cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t('إضافة أول استثناء دوام', 'Add First Exception')}</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredExceptions.map((exc, idx) => (
                    <tr
                      key={exc.id || idx}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          <span className={`px-2 py-0.5 rounded-md text-xs font-mono font-bold border w-fit ${
                            isDark ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}>
                            {exc.badge_no}
                          </span>
                          {exc.system_id && (
                            <span className="text-[10px] font-mono text-slate-400 truncate max-w-[110px]" title={exc.system_id}>
                              {exc.system_id}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-black border w-fit ${
                            isDark ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                          }`}>
                            {exc.exception_code || 'EX-—'}
                          </span>
                          <span className={`text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                            {formatExceptionCategory(exc.exception_category)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          {exc.exception_type === 'permanent' ? (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border w-fit whitespace-nowrap ${
                              isDark ? 'bg-purple-500/20 text-purple-200 border-purple-500/40' : 'bg-purple-50 text-purple-900 border-purple-300'
                            }`}>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{t('دائمي', 'Permanent')}</span>
                            </span>
                          ) : exc.exception_type === 'temporary' ? (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border w-fit whitespace-nowrap ${
                              isDark ? 'bg-sky-500/20 text-sky-200 border-sky-500/40' : 'bg-sky-50 text-sky-900 border-sky-300'
                            }`}>
                              <Clock className="w-3 h-3" />
                              <span>{t('مؤقت بفترة', 'Temporary')}</span>
                            </span>
                          ) : (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border w-fit whitespace-nowrap ${
                              isDark ? 'bg-amber-500/20 text-amber-200 border-amber-500/40' : 'bg-amber-50 text-amber-900 border-amber-300'
                            }`}>
                              <Clock className="w-3 h-3" />
                              <span>{t('جزئي', 'Partial')}</span>
                            </span>
                          )}
                          {exc.effect_mode && EFFECT_MODE_LABELS[exc.effect_mode] && (
                            <span className={`text-[10px] font-medium max-w-[165px] truncate ${isDark ? 'text-teal-300' : 'text-teal-700'}`} title={language === 'ar' ? EFFECT_MODE_LABELS[exc.effect_mode].ar : EFFECT_MODE_LABELS[exc.effect_mode].en}>
                              {language === 'ar' ? EFFECT_MODE_LABELS[exc.effect_mode].ar : EFFECT_MODE_LABELS[exc.effect_mode].en}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`py-2.5 px-3 font-semibold whitespace-nowrap ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{exc.office_name || '—'}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className={`font-bold text-xs ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{exc.loan_officer_name || '—'}</div>
                        {exc.name_en && <div className={`text-[10px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{exc.name_en}</div>}
                        <div className={`text-[10px] font-semibold mt-0.5 ${isDark ? 'text-amber-300/80' : 'text-amber-700'}`}>{exc.job_title || exc.job_title_en || ''}</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[180px]">
                        <div className={`truncate font-semibold text-xs ${isDark ? 'text-amber-300' : 'text-amber-700'}`} title={exc.arrival_time}>
                          {exc.arrival_time || '—'}
                        </div>
                        {exc.required_days && (
                          <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300 mt-0.5 truncate" title={exc.required_days}>
                            {t('الأيام:', 'Days:')} {exc.required_days}
                          </div>
                        )}
                        {Number(exc.daily_reduction_hours || 0) > 0 && (
                          <div className="text-[10px] font-bold text-pink-600 dark:text-pink-300 mt-0.5">
                            -{exc.daily_reduction_hours} {t('ساعة/يوم', 'hr/day')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[10px]">
                        {exc.effective_from || exc.effective_to ? (
                          <div className={isDark ? 'text-sky-300' : 'text-sky-800'}>
                            <div>{exc.effective_from || '—'}</div>
                            <div className="opacity-75">→ {exc.effective_to || t('مفتوح', 'Open')}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">{t('مفتوح / دائم', 'Open')}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 max-w-[180px]">
                        <div className={`truncate font-medium text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`} title={exc.reason}>
                          {exc.reason || '—'}
                        </div>
                        {exc.approved_by && (
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold truncate mt-0.5">
                            ✓ {exc.approved_by}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 max-w-[190px]">
                        <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border block truncate ${
                          isDark ? 'bg-slate-800 text-teal-300 border-slate-700' : 'bg-teal-50 text-teal-800 border-teal-200'
                        }`} title={exc.timesheet_rule}>
                          {exc.timesheet_rule || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingException(exc);
                              setExceptionForm({
                                badge_no: exc.badge_no,
                                employee_code: exc.employee_code || '',
                                office_name: exc.office_name || '',
                                job_title: exc.job_title || '',
                                loan_officer_name: exc.loan_officer_name || '',
                                arrival_time: exc.arrival_time || '',
                                reason: exc.reason || '',
                                timesheet_rule: exc.timesheet_rule || '',
                                name_en: exc.name_en || '',
                                job_title_en: exc.job_title_en || '',
                                system_id: exc.system_id || '',
                                notes: exc.notes || '',
                                is_active: exc.is_active ? 1 : 0,
                                exception_type: (exc.exception_type || 'partial') as ExceptionDurationType,
                                exception_code: exc.exception_code || '',
                                exception_category: exc.exception_category || '',
                                effect_mode: (exc.effect_mode || (exc.exception_type === 'permanent' ? 'full_exempt' : 'diff_as_outside_office')) as ExceptionEffectMode,
                                required_days: exc.required_days || '',
                                daily_reduction_hours: Number(exc.daily_reduction_hours || 0),
                                effective_from: exc.effective_from || '',
                                effective_to: exc.effective_to || '',
                                approved_by: exc.approved_by || ''
                              });
                              setIsExceptionModalOpen(true);
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(14, 165, 233, 0.2)' : '#e0f2fe',
                              borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : '#7dd3fc',
                              color: isDark ? '#38bdf8' : '#0369a1'
                            }}
                            title={t('تعديل استثناء الدوام', 'Edit Attendance Exception')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (exc.id) {
                                setDeleteConfirmation({
                                  isOpen: true,
                                  type: 'exception',
                                  id: exc.id,
                                  title: `${exc.loan_officer_name || exc.badge_no} (${exc.office_name})`
                                });
                              }
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(244, 63, 94, 0.2)' : '#ffe4e6',
                              borderColor: isDark ? 'rgba(251, 113, 133, 0.4)' : '#fca5a5',
                              color: isDark ? '#fb7185' : '#be123c'
                            }}
                            title={t('حذف استثناء الدوام', 'Delete Attendance Exception')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: HODs Table */}
      {activeTab === 'hods' && (
        <div className={`rounded-2xl border overflow-hidden shadow-sm ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-right rtl:text-right ltr:text-left text-xs">
              <thead className={`border-b font-bold whitespace-nowrap ${
                isDark ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-800 border-slate-300'
              }`}>
                <tr>
                  <th className="py-3.5 px-4">#</th>
                  <th className="py-3.5 px-4">Badge No</th>
                  <th className="py-3.5 px-4">Office Name</th>
                  <th className="py-3.5 px-4">HOD Name</th>
                  <th className="py-3.5 px-4">HOD Position</th>
                  <th className="py-3.5 px-4 text-center">{t('الإجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                      <span>{t('جاري تحميل جدول الـ HODs...', 'Loading HODs...')}</span>
                    </td>
                  </tr>
                ) : filteredHods.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <Building2 className="w-8 h-8 mx-auto mb-2 opacity-50 text-indigo-600" />
                      <p className={`font-bold text-sm ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        {t('لا توجد سجلات لرؤساء الأقسام (HODs)', 'No HOD records found')}
                      </p>
                      <p className={`text-xs mt-1 font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {t('اضغط على "إضافة رئيس قسم" لإضافة رئيس قسم جديد مع التعبئة التلقائية عند إدخال رقم الباج.', 'Click "Add HOD" to register a department head.')}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredHods.map((h, idx) => (
                    <tr
                      key={h.id || idx}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-1 rounded-md text-xs font-mono font-bold border ${
                          isDark ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        }`}>
                          {h.badge_no}
                        </span>
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{h.office_name || '—'}</td>
                      <td className="py-3.5 px-4 font-bold flex items-center gap-2">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-800'
                        }`}>
                          {h.hod_name.charAt(0)}
                        </div>
                        <span className={isDark ? 'text-slate-100' : 'text-slate-900'}>{h.hod_name}</span>
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{h.hod_position || '—'}</td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingHod(h);
                              setHodForm({
                                badge_no: h.badge_no,
                                office_name: h.office_name,
                                hod_name: h.hod_name,
                                hod_position: h.hod_position
                              });
                              setIsHodModalOpen(true);
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(14, 165, 233, 0.2)' : '#e0f2fe',
                              borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : '#7dd3fc',
                              color: isDark ? '#38bdf8' : '#0369a1'
                            }}
                            title={t('تعديل رئيس القسم', 'Edit HOD')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (h.id) {
                                setDeleteConfirmation({
                                  isOpen: true,
                                  type: 'hod',
                                  id: h.id,
                                  title: `${h.hod_name} (${h.office_name})`
                                });
                              }
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(244, 63, 94, 0.2)' : '#ffe4e6',
                              borderColor: isDark ? 'rgba(251, 113, 133, 0.4)' : '#fca5a5',
                              color: isDark ? '#fb7185' : '#be123c'
                            }}
                            title={t('حذف رئيس القسم', 'Delete HOD')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: MGs (General Managers) Table */}
      {activeTab === 'mgs' && (
        <div className={`rounded-2xl border overflow-hidden shadow-sm ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-right rtl:text-right ltr:text-left text-xs">
              <thead className={`border-b font-bold whitespace-nowrap ${
                isDark ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-800 border-slate-300'
              }`}>
                <tr>
                  <th className="py-3.5 px-4 w-12">#</th>
                  <th className="py-3.5 px-4">{t('رقم الباج', 'Badge No')}</th>
                  <th className="py-3.5 px-4">{t('اسم المدير العام', 'MG Name')}</th>
                  <th className="py-3.5 px-4">{t('المنصب الوظيفي', 'MG Position')}</th>
                  <th className="py-3.5 px-4">{t('الأقسام التابعة (Supervised Departments)', 'Supervised Departments')}</th>
                  <th className="py-3.5 px-4 text-center">{t('الإجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-purple-600" />
                      <span>{t('جاري تحميل قائمة المدراء العامين...', 'Loading General Managers (MGs)...')}</span>
                    </td>
                  </tr>
                ) : filteredMgs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <Briefcase className="w-8 h-8 mx-auto mb-2 opacity-50 text-purple-600" />
                      <p className={`font-bold text-sm ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        {t('لا يوجد مدراء عامون مسجلون حالياً', 'No General Managers (MGs) found')}
                      </p>
                      <p className={`text-xs mt-1 font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {t('اضغط على "إضافة مدير عام (MG)" لإضافة مدير عام وتعيين الأقسام التابعة لإشرافه.', 'Click "Add MG" to register a General Manager and assign supervised departments.')}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredMgs.map((mg, idx) => (
                    <tr
                      key={mg.id || idx}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-1 rounded-md text-xs font-mono font-bold border ${
                          isDark ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' : 'bg-purple-50 text-purple-800 border-purple-200'
                        }`}>
                          {mg.badge_no}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold">
                        <div className="flex items-center gap-2">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            isDark ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-800'
                          }`}>
                            {(mg.mg_name || 'M').charAt(0)}
                          </div>
                          <span className={isDark ? 'text-slate-100' : 'text-slate-900'}>{mg.mg_name}</span>
                        </div>
                      </td>
                      <td className={`py-3.5 px-4 font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {mg.mg_position || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        {mg.departments && mg.departments.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {mg.departments.map(dept => (
                              <span
                                key={dept}
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  isDark
                                    ? 'bg-purple-500/15 text-purple-200 border-purple-500/30'
                                    : 'bg-purple-50 text-purple-900 border-purple-200'
                                }`}
                              >
                                <Building2 className="w-3 h-3 opacity-75" />
                                <span>{toEnglishDepartment(dept)}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">
                            {t('لا توجد أقسام معينة', 'No departments assigned')}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMg(mg);
                              setMgForm({
                                badge_no: mg.badge_no,
                                mg_name: mg.mg_name,
                                mg_position: mg.mg_position || '',
                                departments: Array.isArray(mg.departments) ? [...mg.departments] : [],
                                notes: mg.notes || ''
                              });
                              setCustomDeptInput('');
                              setIsMgModalOpen(true);
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(14, 165, 233, 0.2)' : '#e0f2fe',
                              borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : '#7dd3fc',
                              color: isDark ? '#38bdf8' : '#0369a1'
                            }}
                            title={t('تعديل المدير العام والأقسام', 'Edit MG & Departments')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (mg.id) {
                                setDeleteConfirmation({
                                  isOpen: true,
                                  type: 'mg',
                                  id: mg.id,
                                  title: `${mg.mg_name} (${mg.badge_no})`
                                });
                              }
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs border hover:scale-105 active:scale-95"
                            style={{
                              backgroundColor: isDark ? 'rgba(244, 63, 94, 0.2)' : '#ffe4e6',
                              borderColor: isDark ? 'rgba(251, 113, 133, 0.4)' : '#fca5a5',
                              color: isDark ? '#fb7185' : '#be123c'
                            }}
                            title={t('حذف المدير العام', 'Delete MG')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ────────────────── MODALS ────────────────── */}

      {/* 1. Modal: Add/Edit Direct Supervisor */}
      {isSupervisorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
            isDark ? 'bg-[#0f172a] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Header: fixed */}
            <div className={`shrink-0 flex items-center justify-between p-4 sm:p-5 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-100 text-teal-800'
                }`}>
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">
                    {editingSupervisor
                      ? t('تعديل المشرف المباشر', 'Edit Direct Supervisor')
                      : t('إضافة مشرف مباشر جديد', 'Add New Direct Supervisor')}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {t('أدخل رقم الباج ليتم جلب الاسم والمنصب تلقائياً', 'Enter Badge No to auto-fill name & position')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSupervisorModalOpen(false)}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupervisor} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 profile-scrollbar">
                {/* Badge No with Auto-complete list */}
                <div>
                  <label className="block text-xs font-bold mb-1 flex items-center justify-between">
                    <span>Badge No (رقم الباج) *</span>
                    <span className={`text-[11px] font-bold flex items-center gap-1 ${isDark ? 'text-teal-400' : 'text-teal-700'}`}>
                      <Sparkles className="w-3 h-3" />
                      {t('تعبئة تلقائية ذكية', 'Smart Auto-Fill')}
                    </span>
                  </label>
                  <input
                    type="text"
                    list="employees-badge-list"
                    value={supervisorForm.badge_no}
                    onChange={e => handleSupervisorBadgeChange(e.target.value)}
                    placeholder="e.g. V132 or Wehda-LO-V647"
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-mono font-bold ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                    required
                  />
                </div>

                {/* Direct Supervisor Name */}
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Direct supervisor Name (اسم المشرف المباشر) *
                  </label>
                  <input
                    type="text"
                    value={supervisorForm.supervisor_name}
                    onChange={e => setSupervisorForm(prev => ({ ...prev, supervisor_name: e.target.value }))}
                    placeholder={t('اسم المشرف الكامل', 'Full Supervisor Name')}
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                    required
                  />
                </div>

                {/* Direct supervisor position name */}
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Direct supervisor position name (العنوان الوظيفي للمشرف) *
                  </label>
                  <input
                    type="text"
                    value={supervisorForm.supervisor_position}
                    onChange={e => setSupervisorForm(prev => ({ ...prev, supervisor_position: e.target.value }))}
                    placeholder="e.g. Credit Manager, Branch Manager, Loan Supervisor"
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                    required
                  />
                </div>
              </div>

              {/* Footer: fixed */}
              <div className={`shrink-0 flex items-center justify-end gap-2.5 p-4 border-t ${
                isDark ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
              }`}>
                <button
                  type="button"
                  onClick={() => setIsSupervisorModalOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t('إلغاء', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-teal-700 hover:bg-teal-800 text-white shadow-md cursor-pointer transition-all hover:scale-102 active:scale-98"
                >
                  {editingSupervisor ? t('حفظ التعديلات', 'Save Changes') : t('إضافة المشرف', 'Add Supervisor')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal: Add/Edit Attendance Exception */}
      {isExceptionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
            isDark ? 'bg-[#0f172a] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Header: fixed at top */}
            <div className={`shrink-0 flex items-center justify-between p-4 sm:p-5 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-800'
                }`}>
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">
                    {editingException
                      ? t('تعديل استثناء الدوام والتايمشيت', 'Edit Attendance Exception')
                      : t('إضافة استثناء دوام جديد', 'Add New Attendance Exception')}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {t('يخضع كود التايمشيت للاستثناءات المسجلة في هذا الجدول تلقائياً', 'Timesheet code will apply exception rules defined here')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExceptionModalOpen(false)}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveException} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              {/* Scrollable Form Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 profile-scrollbar">
                {/* 1. Unified Official Exception Catalog Selector (EX-01 to EX-23) */}
                <div className={`p-3.5 rounded-xl border space-y-3 ${
                  isDark ? 'bg-slate-800/60 border-amber-500/30' : 'bg-amber-50/70 border-amber-200'
                }`}>
                  <div>
                    <label className="block text-xs font-extrabold mb-1.5 flex items-center justify-between">
                      <span>{t('القائمة الموحدة لأسباب وأنواع الاستثناءات (EX-01 → EX-23)', 'Unified Exception Code & Reason (EX-01 → EX-23)')}</span>
                      <span className={`text-[10px] font-bold ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                        {t('يضبط التصنيف والقاعدة تلقائياً', 'Auto-configures rule & effect')}
                      </span>
                    </label>
                    <select
                      value={exceptionForm.exception_code}
                      onChange={e => handleSelectExceptionCode(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                        isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-amber-300 text-slate-900'
                      }`}
                    >
                      <option value="">{t('-- اختر رمز الاستثناء المعتمد (EX-01 إلى EX-23) --', '-- Select Official Exception Code (EX-01 to EX-23) --')}</option>
                      {EXCEPTION_CATEGORIES.map(cat => (
                        <optgroup key={cat.ar} label={language === 'ar' ? cat.ar : `${cat.ar} (${cat.en})`}>
                          {ATTENDANCE_EXCEPTION_CATALOG.filter(c => c.categoryAr === cat.ar).map(item => (
                            <option key={item.code} value={item.code}>
                              {item.code} — {language === 'ar' ? item.titleAr : `${item.titleAr} (${item.titleEn})`}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {/* Duration Type (Partial / Permanent / Temporary) & Timesheet Effect Mode */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {t('صفة الاستثناء (المدة)', 'Exception Duration Type')}
                      </label>
                      <select
                        value={exceptionForm.exception_type}
                        onChange={e => {
                          const nextType = e.target.value as ExceptionDurationType;
                          setExceptionForm(prev => ({
                            ...prev,
                            exception_type: nextType,
                            effect_mode: nextType === 'permanent' ? 'full_exempt' : prev.effect_mode
                          }));
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      >
                        <option value="partial">{t('جزئي — أيام أو ساعات محددة (Partial)', 'Partial — Specific Days / Hours')}</option>
                        <option value="permanent">{t('دائمي — إعفاء كامل من البصمة (Permanent)', 'Permanent — Full Biometric Exemption')}</option>
                        <option value="temporary">{t('مؤقت بفترة سريان — رضاعة / أمومة / شهر محدد (Temporary)', 'Temporary — Date-Bound Period')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {t('الأثر الفعلي على التايمشيت والخصومات', 'Timesheet & Deduction Effect')}
                      </label>
                      <select
                        value={exceptionForm.effect_mode}
                        onChange={e => setExceptionForm(prev => ({ ...prev, effect_mode: e.target.value as ExceptionEffectMode }))}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      >
                        {(Object.keys(EFFECT_MODE_LABELS) as ExceptionEffectMode[]).map(mode => (
                          <option key={mode} value={mode}>
                            {language === 'ar' ? EFFECT_MODE_LABELS[mode].ar : EFFECT_MODE_LABELS[mode].en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Weekly Required Days Picker + Daily Reduction Hours + Validity Window */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {t('أيام الحضور المطلوبة أسبوعياً (اختياري)', 'Required Weekly Attendance Days (Optional)')}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {EXCEPTION_WEEKDAYS.map(day => {
                          const selected = String(exceptionForm.required_days || '')
                            .split(',')
                            .map(s => s.trim())
                            .includes(day.key);
                          return (
                            <button
                              key={day.key}
                              type="button"
                              onClick={() => toggleExceptionWeekday(day.key)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                selected
                                  ? 'bg-teal-600 border-teal-500 text-white shadow-xs'
                                  : isDark
                                  ? 'bg-slate-900 border-slate-700 text-slate-300 hover:border-teal-500/50'
                                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {language === 'ar' ? day.labelAr : day.labelEn}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {t('ساعات التخفيض اليومي (للرضاعة / الساعات المخفضة)', 'Daily Reduction Hours (Lactation / Reduced)')}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="4"
                        value={exceptionForm.daily_reduction_hours}
                        onChange={e => setExceptionForm(prev => ({ ...prev, daily_reduction_hours: Number(e.target.value) || 0 }))}
                        placeholder="0 (أو 1 لساعة الرضاعة)"
                        className={`w-full px-3 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Effective Validity Dates & Approving Authority */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">{t('ساري من تاريخ (اختياري)', 'Effective From')}</label>
                      <input
                        type="date"
                        value={exceptionForm.effective_from}
                        onChange={e => setExceptionForm(prev => ({ ...prev, effective_from: e.target.value }))}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-mono border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">{t('ساري إلى تاريخ (اختياري)', 'Effective To')}</label>
                      <input
                        type="date"
                        value={exceptionForm.effective_to}
                        onChange={e => setExceptionForm(prev => ({ ...prev, effective_to: e.target.value }))}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-mono border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">{t('جهة الاعتماد / الموافقة', 'Approved By')}</label>
                      <input
                        type="text"
                        value={exceptionForm.approved_by}
                        onChange={e => setExceptionForm(prev => ({ ...prev, approved_by: e.target.value }))}
                        placeholder={t('مثال: مدير HR / المدير العام', 'e.g. HR Manager / GM')}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-xs border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Badge No with Auto-complete */}
                  <div>
                    <label className="block text-xs font-bold mb-1 flex items-center justify-between">
                      <span>Badge No (رقم الباج) *</span>
                      <span className={`text-[11px] font-bold flex items-center gap-1 ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                        <Sparkles className="w-3 h-3" />
                        {t('سحب البيانات تلقائياً', 'Auto-fills')}
                      </span>
                    </label>
                    <input
                      type="text"
                      list="employees-badge-list"
                      value={exceptionForm.badge_no}
                      onChange={e => handleExceptionBadgeChange(e.target.value)}
                      placeholder="e.g. 10000001 or V134"
                      className={`w-full px-3.5 py-2 rounded-xl text-sm border font-mono font-bold ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                      required
                    />
                  </div>

                  {/* Employee Code / كود الموظف لنظام الحضور */}
                  <div>
                    <label className="block text-xs font-bold mb-1 flex items-center justify-between">
                      <span>Employee Code (كود الموظف بنظام الحضور)</span>
                      <span className={`text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {t('للربط مع التايمشيت', 'For Timesheet Link')}
                      </span>
                    </label>
                    <input
                      type="text"
                      value={exceptionForm.employee_code}
                      onChange={e => setExceptionForm(prev => ({ ...prev, employee_code: e.target.value }))}
                      placeholder="e.g. V152 or V647"
                      className={`w-full px-3.5 py-2 rounded-xl text-sm border font-mono font-bold ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {/* Office Name / المكتب */}
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('المكتب (Office Name)', 'Office Name')}</label>
                    <input
                      type="text"
                      value={exceptionForm.office_name}
                      onChange={e => setExceptionForm(prev => ({ ...prev, office_name: e.target.value }))}
                      placeholder="e.g. المنصور, الوحدة, الناصرية, الحلة"
                      className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {/* Employee Name (Arabic) */}
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('اسم الموظف (العربي)', 'Employee Name (Arabic)')}</label>
                    <input
                      type="text"
                      value={exceptionForm.loan_officer_name}
                      onChange={e => setExceptionForm(prev => ({ ...prev, loan_officer_name: e.target.value }))}
                      placeholder={t('الاسم الكامل للموظف بالعربية', 'Full Employee Name (Arabic)')}
                      className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {/* Name EN */}
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('الاسم بالإنكليزية (Name EN)', 'Employee Name (English)')}</label>
                    <input
                      type="text"
                      value={exceptionForm.name_en}
                      onChange={e => setExceptionForm(prev => ({ ...prev, name_en: e.target.value }))}
                      placeholder="e.g. Hussam Sabah Ghadab"
                      className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {/* Job Title / العنوان الوظيفي */}
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('العنوان الوظيفي (Job Title)', 'Job Title')}</label>
                    <input
                      type="text"
                      value={exceptionForm.job_title}
                      onChange={e => setExceptionForm(prev => ({ ...prev, job_title: e.target.value }))}
                      placeholder={t('مثال: مدير عام (GM)، مسؤول قروض، سائق، مدقق...', 'e.g. General Manager (GM), Loan Officer, Driver, Auditor...')}
                      className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {/* System ID / رقم الهوية المعرف بالنظام */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">رقم الهوية المعرف بالنظام (System ID)</label>
                    <input
                      type="text"
                      value={exceptionForm.system_id}
                      onChange={e => setExceptionForm(prev => ({ ...prev, system_id: e.target.value }))}
                      placeholder="e.g. Wehda-LO-V647 or VIT-0002"
                      className={`w-full px-3.5 py-2 rounded-xl text-sm border font-mono font-bold ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                {/* Arrival Time / وقت الحضور الى المكتب */}
                <div>
                  <label className="block text-xs font-bold mb-1">وقت الحضور الى المكتب</label>
                  <input
                    type="text"
                    value={exceptionForm.arrival_time}
                    onChange={e => setExceptionForm(prev => ({ ...prev, arrival_time: e.target.value }))}
                    placeholder="e.g. الصباح دوام كامل - الاثنين والاربعاء حظور كامل / بصمة الدخول الصباحي فقط"
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                {/* Reason / اسباب عدم الحضور في الوقت المحدد */}
                <div>
                  <label className="block text-xs font-bold mb-1">اسباب عدم الحضور في الوقت المحدد</label>
                  <textarea
                    rows={2}
                    value={exceptionForm.reason}
                    onChange={e => setExceptionForm(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="e.g. بعد منزله عن المكتب وباقي ايام الاسبوع صباحا فقط / عمل خارج المكتب..."
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-medium ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                {/* Timesheet Rule / القاعدة لنظام تايم شيت */}
                <div>
                  <label className="block text-xs font-bold mb-1 flex items-center justify-between">
                    <span>القاعدة لنظام تايم شيت (Timesheet Rule)</span>
                    <span className={`text-[11px] font-bold ${isDark ? 'text-teal-400' : 'text-teal-700'}`}>{t('اختر أو اكتب صيغة القاعدة', 'Select preset or type rule')}</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      'يحسب وقت الحضور مع الاجازات و يعتبر الفرق الغير مبرر كله كعمل خارج المكتب',
                      'دوام كامل عمل خارج المكتب - لعدم وجود جهاز البصمة في الفرع',
                      'النظام العادي مع احتساب ساعة يوميا كإجازات أخرى (ساعة رضاعة)',
                      'بصمة الدخول الصباحي فقط - لبعد سكنه خارج بغداد/المحافظة',
                      'اعتماد استمارة الدوام اليدوي',
                      'عدم اعتماد خصومات فقط لهذا الشهر'
                    ].map(rule => (
                      <button
                        key={rule}
                        type="button"
                        onClick={() => setExceptionForm(prev => ({ ...prev, timesheet_rule: rule }))}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                        }`}
                      >
                        {rule.slice(0, 35)}...
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={exceptionForm.timesheet_rule}
                    onChange={e => setExceptionForm(prev => ({ ...prev, timesheet_rule: e.target.value }))}
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              {/* Modal Footer (Fixed at bottom) */}
              <div className={`shrink-0 flex items-center justify-end gap-2.5 p-4 border-t ${
                isDark ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
              }`}>
                <button
                  type="button"
                  onClick={() => setIsExceptionModalOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t('إلغاء', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/30 cursor-pointer transition-all hover:scale-102 active:scale-98"
                >
                  {editingException ? t('حفظ التعديلات', 'Save Changes') : t('إضافة الاستثناء', 'Add Exception')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Modal: Add/Edit HOD */}
      {/* Global Employee Badge Datalist (Always mounted for Supervisors, Exceptions, HODs & MGs — Iraq + Lebanon) */}
      <datalist id="employees-badge-list">
        {allEmployeesForLookup.map((emp, i) => (
          <option key={emp.id || i} value={emp.badgeNo || emp.badge_no || emp.employeeId || emp.employee_id}>
            {emp.isLebanon ? '[Lebanon] ' : ''}{emp.full_name_en || emp.name || emp.full_name_ar} - {emp.position_en || emp.jobTitle || emp.position_ar} ({emp.branch})
          </option>
        ))}
      </datalist>

      {isHodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl ${
            isDark ? 'bg-[#0f172a] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-800'
                }`}>
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">
                    {editingHod
                      ? t('تعديل رئيس القسم (HOD)', 'Edit Head of Department')
                      : t('إضافة رئيس قسم جديد (HOD)', 'Add New Head of Department')}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {t('أدخل رقم الباج لجلب الاسم والفرع والمنصب تلقائياً', 'Enter Badge No to auto-fill details')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsHodModalOpen(false)}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHod} className="mt-5 space-y-4">
              {/* Quick Staff Picker (Iraq & Lebanon Regional Office) */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  {t('اختيار سريع من كادر العراق أو مكتب لبنان', 'Quick Select (Iraq & Lebanon Regional Staff)')}
                </label>
                <select
                  value=""
                  onChange={e => {
                    if (e.target.value) handleHodBadgeChange(e.target.value);
                  }}
                  className={`w-full px-3.5 py-2 rounded-xl text-xs border font-semibold ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="">{t('-- اختر موظفاً من العراق أو مكتب لبنان --', '-- Select Employee from Iraq or Lebanon Office --')}</option>
                  {lebanonEmployees.length > 0 && (
                    <optgroup label={t(`مكتب لبنان الإقليمي (${lebanonEmployees.length})`, `Lebanon Regional Office (${lebanonEmployees.length})`)}>
                      {lebanonEmployees.map((emp, i) => {
                        const code = emp.badgeNo || emp.badge_no || emp.employeeId || emp.employee_id;
                        return (
                          <option key={`leb-${emp.id || i}`} value={code}>
                            [Lebanon] {emp.full_name_en || emp.name} ({code}) - {emp.position_en || emp.jobTitle || ''}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  <optgroup label={t(`كادر العراق (${employees.length})`, `Iraq Staff (${employees.length})`)}>
                    {employees.map((emp, i) => {
                      const code = emp.badgeNo || emp.badge_no || emp.employeeId || emp.employee_id;
                      return (
                        <option key={`irq-${emp.id || i}`} value={code}>
                          {emp.full_name_en || emp.name || emp.full_name_ar} ({code}) - {emp.position_en || emp.jobTitle || ''}
                        </option>
                      );
                    })}
                  </optgroup>
                </select>
              </div>

              {/* Badge No with Auto-complete */}
              <div>
                <label className="block text-xs font-bold mb-1 flex items-center justify-between">
                  <span>Badge No (رقم الباج) *</span>
                  <span className={`text-[11px] font-bold flex items-center gap-1 ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`}>
                    <Sparkles className="w-3 h-3" />
                    {t('تعبئة تلقائية ذكية', 'Smart Auto-Fill')}
                  </span>
                </label>
                <input
                  type="text"
                  list="employees-badge-list"
                  value={hodForm.badge_no}
                  onChange={e => handleHodBadgeChange(e.target.value)}
                  placeholder="e.g. V133"
                  className={`w-full px-3.5 py-2 rounded-xl text-sm border font-mono font-bold ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  required
                />
              </div>

              {/* Office Name */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  Office Name (اسم المكتب / الفرع) *
                </label>
                <input
                  type="text"
                  value={hodForm.office_name}
                  onChange={e => setHodForm(prev => ({ ...prev, office_name: e.target.value }))}
                  placeholder="e.g. المكتب الرئيسي - بغداد, فرع البصرة, فرع أربيل"
                  className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  required
                />
              </div>

              {/* HOD Name */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  HOD Name (اسم رئيس القسم) *
                </label>
                <input
                  type="text"
                  value={hodForm.hod_name}
                  onChange={e => setHodForm(prev => ({ ...prev, hod_name: e.target.value }))}
                  placeholder={t('اسم رئيس القسم الكامل', 'Full HOD Name')}
                  className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  required
                />
              </div>

              {/* HOD Position */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  HOD Position (المنصب الوظيفي للـ HOD) *
                </label>
                <input
                  type="text"
                  value={hodForm.hod_position}
                  onChange={e => setHodForm(prev => ({ ...prev, hod_position: e.target.value }))}
                  placeholder="e.g. Head of Operations, Credit Director, HR Manager"
                  className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  required
                />
              </div>

              <div className={`flex items-center justify-end gap-2 pt-4 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() => setIsHodModalOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t('إلغاء', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md cursor-pointer"
                >
                  {editingHod ? t('حفظ التعديلات', 'Save Changes') : t('إضافة الـ HOD', 'Add HOD')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Modal: Add/Edit General Manager (MG) & Supervised Departments */}
      {isMgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
            isDark ? 'bg-[#0f172a] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`shrink-0 flex items-center justify-between p-4 sm:p-5 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-800'
                }`}>
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">
                    {editingMg
                      ? t('تعديل المدير العام والأقسام التابعة له', 'Edit General Manager (MG) & Departments')
                      : t('إضافة مدير عام جديد (MG)', 'Add New General Manager (MG)')}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {t('أدخل رقم الباج للتعبئة التلقائية ثم اختر الأقسام التابعة لإشراف هذا المدير العام', 'Enter Badge No to auto-fill details, then assign supervised departments')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMgModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMg} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {t('رقم الباج (Badge No) *', 'Badge No *')}
                  </label>
                  <input
                    type="text"
                    value={mgForm.badge_no}
                    onChange={e => handleMgBadgeChange(e.target.value)}
                    placeholder="e.g. 10000001"
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-mono font-bold ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {t('المنصب الوظيفي (MG Position)', 'MG Position')}
                  </label>
                  <input
                    type="text"
                    value={mgForm.mg_position}
                    onChange={e => setMgForm(prev => ({ ...prev, mg_position: e.target.value }))}
                    placeholder="e.g. General Manager, Deputy GM"
                    className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {t('اسم المدير العام (MG Name) *', 'MG Name *')}
                </label>
                <input
                  type="text"
                  value={mgForm.mg_name}
                  onChange={e => setMgForm(prev => ({ ...prev, mg_name: e.target.value }))}
                  placeholder={t('الاسم الكامل للمدير العام', 'Full General Manager Name')}
                  className={`w-full px-3.5 py-2 rounded-xl text-sm border font-semibold ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  required
                />
              </div>

              {/* Department Multi-Select with conflict / rotation awareness */}
              <div className={`p-3.5 rounded-xl border space-y-3 ${
                isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold">
                      {t('الأقسام التابعة لإشرافه (Supervised Departments)', 'Supervised Departments')}
                    </label>
                    <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {t(
                        'اختر الأقسام التابعة لهذا المدير العام. في حال كان القسم تابعاً لمدير عام آخر سيتم نقله تلقائياً عند الحفظ.',
                        'Select departments overseen by this MG. Departments assigned to another MG will seamlessly transfer on save.'
                      )}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-purple-600 text-white shrink-0">
                    {mgForm.departments.length} {t('قسم', 'selected')}
                  </span>
                </div>

                {/* Add custom department inline */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customDeptInput}
                    onChange={e => setCustomDeptInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = customDeptInput.trim();
                        if (val && !mgForm.departments.some(d => d.toLowerCase() === val.toLowerCase())) {
                          setMgForm(prev => ({ ...prev, departments: [...prev.departments, val] }));
                        }
                        setCustomDeptInput('');
                      }
                    }}
                    placeholder={t('إضافة اسم قسم جديد (اختياري) ثم اضغط إضافة...', 'Add custom department name (optional)...')}
                    className={`flex-1 px-3 py-1.5 rounded-lg text-xs border font-medium ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = customDeptInput.trim();
                      if (val && !mgForm.departments.some(d => d.toLowerCase() === val.toLowerCase())) {
                        setMgForm(prev => ({ ...prev, departments: [...prev.departments, val] }));
                      }
                      setCustomDeptInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                  >
                    {t('إضافة قسم', 'Add')}
                  </button>
                </div>

                {/* Interactive Department Chips */}
                <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
                  {allDepartments.length === 0 ? (
                    <p className="text-xs text-slate-400 col-span-2 py-4 text-center">
                      {t('لا توجد أقسام مسجلة بعد، يمكنك إضافة اسم القسم أعلاه.', 'No departments found yet. You can add one above.')}
                    </p>
                  ) : (
                    allDepartments.map(dept => {
                      const isSelected = mgForm.departments.some(d => d.toLowerCase() === dept.toLowerCase());
                      const otherOwner = mgs.find(
                        m => m.id !== editingMg?.id && (m.departments || []).some(d => d.toLowerCase() === dept.toLowerCase())
                      );
                      return (
                        <button
                          key={dept}
                          type="button"
                          onClick={() => {
                            setMgForm(prev => {
                              const exists = prev.departments.some(d => d.toLowerCase() === dept.toLowerCase());
                              return {
                                ...prev,
                                departments: exists
                                  ? prev.departments.filter(d => d.toLowerCase() !== dept.toLowerCase())
                                  : [...prev.departments, dept]
                              };
                            });
                          }}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer text-start ${
                            isSelected
                              ? 'bg-purple-600 text-white border-purple-500 shadow-sm'
                              : isDark
                              ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-purple-500/50'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-purple-400'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{dept}</div>
                            {otherOwner && (
                              <div className={`text-[10px] truncate ${isSelected ? 'text-purple-100' : 'text-amber-600 dark:text-amber-400'}`}>
                                {isSelected
                                  ? t(`سيُنقل من: ${otherOwner.mg_name}`, `Will transfer from: ${otherOwner.mg_name}`)
                                  : t(`حالياً: ${otherOwner.mg_name}`, `Current: ${otherOwner.mg_name}`)}
                              </div>
                            )}
                          </div>
                          <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                            isSelected
                              ? 'bg-white text-purple-700 border-white'
                              : isDark
                              ? 'border-slate-600'
                              : 'border-slate-300'
                          }`}>
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className={`flex items-center justify-end gap-2 pt-4 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() => setIsMgModalOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t('إلغاء', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-md cursor-pointer"
                >
                  {editingMg ? t('حفظ التعديلات', 'Save Changes') : t('إضافة المدير العام', 'Add MG')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Modal: Smooth Department Rotation between General Managers (MGs) */}
      {isRotationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
            isDark ? 'bg-[#0f172a] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`shrink-0 flex items-center justify-between p-4 sm:p-5 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-800'
                }`}>
                  <ArrowLeftRight className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">
                    {t('تدوير الأقسام بين المدراء العامين (MG Rotation)', 'Department Rotation Between General Managers')}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {t('قم بإعادة توزيع الأقسام أو التبادل الكامل بين المدراء العامين بمرونة وسلاسة', 'Smoothly reassign departments or swap full portfolios between General Managers')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRotationModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Rotation Mode Switcher */}
            <div className={`px-5 pt-4 flex items-center gap-2 border-b pb-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setRotationMode('matrix')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  rotationMode === 'matrix'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : isDark
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t('توزيع الأقسام حسب القسم (Rotation Matrix)', 'Reassign by Department')}
              </button>
              <button
                type="button"
                onClick={() => setRotationMode('swap')}
                disabled={mgs.length < 2}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  mgs.length < 2
                    ? 'opacity-45 cursor-not-allowed bg-slate-200 dark:bg-slate-800 text-slate-400'
                    : rotationMode === 'swap'
                    ? 'bg-purple-600 text-white shadow-sm cursor-pointer'
                    : isDark
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer'
                }`}
              >
                {t('تبادل كامل بين مديرين عامين (Quick Swap)', 'Quick Swap Between 2 MGs')}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {rotationMode === 'matrix' ? (
                <>
                  {/* Live summary chips per MG */}
                  <div className="flex flex-wrap gap-2">
                    {mgs.map(m => {
                      const count = Object.values(rotationDeptMap).filter(v => v === String(m.id)).length;
                      return (
                        <div
                          key={m.id}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                            isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-purple-50 border-purple-200 text-purple-900'
                          }`}
                        >
                          <span>{m.mg_name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-purple-600 text-white font-mono text-[11px]">{count}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Department -> MG Dropdown List */}
                  <div className={`rounded-xl border divide-y ${isDark ? 'border-slate-800 divide-slate-800' : 'border-slate-200 divide-slate-200'}`}>
                    {allDepartments.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        {t('لا توجد أقسام متاحة للتدوير', 'No departments available for rotation')}
                      </div>
                    ) : (
                      allDepartments.map(dept => (
                        <div key={dept} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                            <Building2 className="w-4 h-4 text-purple-500 shrink-0" />
                            <span>{dept}</span>
                          </div>
                          <select
                            value={rotationDeptMap[dept] || ''}
                            onChange={e => setRotationDeptMap(prev => ({ ...prev, [dept]: e.target.value }))}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border min-w-[220px] ${
                              isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                            }`}
                          >
                            <option value="">{t('— غير معيّن (Unassigned) —', '— Unassigned —')}</option>
                            {mgs.map(m => (
                              <option key={m.id} value={String(m.id)}>
                                {m.mg_name} ({m.badge_no})
                              </option>
                            ))}
                          </select>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                /* Quick Swap View */
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* MG A */}
                    <div className={`p-4 rounded-xl border space-y-3 ${isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                      <label className="block text-xs font-bold text-purple-600 dark:text-purple-400">
                        {t('المدير العام الأول (MG 1)', 'First General Manager (MG 1)')}
                      </label>
                      <select
                        value={swapMgA}
                        onChange={e => setSwapMgA(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      >
                        {mgs.map(m => (
                          <option key={m.id} value={String(m.id)}>
                            {m.mg_name} ({m.badge_no})
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(mgs.find(m => String(m.id) === swapMgA)?.departments || []).map(d => (
                          <span key={d} className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-600/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                            {d}
                          </span>
                        ))}
                        {(mgs.find(m => String(m.id) === swapMgA)?.departments || []).length === 0 && (
                          <span className="text-xs text-slate-400 italic">{t('لا توجد أقسام حالياً', 'No departments currently')}</span>
                        )}
                      </div>
                    </div>

                    {/* MG B */}
                    <div className={`p-4 rounded-xl border space-y-3 ${isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                      <label className="block text-xs font-bold text-purple-600 dark:text-purple-400">
                        {t('المدير العام الثاني (MG 2)', 'Second General Manager (MG 2)')}
                      </label>
                      <select
                        value={swapMgB}
                        onChange={e => setSwapMgB(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      >
                        {mgs.map(m => (
                          <option key={m.id} value={String(m.id)}>
                            {m.mg_name} ({m.badge_no})
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(mgs.find(m => String(m.id) === swapMgB)?.departments || []).map(d => (
                          <span key={d} className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-600/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                            {d}
                          </span>
                        ))}
                        {(mgs.find(m => String(m.id) === swapMgB)?.departments || []).length === 0 && (
                          <span className="text-xs text-slate-400 italic">{t('لا توجد أقسام حالياً', 'No departments currently')}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className={`shrink-0 flex items-center justify-end gap-2 p-4 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setIsRotationModalOpen(false)}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t('إلغاء', 'Cancel')}
              </button>
              {rotationMode === 'matrix' ? (
                <button
                  type="button"
                  disabled={isRotating}
                  onClick={handleSaveRotationMatrix}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-md cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isRotating ? t('جاري الحفظ...', 'Saving...') : t('حفظ التدوير', 'Save Rotation')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isRotating || !swapMgA || !swapMgB || swapMgA === swapMgB}
                  onClick={handleSwapMgs}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-md cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>{isRotating ? t('جاري التبادل...', 'Swapping...') : t('تبادل الأقسام الآن', 'Swap All Departments')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
            isDark ? 'bg-[#0f172a] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold">{t('تأكيد عملية الحذف', 'Confirm Deletion')}</h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {t('هل أنت متأكد من رغبتك في حذف هذا السجل نهائياً؟', 'Are you sure you want to delete this record?')}
                </p>
              </div>
            </div>

            <div className={`p-3 rounded-xl border mb-5 font-bold text-xs sm:text-sm ${
              isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}>
              {deleteConfirmation.title}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmation(null)}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md cursor-pointer"
              >
                {t('تأكيد الحذف', 'Delete Now')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
