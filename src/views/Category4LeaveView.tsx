import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { leavesApi } from '../components/leaves_attendance/api';
import { filterIraqEmployees, isLebanonEmployee } from '../utils/lebanonHelper';
import {
  AttendanceRecord,
  AttendanceCorrectionRequest,
  BiometricServerSettings,
  CurrentUser,
  DashboardStats,
  EmployeeSchedule,
  Language,
  LeaveBalance,
  LeaveRequest,
  LeaveType,
  PublicHoliday,
  RawAttendanceLog,
} from '../components/leaves_attendance/types';

import { DashboardView } from '../components/leaves_attendance/DashboardView';
import { AttendanceView } from '../components/leaves_attendance/AttendanceView';
import { TimesheetsView } from '../components/leaves_attendance/TimesheetsView';
import { LeaveDirectoryView } from '../components/leaves_attendance/LeaveDirectoryView';
import { MyScheduleView } from '../components/leaves_attendance/MyScheduleView';
import { ManagerApprovalCenter } from '../components/leaves_attendance/ManagerApprovalCenter';
import { BiometricSettingsView } from '../components/leaves_attendance/BiometricSettingsView';
import { EarnedLeavesView } from '../components/leaves_attendance/EarnedLeavesView';
import { LeaveBalanceReportView } from '../components/leaves_attendance/LeaveBalanceReportView';

import { LeaveApplyModal } from '../components/leaves_attendance/LeaveApplyModal';
import { AttendanceCorrectionModal } from '../components/leaves_attendance/AttendanceCorrectionModal';
import { PunchDetailsModal } from '../components/leaves_attendance/PunchDetailsModal';
import { LeaveDetailsModal } from '../components/leaves_attendance/LeaveDetailsModal';
import { DatabaseInspectorModal } from '../components/leaves_attendance/DatabaseInspectorModal';
import { ExportReportModal } from '../components/leaves_attendance/ExportReportModal';

export const Category4LeaveView: React.FC = () => {
  const {
    activeModuleId,
    setActiveModuleId,
    language,
    employees: rawEmployees,
    scopedEmployees,
    appSettings,
    currentUser: appUser,
    currentUserRole
  } = useApp();
  const lang: Language = (language === 'en' ? 'en' : 'ar') as Language;

  // Strictly filter out Lebanon and Terminated/Resigned/Inactive employees from Attendance & Leaves Module
  const employees = useMemo(() => {
    return filterIraqEmployees(rawEmployees || []).filter((e: any) => {
      if (!e || e.isTerminated === true) return false;
      const st = String(e.status || 'Active').trim().toLowerCase();
      return !(st === 'inactive' || st === 'resigned' || st === 'terminated' || st.includes('غير نشط') || st.includes('مستقيل') || st.includes('منته'));
    });
  }, [rawEmployees]);

  const isSuperAdminOrHR =
    currentUserRole === 'Super Admin' ||
    appUser?.role === 'Super Admin' ||
    currentUserRole === 'HR Manager' ||
    appUser?.role === 'HR Manager' ||
    appUser?.username === 'admin' ||
    appUser?.username === 'hrmanager' ||
    appUser?.id === 1 ||
    appUser?.id === '1';

  const isEmployeeRole = !isSuperAdminOrHR && (currentUserRole === 'Employee' || appUser?.role === 'Employee');

  const scopedEmpSet = React.useMemo(() => {
    const list = Array.isArray(scopedEmployees) && scopedEmployees.length > 0 ? scopedEmployees : (appUser ? [appUser] : []);
    const ids = new Set<string>();
    const names = new Set<string>();
    list.forEach(e => {
      if (e.id) ids.add(String(e.id).toLowerCase());
      if (e.employeeId) ids.add(String(e.employeeId).toLowerCase());
      if (e.employee_id) ids.add(String(e.employee_id).toLowerCase());
      if (e.badge_no) ids.add(String(e.badge_no).toLowerCase());
      const nAr = String(e.fullNameAr || e.fullName || e.name || e.name_ar || '').trim().toLowerCase();
      const nEn = String(e.fullNameEn || e.name_en || '').trim().toLowerCase();
      if (nAr) names.add(nAr);
      if (nEn) names.add(nEn);
    });
    return { ids, names };
  }, [scopedEmployees, appUser]);

  const matchesCurrentEmployee = (item: any) => {
    if (isSuperAdminOrHR) return true;
    if (!item) return false;

    const recEmpCode = String(item.employee_number || item.employee_id || item.employeeId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const recId = String(item.id || '').toLowerCase();
    const nameAr = String(item.employee_name_ar || item.name_ar || item.employeeName || '').toLowerCase();
    const nameEn = String(item.employee_name_en || item.name_en || '').toLowerCase();

    for (const id of scopedEmpSet.ids) {
      const cleanId = id.replace(/[^a-z0-9]/g, '');
      if (cleanId && recEmpCode && (cleanId === recEmpCode || cleanId.includes(recEmpCode) || recEmpCode.includes(cleanId))) return true;
      if (id && recId && id === recId) return true;
    }

    for (const name of scopedEmpSet.names) {
      if (name.length > 2 && (nameAr.includes(name) || name.includes(nameAr) || nameEn.includes(name) || name.includes(nameEn))) return true;
    }

    return false;
  };

  // Data state
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<LeaveRequest[]>([]);
  const [pendingCorrections, setPendingCorrections] = useState<AttendanceCorrectionRequest[]>([]);
  const [schedule, setSchedule] = useState<EmployeeSchedule | null>(null);
  const [publicHolidays, setPublicHolidays] = useState<PublicHoliday[]>([]);
  const [biometricSettings, setBiometricSettings] = useState<BiometricServerSettings | null>(null);
  const [rawLogs, setRawLogs] = useState<RawAttendanceLog[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);

  // UI Modals state
  const [isApplyLeaveOpen, setIsApplyLeaveOpen] = useState(false);
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);
  const [selectedRecordForCorrection, setSelectedRecordForCorrection] = useState<AttendanceRecord | null>(null);
  const [selectedRecordForPunches, setSelectedRecordForPunches] = useState<AttendanceRecord | null>(null);
  const [selectedLeaveDetails, setSelectedLeaveDetails] = useState<LeaveRequest | null>(null);
  const [isDbInspectorOpen, setIsDbInspectorOpen] = useState(false);
  const [isExportReportOpen, setIsExportReportOpen] = useState(false);

  // Syncing & Loading state
  const [isSyncing, setIsSyncing] = useState(false);
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [leaveToastMsg, setLeaveToastMsg] = useState<string | null>(null);
  const [periodType, setPeriodType] = useState<'daily' | 'weekly' | 'monthly'>('monthly');

  // Initial load
  const loadData = async () => {
    try {
      if (employees && employees.length > 0) {
        leavesApi.syncWithAppEmployees(employees, appSettings);
      }

      const userRes = await leavesApi.getCurrentUser();
      if (userRes.data) setCurrentUser(userRes.data);

      const statsRes = await leavesApi.getDashboardStats();
      if (statsRes.data) setStats(statsRes.data);

      const attRes = await leavesApi.getAttendanceRecords();
      if (attRes.data) {
        const filtered = (isEmployeeRole ? attRes.data.filter(matchesCurrentEmployee) : attRes.data).filter(r => !isLebanonEmployee(r));
        setAttendanceRecords(filtered);
      }

      const reqsRes = await leavesApi.getLeaveRequests();
      if (reqsRes.data) {
        const filteredReqs = (isEmployeeRole ? reqsRes.data.filter(matchesCurrentEmployee) : reqsRes.data).filter(r => !isLebanonEmployee(r));
        setLeaveRequests(filteredReqs);
      }

      const pLeavesRes = await leavesApi.getPendingLeaves();
      if (pLeavesRes.data) {
        const filteredP = (isEmployeeRole ? pLeavesRes.data.filter(matchesCurrentEmployee) : pLeavesRes.data).filter(r => !isLebanonEmployee(r));
        setPendingLeaves(filteredP);
      }

      const pCorrRes = await leavesApi.getPendingCorrections();
      if (pCorrRes.data) setPendingCorrections(pCorrRes.data);

      const schedRes = await leavesApi.getMySchedule();
      if (schedRes.data) setSchedule(schedRes.data);

      const holRes = await leavesApi.getPublicHolidays();
      if (holRes.data) setPublicHolidays(holRes.data);

      const bioRes = await leavesApi.getBiometricSettings();
      if (bioRes.data) setBiometricSettings(bioRes.data);

      const rawRes = await leavesApi.getRawAttendanceLogs();
      if (rawRes.data) {
        const filteredRaw = isEmployeeRole ? rawRes.data.filter(matchesCurrentEmployee) : rawRes.data;
        setRawLogs(filteredRaw);
      }

      const balRes = await leavesApi.getLeaveBalances();
      if (balRes.data) {
        setLeaveBalances(balRes.data);
      }

      const typesRes = await leavesApi.getLeaveTypes();
      if (typesRes.data) {
        setLeaveTypes(typesRes.data);
      }
    } catch (e) {
      console.error('Failed to load leave data:', e);
    }
  };

  useEffect(() => {
    loadData();
  }, [employees, appSettings, currentUserRole, appUser]);

  // Sync action
  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      await leavesApi.triggerBiometricSync();
      await loadData();
    } finally {
      setIsSyncing(false);
    }
  };

  // Reprocess action
  const handleReprocess = async () => {
    setIsReprocessing(true);
    try {
      await leavesApi.reprocessAttendance();
      await loadData();
    } finally {
      setIsReprocessing(false);
    }
  };

  // Submit Leave Request
  const handleSubmitLeave = async (data: any) => {
    const payload = {
      ...data,
      employee_id: appUser?.employeeId || (appUser as any)?.badgeNo || appUser?.id || data.employee_id,
      employeeName: appUser?.name || appUser?.fullNameAr || '',
    };
    await leavesApi.submitLeaveRequest(payload);
    setIsApplyLeaveOpen(false);
    setLeaveToastMsg(
      lang === 'ar'
        ? 'تم إرسال طلب الإجازة بنجاح إلى المشرف المباشر للموافقة.'
        : 'Leave request sent successfully to your direct supervisor for approval.'
    );
    setTimeout(() => setLeaveToastMsg(null), 5000);
    loadData().catch(() => {});
  };

  // Submit Attendance Correction
  const handleSubmitCorrection = async (data: any) => {
    await leavesApi.submitAttendanceCorrection(data);
    await loadData();
    setIsCorrectionOpen(false);
  };

  // Manager Actions
  const handleManagerAction = async (payload: any) => {
    await leavesApi.takeManagerAction(payload);
    await loadData();
  };

  // Save Biometric Settings
  const handleSaveSettings = async (settings: Partial<BiometricServerSettings>) => {
    await leavesApi.updateBiometricSettings(settings);
    await loadData();
  };

  // Test Connection
  const handleTestConnection = async (params: any) => {
    const res = await leavesApi.testBiometricConnection(params);
    return res.data;
  };

  // Simulate Punch
  const handleSimulatePunch = async (employeeId: number, punchType: string, verifyMode: string) => {
    await leavesApi.simulatePunch({ employee_id: employeeId, punch_type: punchType, verify_mode: verifyMode });
    await loadData();
  };

  if (!currentUser || !stats) {
    return (
      <div className="flex items-center justify-center p-12 text-teal-500">
        <span className="material-symbols-outlined text-4xl animate-spin">sync</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {leaveToastMsg && typeof document !== 'undefined' && createPortal(
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[99999] max-w-md w-[90%] p-4 rounded-2xl bg-emerald-600 text-white font-bold text-xs shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-lg">check_circle</span>
            <span>{leaveToastMsg}</span>
          </div>
          <button type="button" onClick={() => setLeaveToastMsg(null)} className="opacity-80 hover:opacity-100">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>,
        document.body
      )}
      {/* Dynamic Module Sub-view */}
      {(activeModuleId === 'leave-dashboard' || activeModuleId === 'cat-4-leave' || activeModuleId === 'leave-dash' || !activeModuleId) && (
        <DashboardView
          stats={stats}
          currentUser={currentUser}
          lang={lang}
          attendanceRecords={attendanceRecords}
          onNavigate={(tab) => setActiveModuleId(tab)}
          onSyncNow={handleSyncNow}
          isSyncing={isSyncing}
          onOpenApplyLeave={() => setIsApplyLeaveOpen(true)}
          onOpenCorrection={() => {
            const todayStr = stats?.today_date || new Date().toISOString().split('T')[0];
            const myRec = attendanceRecords.find(r => r.employee_id === currentUser?.id || r.employee_number === currentUser?.employee_number) || {
              id: 0,
              employee_id: currentUser?.id || 1,
              employee_number: currentUser?.employee_number || '10000091',
              employee_name_ar: currentUser?.name_ar || 'علي رعد محمد',
              employee_name_en: currentUser?.name_en || 'Ali Raad Muhammed',
              department_name_ar: currentUser?.department_name_ar || 'قسم الخزينة',
              department_name_en: currentUser?.department_name_en || 'Treasury Department',
              branch_name_ar: currentUser?.branch_name_ar || 'كربلاء',
              branch_name_en: currentUser?.branch_name_en || 'Karbala Branch',
              date: todayStr,
              scheduled_start: '08:00',
              scheduled_end: '16:00',
              first_punch: stats?.my_attendance_today?.check_in || '',
              last_punch: stats?.my_attendance_today?.check_out || '',
              punches: [],
              worked_minutes: 0,
              regular_minutes: 0,
              break_minutes: 0,
              late_minutes: 0,
              early_leave_minutes: 0,
              overtime_minutes: 0,
              status: 'missing_punch',
              is_corrected: false,
              created_at: todayStr,
              updated_at: todayStr,
            };
            setSelectedRecordForCorrection(myRec as AttendanceRecord);
            setIsCorrectionOpen(true);
          }}
          onSimulatePunch={(type, mode) => handleSimulatePunch(currentUser.id, type, mode)}
          onOpenExportReport={() => setIsExportReportOpen(true)}
          onOpenDbInspector={() => setIsDbInspectorOpen(true)}
        />
      )}

      {(activeModuleId === 'leave-attendance' || activeModuleId === 'attendance-system') && (
        <AttendanceView
          records={attendanceRecords}
          lang={lang}
          onViewPunches={(rec) => setSelectedRecordForPunches(rec)}
          onCorrectPunch={(rec) => {
            setSelectedRecordForCorrection(rec);
            setIsCorrectionOpen(true);
          }}
          onReprocess={handleReprocess}
          isReprocessing={isReprocessing}
          onExportExcel={() => setIsExportReportOpen(true)}
          onExportPdf={() => setIsExportReportOpen(true)}
        />
      )}

      {(activeModuleId === 'leave-balance-report' || activeModuleId === 'leave-balance-rep') && (
        <LeaveBalanceReportView
          lang={lang}
          onNavigate={(tab) => setActiveModuleId(tab)}
        />
      )}

      {(activeModuleId === 'leave-earned' || activeModuleId === 'earned-leaves' || activeModuleId === 'leave-balance') && (
        <EarnedLeavesView
          employees={employees || []}
          attendanceRecords={attendanceRecords || []}
          leaveBalances={leaveBalances && leaveBalances.length > 0 ? leaveBalances : (stats?.my_leave_balances || [])}
          leaveRequests={leaveRequests || []}
          appSettings={appSettings || {}}
          lang={lang}
          onNavigate={(tab) => setActiveModuleId(tab)}
        />
      )}

      {(activeModuleId === 'leave-timesheets' || activeModuleId === 'timesheet') && (
        <TimesheetsView
          summaries={attendanceRecords.map((r) => ({
            id: r.id,
            employee_number: r.employee_number,
            employee_name_ar: r.employee_name_ar,
            employee_name_en: r.employee_name_en,
            department_name_ar: r.department_name_ar,
            department_name_en: r.department_name_en,
            period_type: periodType,
            scheduled_hours: 8,
            worked_hours: Number((r.worked_minutes / 60).toFixed(1)),
            break_hours: 0.75,
            late_minutes: r.late_minutes,
            overtime_hours: Number((r.overtime_minutes / 60).toFixed(1)),
            leave_hours: r.status === 'on_leave' ? 8 : 0,
            status: r.status,
            is_payroll_ready: true,
          }))}
          periodType={periodType}
          onPeriodChange={(p) => setPeriodType(p)}
          lang={lang}
          onExportExcel={() => setIsExportReportOpen(true)}
          onExportPdf={() => setIsExportReportOpen(true)}
        />
      )}

      {activeModuleId === 'leave-apply' && (
        <LeaveDirectoryView
          requests={leaveRequests}
          balances={leaveBalances.length > 0 ? leaveBalances : (stats?.my_leave_balances || [])}
          lang={lang}
          onOpenApply={() => setIsApplyLeaveOpen(true)}
          onViewDetails={(req) => setSelectedLeaveDetails(req)}
          onCancelRequest={async (id) => {
            await leavesApi.cancelLeaveRequest(id);
            await loadData();
          }}
          onExportExcel={() => setIsExportReportOpen(true)}
          onUpdateBalance={async (id, updates) => {
            await leavesApi.updateLeaveBalance(id, updates);
            await loadData();
          }}
          onNavigateToEarned={() => setActiveModuleId('leave-earned')}
          onNavigateToBalanceReport={() => setActiveModuleId('leave-balance-report')}
        />
      )}

      {activeModuleId === 'leave-directory' && (
        <LeaveDirectoryView
          requests={leaveRequests}
          balances={leaveBalances.length > 0 ? leaveBalances : (stats?.my_leave_balances || [])}
          lang={lang}
          onOpenApply={() => setIsApplyLeaveOpen(true)}
          onViewDetails={(req) => setSelectedLeaveDetails(req)}
          onCancelRequest={async (id) => {
            await leavesApi.cancelLeaveRequest(id);
            await loadData();
          }}
          onExportExcel={() => setIsExportReportOpen(true)}
          onUpdateBalance={async (id, updates) => {
            await leavesApi.updateLeaveBalance(id, updates);
            await loadData();
          }}
          onNavigateToEarned={() => setActiveModuleId('leave-earned')}
          onNavigateToBalanceReport={() => setActiveModuleId('leave-balance-report')}
        />
      )}

      {activeModuleId === 'leave-schedule' && (
        <MyScheduleView schedule={schedule} publicHolidays={publicHolidays} lang={lang} />
      )}

      {activeModuleId === 'leave-approvals' && (
        <ManagerApprovalCenter
          pendingLeaves={pendingLeaves}
          pendingCorrections={pendingCorrections}
          lang={lang}
          onTakeAction={handleManagerAction}
        />
      )}

      {activeModuleId === 'leave-biometric-settings' && (
        <BiometricSettingsView
          settings={biometricSettings || {
            server_name: 'MSSQL-SERVER',
            host: '192.168.1.100',
            port: 1433,
            connection_type: 'sqlserver',
            db_name: 'BioStar_Vitas_Logs',
            username: 'biometric_sync_user',
            auto_sync_interval_mins: 15,
            is_active: true,
          }}
          rawLogs={rawLogs}
          lang={lang}
          employees={employees}
          onSaveSettings={handleSaveSettings}
          onTestConnection={handleTestConnection}
          onSimulatePunch={handleSimulatePunch}
          onSyncNow={handleSyncNow}
          isSyncing={isSyncing}
        />
      )}

      {activeModuleId === 'leave-db-schema' && (
        <DatabaseInspectorModal lang={lang} onClose={() => setActiveModuleId('leave-dashboard')} />
      )}

      {/* MODALS */}
      {isApplyLeaveOpen && (
        <LeaveApplyModal
          currentUser={currentUser}
          leaveTypes={leaveTypes || []}
          leaveBalances={leaveBalances.length > 0 ? leaveBalances : (stats?.my_leave_balances || [])}
          lang={lang}
          onClose={() => setIsApplyLeaveOpen(false)}
          onSubmit={handleSubmitLeave}
        />
      )}

      {isCorrectionOpen && (
        <AttendanceCorrectionModal
          record={selectedRecordForCorrection}
          lang={lang}
          onClose={() => setIsCorrectionOpen(false)}
          onSubmit={handleSubmitCorrection}
        />
      )}

      {selectedRecordForPunches && (
        <PunchDetailsModal
          record={selectedRecordForPunches}
          punches={[
            { id: 1, punch_time: selectedRecordForPunches.first_punch || '08:05:00', punch_type: 'check_in', verify_mode: 'fingerprint' },
            { id: 2, punch_time: selectedRecordForPunches.last_punch || '16:02:00', punch_type: 'check_out', verify_mode: 'fingerprint' },
          ]}
          lang={lang}
          onClose={() => setSelectedRecordForPunches(null)}
          onOpenCorrection={() => {
            setSelectedRecordForCorrection(selectedRecordForPunches);
            setSelectedRecordForPunches(null);
            setIsCorrectionOpen(true);
          }}
        />
      )}

      {selectedLeaveDetails && (
        <LeaveDetailsModal
          request={selectedLeaveDetails}
          lang={lang}
          onClose={() => setSelectedLeaveDetails(null)}
          onCancelRequest={async (id) => {
            await leavesApi.cancelLeaveRequest(id);
            await loadData();
          }}
        />
      )}

      {isDbInspectorOpen && (
        <DatabaseInspectorModal lang={lang} onClose={() => setIsDbInspectorOpen(false)} />
      )}

      {isExportReportOpen && (
        <ExportReportModal records={attendanceRecords} lang={lang} onClose={() => setIsExportReportOpen(false)} />
      )}
    </div>
  );
};
