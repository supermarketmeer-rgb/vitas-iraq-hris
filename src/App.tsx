import React, { useEffect, useState } from 'react';
import { SplashScreen } from './components/splash';
import { maximizeAppWindow } from './utils/fullscreen';
import { BrowserRouter, HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';

const Router: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isElectronDesktop = typeof window !== 'undefined' && (
    window.location.protocol === 'file:' ||
    navigator.userAgent.toLowerCase().includes('electron')
  );
  return isElectronDesktop ? (
    <HashRouter>{children}</HashRouter>
  ) : (
    <BrowserRouter>{children}</BrowserRouter>
  );
};
import { AppProvider } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { OfflineNotification } from './components/OfflineNotification';
import { MobileEmployeeBottomNav } from './components/MobileEmployeeBottomNav';
import { Login } from './components/Login';
import { Category1AuthView } from './views/Category1AuthView';
import { Category2DashboardView } from './views/Category2DashboardView';
import { Category3EmployeeView } from './views/Category3EmployeeView';
import { Category4LeaveView } from './views/Category4LeaveView';
import { Category5PayrollView } from './views/Category5PayrollView';
import { PayrollDashboardView } from './views/PayrollDashboardView';
import { Category6RecruitmentView } from './views/Category6RecruitmentView';
import { Category7PerformanceView } from './views/Category7PerformanceView';
import { Category8AssetsDocumentsView } from './views/Category8AssetsDocumentsView';
import { Category9RiskComplianceView } from './views/Category9RiskComplianceView';
import { Category10SystemDevView } from './views/Category10SystemDevView';
import { Category11SupportHelpView } from './views/Category11SupportHelpView';
import { DatabaseSchemaViewer } from './components/DatabaseSchemaViewer';
import { SettingsSecurityView } from './views/SettingsSecurityView';
import { Microsoft365SettingsView } from './views/Microsoft365SettingsView';
import { TaxSecurityModuleView } from './views/TaxSecurityModuleView';
import { ArchiveModuleView } from './views/ArchiveModuleView';
import { DriversModuleView } from './views/DriversModuleView';
import { IncentivesModuleView } from './incentives_module/IncentivesModuleView';
import { IncentivesCalculatorView } from './incentives_calculator/IncentivesCalculatorView';
import { LebanonRegionalView } from './regional_module/LebanonRegionalView';
import { PayrollComparisonModuleView } from './payroll_comparison/PayrollComparisonModuleView';
import { PoliciesSection } from './components/PoliciesSection';

const ContractPolicyIssuanceView: React.FC = () => {
  const { appSettings, updateAppSetting, refreshAllData, language, t, employees } = useApp();
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6">
      <PoliciesSection
        appSettings={appSettings}
        onSettingChange={(key, value) => {
          if (updateAppSetting) updateAppSetting(key, value);
        }}
        onSaveAll={async () => {
          if (refreshAllData) await refreshAllData();
        }}
        language={language}
        t={t}
        employees={employees}
        contractModeOnly={true}
      />
    </div>
  );
};
import { DynamicReportBuilder } from './components/DynamicReportBuilder';
import { MonthlyReportsView } from './monthly_reports/MonthlyReportsView';
import { CandidatePortal } from './components/recruitment/CandidatePortal';
import { EmployeePortal } from './components/EmployeePortal';
import { EmployeePortalView } from './views/EmployeePortalView';
import { EmployeeApp } from './employee-app/EmployeeApp';
import { ExecutiveApp } from './executive-app/ExecutiveApp';
import { useApp } from './context/AppContext';
import { DocumentRoutingProvider } from './context/DocumentRoutingContext';
import { DocumentRoutingModal } from './components/routing/DocumentRoutingModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';

function AppContent() {
  const { activeModuleId, setActiveModuleId, isSidebarOpen, theme, currentUser, employees } = useApp();
  const location = useLocation();
  const isPublicPortal = location.pathname === '/apply';
  const isDriversRoute = location.pathname.startsWith('/drivers') || location.pathname.startsWith('/hr/drivers');
  const isDark = theme === 'dark';

  // Deep-link to ?module=... when opened from a Web Push notification (after authentication)
  useEffect(() => {
    if (!currentUser) return;
    const params = new URLSearchParams(location.search);
    const targetModule = params.get('module');
    if (targetModule) {
      setActiveModuleId(targetModule);
    }
  }, [currentUser, location.search, setActiveModuleId]);

  // If the logged in person is a regular employee or branch/office manager without explicit ERP admin flags,
  // they must strictly be directed to the Employee/Manager Mobile App (/employee-app) and never see the ERP desktop portal.
  const normRole = String(currentUser?.role || 'Employee').trim().toLowerCase();
  const isMobileOrPwa = typeof window !== 'undefined' && (
    window.innerWidth < 1024 ||
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    (window.navigator as any)?.standalone === true
  );
  const isHrMgrRole = normRole === 'hr manager' || normRole.includes('مدير الموارد البشرية');

  // General Manager (always) and HR Manager (on mobile/PWA) route to the Executive Suite (/executive-app)
  if (normRole === 'general manager' || (isHrMgrRole && isMobileOrPwa)) {
    try {
      if (typeof window !== 'undefined' && currentUser) {
        const existingAuth = localStorage.getItem('vitas_exec_auth') === 'true';
        const existingUser = localStorage.getItem('vitas_exec_user');
        const parsedExisting = existingUser ? JSON.parse(existingUser) : null;
        if (!existingAuth || Boolean(parsedExisting?.isHrManager) !== isHrMgrRole) {
          localStorage.setItem('vitas_exec_user', JSON.stringify({
            id: currentUser.id || (isHrMgrRole ? 'exec-hr' : 'exec-gm'),
            employeeId: currentUser.employeeId || '',
            badgeNo: currentUser.badgeNo || currentUser.employeeId || (currentUser as any).username || (isHrMgrRole ? 'HR' : 'GM'),
            username: (currentUser as any).username || '',
            fullNameAr: currentUser.fullNameAr || currentUser.name || (isHrMgrRole ? 'مدير الموارد البشرية' : 'المدير العام'),
            fullNameEn: currentUser.fullNameEn || currentUser.name || (isHrMgrRole ? 'HR Manager' : 'General Manager'),
            role: isHrMgrRole ? 'HR Manager' : 'General Manager',
            titleAr: isHrMgrRole ? 'مدير الموارد البشرية (فرع لبنان)' : (currentUser.jobTitle || 'المدير العام'),
            titleEn: isHrMgrRole ? 'HR Manager (Lebanon Branch)' : (currentUser.jobTitle || 'General Manager'),
            organizationAr: isHrMgrRole ? 'فيتاس العراق — فرع لبنان (الموارد البشرية)' : 'شركة فيتاس العراق للتمويل الأصغر',
            organizationEn: isHrMgrRole ? 'VITAS Iraq — Lebanon Branch (HR)' : 'VITAS Iraq Microfinance',
            email: currentUser.email || '',
            isHrManager: isHrMgrRole
          }));
          localStorage.setItem('vitas_exec_auth', 'true');
        }
      }
    } catch {}
    return <Navigate to="/executive-app" replace />;
  }

  const isMobilePortalRole =
    normRole === 'employee' ||
    normRole === 'supervisor' ||
    normRole === 'branch manager' ||
    normRole === 'department manager' ||
    normRole === 'office manager' ||
    normRole === 'manager' ||
    !currentUser?.role;

  const hasExplicitErpFlags = Boolean(
    currentUser?.can_manage_employees ||
    currentUser?.can_manage_users ||
    currentUser?.can_manage_finance ||
    currentUser?.can_manage_recruitment ||
    currentUser?.can_manage_settings
  );

  // Mobile portal roles (Employees, Supervisors, Branch/Office/Dept/General Managers) always route to /employee-app
  const isRegularEmployee = isMobilePortalRole;

  if (isRegularEmployee) {
    try {
      if (typeof window !== 'undefined' && !localStorage.getItem('employee_auth') && currentUser) {
        const cEmpId = String(currentUser.employeeId || currentUser.id || '').trim().toLowerCase();
        const matched = employees.find(emp => {
          const eId = String(emp.employeeId || emp.id || '').trim().toLowerCase();
          const bNo = String(emp.badgeNo || '').trim().toLowerCase();
          return (cEmpId && (eId === cEmpId || bNo === cEmpId));
        });
        const empToStore = matched || {
          id: currentUser.id || '1',
          employeeId: currentUser.employeeId || '',
          badgeNo: currentUser.badgeNo || '',
          fullName: currentUser.name || '',
          fullNameAr: currentUser.fullNameAr || currentUser.name || '',
          fullNameEn: currentUser.fullNameEn || '',
          email: currentUser.email || '',
          department: currentUser.department || '',
          position: currentUser.jobTitle || 'موظف',
          branch: currentUser.branch || '',
          role: currentUser.role || 'Employee'
        };
        sessionStorage.removeItem('employee_logged_out');
        localStorage.setItem('employee_auth', JSON.stringify({
          employee: empToStore,
          timestamp: new Date().toISOString()
        }));
      }
    } catch {}
    return <Navigate to="/employee-app" replace />;
  }

  // Auto-open Payroll Dashboard upon login for Payroll Officer (مسؤول الرواتب)
  const payrollLandingUserRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!currentUser) {
      payrollLandingUserRef.current = null;
      return;
    }
    const roleStr = String(currentUser.role || '').toLowerCase();
    const usernameStr = String((currentUser as any).username || currentUser.name || '').toLowerCase();
    const empIdStr = String(currentUser.employeeId || '').toLowerCase();
    const isAdminUser = roleStr.includes('super admin') || roleStr === 'admin';
    const isPayrollOfficer = !isAdminUser && (
      usernameStr === 'payroll' ||
      empIdStr === 'vts-payroll' ||
      roleStr.includes('مسؤول الرواتب') ||
      roleStr.includes('مسؤول البيرول') ||
      roleStr.includes('payroll')
    );
    const userKey = `${currentUser.id || ''}:${usernameStr}:${roleStr}`;
    if (isPayrollOfficer && payrollLandingUserRef.current !== userKey) {
      payrollLandingUserRef.current = userKey;
      setActiveModuleId('pay-dashboard');
    }
  }, [currentUser, setActiveModuleId]);

  // Developer access backdoor: Hotkey Ctrl+Alt+S, ?dev=settings URL query param, or window.openDevSettings()
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dev') === 'settings' || window.location.pathname === '/settings') {
      setActiveModuleId('sys-settings-security');
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        setActiveModuleId('sys-settings-security');
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    (window as any).openDevSettings = () => {
      setActiveModuleId('sys-settings-security');
    };

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [setActiveModuleId]);

  const renderActiveView = () => {
    console.log('renderActiveView called with activeModuleId:', activeModuleId, 'pathname:', location.pathname);
    if (isDriversRoute) {
      return <DriversModuleView />;
    }

    switch (activeModuleId) {
      // Category 1: Authentication & Security
      case 'auth-secure':
      case 'auth-sso':
      case 'auth-biometric':
      case 'auth-login':
      case 'auth-register':
      case 'auth-forgot-password':
      case 'auth-verify-email':
      case 'auth-reset-password':
      case 'auth-2fa':
      case 'auth-token':
        return <Category1AuthView />;

      // Category 2: Dashboard
      case 'dash-overview':
      case 'dash-exec-1':
      case 'dash-exec-2':
      case 'dash-ess':
      case 'dash-search':
        return <Category2DashboardView />;

      // Category 3: Employee Management
      case 'emp-directory':
      case 'emp-hr-directory':
      case 'emp-add':
      case 'emp-edit':
      case 'emp-onboarding':
      case 'emp-profile':
      case 'emp-organization':
      case 'emp-contracts':
      case 'emp-travel':
      case 'emp-transfer':
      case 'emp-exit':
      case 'emp-branches':
      case 'emp-company-profile':
      case 'emp-calendar':
      case 'emp-news':
      case 'emp-management-tables':
        return <Category3EmployeeView />;
      case 'emp-contract-policy':
        return <ContractPolicyIssuanceView />;

      case 'emp-regional-lebanon':
        return <LebanonRegionalView />;

      // Category 4: Leave Management
      case 'cat-4-leave':
      case 'leave-dashboard':
      case 'leave-attendance':
      case 'leave-balance-report':
      case 'leave-earned':
      case 'earned-leaves':
      case 'leave-timesheets':
      case 'leave-apply':
      case 'leave-directory':
      case 'leave-schedule':
      case 'leave-approvals':
      case 'leave-biometric-settings':
      case 'leave-db-schema':
      case 'leave-request':
      case 'leave-approval':
      case 'leave-calendar':
      case 'leave-balance':
      case 'leave-policy':
      case 'leave-types':
      case 'attendance-system':
      case 'timesheet':
        return <Category4LeaveView />;

      case 'payroll-social-tax-engine':
      case 'pay-social-security':
      case 'pay-tax-engine':
        return <TaxSecurityModuleView />;

      case 'payroll-incentives-module':
      case 'payroll-incentives':
      case 'pay-incentives':
        return <IncentivesCalculatorView initialTab="upload" />;
      case 'payroll-incentives-table':
        return <IncentivesCalculatorView initialTab="table" />;
      case 'payroll-incentives-report':
        return <IncentivesCalculatorView initialTab="report" />;
      case 'payroll-incentives-payments':
        return <IncentivesCalculatorView initialTab="payments" />;
      case 'payroll-incentives-directory':
        return <IncentivesCalculatorView initialTab="directory" />;
      case 'payroll-incentives-settings':
        return <IncentivesCalculatorView initialTab="settings" />;

      // Category 5: Payroll & Compensation
      case 'pay-dashboard':
        return <PayrollDashboardView />;
      case 'payroll-mgmt':
      case 'payroll-payslip':
      case 'payroll-approvals':
      case 'payroll-claims':
      case 'pay-salary':
      case 'pay-slip':
      case 'pay-bonus':
      case 'pay-deductions':
      case 'pay-tax':
      case 'pay-benefits':
      case 'pay-reimbursement':
        return <Category5PayrollView />;

      // Payroll Comparison Module
      case 'payroll-comp-upload':
      case 'payroll-comp-mapping':
      case 'payroll-comp-summary':
      case 'payroll-comp-matrix':
      case 'payroll-comp-columns':
      case 'payroll-comp-missing':
        return <PayrollComparisonModuleView />;

      // Category 6: Recruitment
      case 'recruit-dash':
      case 'recruit-ats':
      case 'recruit-candidate-profile':
      case 'recruit-candidate-portal':
        return <Category6RecruitmentView />;

      // Category 7: Performance Management & Training
      case 'perf-mgmt':
      case 'perf-self-appraisal':
      case 'perf-review':
      case 'train-my-learning':
      case 'train-courses-analytics':
      case 'perf-dashboard':
      case 'perf-goals':
      case 'perf-reviews':
      case 'perf-feedback':
      case 'perf-360':
      case 'perf-idp':
        return <Category7PerformanceView />;

      // Category 8: Assets & Documents
      case 'cat-8-assets':
      case 'asset-inventory':
      case 'asset-my-requests':
      case 'asset-details':
      case 'asset-allocation':
      case 'asset-maintenance':
      case 'asset-return':
      case 'doc-mgmt':
      case 'doc-edms':
      case 'doc-my-docs':
      case 'doc-repository':
      case 'doc-templates':
      case 'doc-signature':
      case 'doc-compliance':
        return <Category8AssetsDocumentsView />;

      // Category 9: Risk, Compliance & Security
      case 'cat-9-risk':
      case 'risk-process-map':
      case 'risk-audit-reports':
      case 'risk-governance':
      case 'risk-tracker':
      case 'risk-policies':
      case 'risk-assessment':
      case 'risk-identify-new':
      case 'risk-details-privacy':
      case 'sec-general-settings':
      case 'sec-audit-logs':
      case 'sec-roles-permissions':
      case 'sec-edit-role':
      case 'sec-api-keys':
      case 'risk-dashboard':
      case 'risk-audit':
      case 'risk-incident':
      case 'risk-training':
        return <Category9RiskComplianceView />;

      // Category 10: System Development & Developer Tools
      case 'cat-10-sys':
      case 'sys-health-monitor':
      case 'sys-health-config':
      case 'sys-endpoint-perf':
      case 'sys-n8n-automation':
      case 'sys-api-gateway':
      case 'sys-api-manager':
      case 'sys-dev-docs':
      case 'sys-db-schema':
      case 'sys-it-handbook':
      case 'sys-develop':
      case 'sys-test':
      case 'sys-deploy':
      case 'sys-monitor':
      case 'sys-api':
      case 'sys-logs':
        return <Category10SystemDevView />;

      // Category 11: Support & Help
      case 'cat-11-support':
      case 'sup-faq':
      case 'sup-tickets':
      case 'sup-training':
      case 'sup-guides':
      case 'sup-contact':
      case 'supp-emp-portal':
      case 'supp-agent-desk':
      case 'supp-knowledge-base':
      case 'supp-guide-center':
      case 'supp-emp-handbook':
      case 'supp-news-admin':
      case 'supp-notif-settings':
      case 'supp-notif-center':
      case 'supp-profile-settings':
      case 'supp-internal-chat':
      case 'supp-mobile-app':
      case 'supp-enterprise-nexus':
      case 'supp-nexus-mobile':
        return <Category11SupportHelpView />;

      // Archive Module
      case 'cat-12-archive':
      case 'archive-general':
      case 'archive-employee':
      case 'archive-employees':
      case 'archive-documents':
      case 'archive-upload':
      case 'archive-search':
      case 'archive-expiry':
      case 'archive-workflows':
      case 'archive-reports':
      case 'archive-audit':
      case 'archive-settings':
        return <ArchiveModuleView />;

      // Drivers Management Module
      case 'cat-drivers':
      case 'drivers-mgmt':
      case 'drivers-trips':
      case 'drivers-tracking':
      case 'drivers-offices':
      case 'drivers-vehicles':
      case 'drivers-list':
      case 'drivers-app':
      case 'drivers-users':
      case 'drivers-reports':
      case 'drivers-payroll':
      case 'drivers-settings':
      case 'drivers-guide':
        return <DriversModuleView />;

      // Settings & Security
      case 'm365-settings':
      case 'm365-integration':
      case 'sys-m365-integration':
        return <Microsoft365SettingsView />;

      case 'sys-settings-security':
        console.log('Matched sys-settings-security case, rendering SettingsSecurityView');
        return <SettingsSecurityView />;
      case 'settings-general':
      case 'settings-security':
      case 'settings-users':
      case 'settings-roles':
      case 'settings-audit':
        console.log('Matched other settings case, rendering SettingsSecurityView');
        return <SettingsSecurityView />;

      // Special Tools
      case 'sys-database':
        return <DatabaseSchemaViewer />;
      case 'sys-dynamic-reports':
        return <MonthlyReportsView />;

      default:
        if (currentUser?.role === 'Recruiter') {
          return <Category6RecruitmentView />;
        }
        return <Category2DashboardView />;
    }
  };

  // Public portal view - no sidebar, no header
  if (isPublicPortal) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0f172a] to-[#1e293b] text-white">
        <ErrorBoundary>
          <div className="container mx-auto p-4 py-8">
            <CandidatePortal />
          </div>
        </ErrorBoundary>
      </div>
    );
  }

  // Admin / Employee dashboard view
  return (
    <div className={`min-h-screen ${isDark ? 'bg-[#0a0c10] text-white' : 'bg-[#f4f7fb] text-slate-900'} transition-colors duration-200`}>
      <ErrorBoundary>
        <OfflineNotification />
        <Header />
        <div className="flex min-h-[calc(100vh-4rem)] relative">
          {isSidebarOpen && <Sidebar />}
          <main className="flex-1 overflow-x-hidden overflow-y-auto p-3 sm:p-6 pb-24 lg:pb-6 transition-all duration-200">
            <div key={activeModuleId.startsWith('emp-') ? 'cat-3-emp' : activeModuleId.startsWith('payroll-comp-') ? 'payroll-comp' : activeModuleId} className="animate-in fade-in duration-200">
              {renderActiveView()}
            </div>
          </main>
        </div>
        <MobileEmployeeBottomNav />
        <GlobalSearchModal />
      </ErrorBoundary>
    </div>
  );
}

// Public Candidate Portal (no sidebar, no header)
function PublicCandidatePortal() {
  const { theme, language } = useApp();
  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className={`min-h-screen transition-colors duration-300 ${theme === 'dark' ? 'bg-gradient-to-br from-[#0a0c10] via-[#0f172a] to-[#1e293b] text-white' : 'bg-slate-100 text-slate-900'
        }`}
    >
      <ErrorBoundary>
        <div className="container mx-auto p-4 py-6 max-w-7xl">
          <CandidatePortal />
        </div>
      </ErrorBoundary>
    </div>
  );
}

// Public Employee Portal (no sidebar, no header)
function PublicEmployeePortal() {
  const { theme, language } = useApp();
  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className={`min-h-screen transition-colors duration-300 ${theme === 'dark' ? 'bg-gradient-to-br from-[#0a0c10] via-[#0f172a] to-[#1e293b] text-white' : 'bg-slate-100 text-slate-900'
        }`}
    >
      <ErrorBoundary>
        <div className="container mx-auto p-4 py-6 max-w-7xl">
          <EmployeePortal />
        </div>
      </ErrorBoundary>
    </div>
  );
}

// New Employee App (completely separate)
function NewEmployeeApp() {
  return (
    <ErrorBoundary>
      <EmployeeApp />
    </ErrorBoundary>
  );
}

// Protected Route Component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useApp();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);

  useEffect(() => {
    (window as any).replaySplashScreen = () => setShowSplash(true);

    // Maximize window in desktop environments without forcing F11 full-screen
    maximizeAppWindow();
  }, []);

  return (
    <AppProvider>
      <DocumentRoutingProvider>
        {showSplash && (
          <SplashScreen
            onFinish={() => setShowSplash(false)}
            duration={3800}
            holdTime={1800}
          />
        )}
        <Router>
          <DocumentRoutingModal />
          {/* PWA Install Banner – shown only after splash, not in Electron */}
          {!showSplash && (
            <PWAInstallBanner language={
              (typeof window !== 'undefined' && localStorage.getItem('vitas_language') as 'ar' | 'en') || 'ar'
            } />
          )}
          <Routes>
            {/* Login Page */}
            <Route path="/login" element={<Login />} />

            {/* Public Candidate Portal */}
            <Route path="/apply" element={<PublicCandidatePortal />} />

            {/* Public Employee Portal */}
            <Route path="/portal" element={<PublicEmployeePortal />} />

            {/* New Employee App (completely separate) */}
            <Route path="/employee-app/*" element={<NewEmployeeApp />} />

            {/* General Manager & Executive Decision App */}
            <Route path="/executive-app/*" element={<ExecutiveApp />} />
            <Route path="/gm-app/*" element={<Navigate to="/executive-app" replace />} />
            <Route path="/ceo-app/*" element={<Navigate to="/executive-app" replace />} />

            {/* Admin Dashboard (protected route) */}
            <Route
              path="*"
              element={
                <ProtectedRoute>
                  <AppContent />
                </ProtectedRoute>
              }
            />
          </Routes>
        </Router>
      </DocumentRoutingProvider>
    </AppProvider>
  );
}
