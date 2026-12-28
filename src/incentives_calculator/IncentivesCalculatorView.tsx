import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Download,
  FileSpreadsheet,
  Table2,
  BarChart3,
  CreditCard,
  SlidersHorizontal,
  Link2,
  Send,
  CheckCircle2,
  AlertTriangle,
  Trophy,
  Landmark
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DEFAULT_FORMULA_CONFIG,
  EmployeeDirectoryEntry,
  EmployeeRole,
  FormulaConfig,
  IncentiveRow,
  LoanPaymentRow,
  LoanPaymentsMeta,
} from './types/incentives';
import {
  applyBadgeAssignmentsToIncentives,
  buildEmployeeDirectory,
  mergeMonthlyFinalIncentiveRows,
  parseFinalIncentiveWorkbook,
  recalculateRowFromConfig,
  repairStoredFinalIncentiveRows,
} from './utils/spreadsheetParser';
import { buildIncentiveReport } from './utils/incentiveReportAggregator';
import { exportIncentiveWorkbook } from './utils/excelExporter';
import {
  buildDefaultLoanPayments,
  DEFAULT_LOAN_PAYMENTS_META,
} from './data/defaultLoanPayments';
import { exportLoanPaymentsWorkbook } from './utils/loanPaymentsExporter';
import {
  applyBadgeAssignmentsToLoanPayments,
  parseLoanPaymentsWorkbook,
} from './utils/loanPaymentsParser';
import { extractParentOfficeName, normalizeBadgeKey } from './utils/badgeRegistry';
import { isEmployeeInBranch } from '../utils/branchHelper';
import { formatAmount2, formatIqd } from './utils/formatters';
import { AppLang, TRANSLATIONS } from './utils/i18n';
import { UploadWorkspace } from './components/UploadWorkspace';
import { MasterIncentiveTable } from './components/MasterIncentiveTable';
import { IncentiveReportView } from './components/IncentiveReportView';
import { FormulaSettingsPanel } from './components/FormulaSettingsPanel';
import { LoanPaymentsTable } from './components/LoanPaymentsTable';
import {
  BadgeAssignmentItem,
  BadgeAssignmentModal,
} from './components/BadgeAssignmentModal';
import { BadgeDirectoryTable } from './components/BadgeDirectoryTable';
import {
  matchTargetBeneficiaryRole,
  OfficesReachedTargetView,
} from '../incentives_module/components/OfficesReachedTargetView';
import { EmployeePayoutRecord } from '../incentives_module/types/excelIncentives';
import { BankTransferIncentivesView } from './components/BankTransferIncentivesView';
import {
  buildPermanentLookup,
  bulkSavePermanentBadges,
  DirectorySheetType,
  fetchPermanentBadgeDirectory,
  findPermanentMatch,
  loadLocalBadgeDirectory,
  PermanentBadgeRecord,
} from './utils/permanentBadgeStore';

export type CalculatorTab = 'upload' | 'table' | 'report' | 'targets' | 'bank-transfers' | 'payments' | 'directory' | 'settings';

interface IncentivesCalculatorViewProps {
  initialTab?: CalculatorTab;
}

const STORAGE_ROWS_KEY = 'hris_incentives_rows_v1';
const STORAGE_DIRECTORY_KEY = 'hris_employee_directory_v1';
const STORAGE_CONFIG_KEY = 'hris_incentives_config_v2';
const STORAGE_META_KEY = 'hris_incentives_meta_v2';
const STORAGE_PAYMENTS_KEY = 'hris_loan_payments_v1';
const STORAGE_PAYMENTS_META_KEY = 'hris_loan_payments_meta_v1';
const STORAGE_TARGET_OVERRIDES_KEY = 'vitas_incentive_branch_target_overrides';

function loadBranchTargetOverrides(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_TARGET_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

interface StoredMeta {
  fileName: string | null;
  sheetName: string | null;
  detectedExchangeRate: number | null;
  matchedExistingCount?: number;
  addedNewCount?: number;
  excludedDriversSlcCount?: number;
}

function loadStoredRows(): IncentiveRow[] {
  try {
    const raw = localStorage.getItem(STORAGE_ROWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? repairStoredFinalIncentiveRows(parsed) : [];
  } catch {
    return [];
  }
}

function loadStoredConfig(): FormulaConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_FORMULA_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_FORMULA_CONFIG,
      ...parsed,
      bonusRules: {
        ...DEFAULT_FORMULA_CONFIG.bonusRules,
        ...(parsed?.bonusRules || {}),
      },
    };
  } catch {
    return DEFAULT_FORMULA_CONFIG;
  }
}

function loadStoredDirectory(
  initialRows: IncentiveRow[]
): Record<string, EmployeeDirectoryEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_DIRECTORY_KEY);
    const saved: Record<string, EmployeeDirectoryEntry> = raw
      ? JSON.parse(raw)
      : {};
    return buildEmployeeDirectory(initialRows, saved);
  } catch {
    return buildEmployeeDirectory(initialRows);
  }
}

function loadStoredMeta(): StoredMeta {
  try {
    const raw = localStorage.getItem(STORAGE_META_KEY);
    if (!raw) {
      return {
        fileName: null,
        sheetName: null,
        detectedExchangeRate: null,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      fileName: parsed?.fileName || null,
      sheetName: parsed?.sheetName || null,
      detectedExchangeRate:
        typeof parsed?.detectedExchangeRate === 'number'
          ? parsed.detectedExchangeRate
          : null,
      matchedExistingCount:
        typeof parsed?.matchedExistingCount === 'number'
          ? parsed.matchedExistingCount
          : undefined,
      addedNewCount:
        typeof parsed?.addedNewCount === 'number'
          ? parsed.addedNewCount
          : undefined,
      excludedDriversSlcCount:
        typeof parsed?.excludedDriversSlcCount === 'number'
          ? parsed.excludedDriversSlcCount
          : undefined,
    };
  } catch {
    return {
      fileName: null,
      sheetName: null,
      detectedExchangeRate: null,
    };
  }
}

function loadStoredPayments(): LoanPaymentRow[] {
  try {
    const raw = localStorage.getItem(STORAGE_PAYMENTS_KEY);
    if (!raw) return buildDefaultLoanPayments();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : buildDefaultLoanPayments();
  } catch {
    return buildDefaultLoanPayments();
  }
}

function loadStoredPaymentsMeta(): LoanPaymentsMeta {
  try {
    const raw = localStorage.getItem(STORAGE_PAYMENTS_META_KEY);
    if (!raw) return DEFAULT_LOAN_PAYMENTS_META;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_LOAN_PAYMENTS_META, ...parsed };
  } catch {
    return DEFAULT_LOAN_PAYMENTS_META;
  }
}

const TAB_TO_MODULE_ID: Record<CalculatorTab, string> = {
  upload: 'payroll-incentives-module',
  table: 'payroll-incentives-module',
  report: 'payroll-incentives-module',
  targets: 'payroll-incentives-module',
  'bank-transfers': 'payroll-incentives-module',
  payments: 'payroll-incentives-payments',
  directory: 'payroll-incentives-directory',
  settings: 'payroll-incentives-settings',
};

export const IncentivesCalculatorView: React.FC<IncentivesCalculatorViewProps> = ({
  initialTab,
}) => {
  const { theme, language, setActiveModuleId, employees: hrisEmployees } = useApp();
  const isDark = theme === 'dark';
  const lang: AppLang = language === 'en' ? 'en' : 'ar';
  const t = TRANSLATIONS[lang];

  const [rows, setRows] = useState<IncentiveRow[]>(loadStoredRows);
  const [loanPayments, setLoanPayments] = useState<LoanPaymentRow[]>(loadStoredPayments);
  const [loanPaymentsMeta, setLoanPaymentsMeta] = useState<LoanPaymentsMeta>(loadStoredPaymentsMeta);
  const [directory, setDirectory] = useState<Record<string, EmployeeDirectoryEntry>>(
    () => loadStoredDirectory(loadStoredRows())
  );
  const [config, setConfig] = useState<FormulaConfig>(loadStoredConfig);
  const [meta, setMeta] = useState<StoredMeta>(loadStoredMeta);
  const [activeTab, setActiveTab] = useState<CalculatorTab>(
    () => initialTab || (loadStoredRows().length > 0 ? 'table' : 'upload')
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isImportingPayments, setIsImportingPayments] = useState(false);
  const [paymentsImportNotice, setPaymentsImportNotice] = useState<string | null>(null);
  const [paymentsImportError, setPaymentsImportError] = useState<string | null>(null);
  const [badgeModalState, setBadgeModalState] = useState<{
    target: 'incentives' | 'payments';
    sourceLabel: string;
  } | null>(null);
  const [permanentRecords, setPermanentRecords] = useState<PermanentBadgeRecord[]>(loadLocalBadgeDirectory);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState(false);
  const [payrollSyncFeedback, setPayrollSyncFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const refreshPermanentDirectory = async () => {
    setIsLoadingDirectory(true);
    try {
      const fresh = await fetchPermanentBadgeDirectory();
      setPermanentRecords(fresh);
      if (fresh.length > 0) {
        const lookup = buildPermanentLookup(fresh, 'incentives');
        setRows((prev) => {
          let changed = false;
          const next = prev.map((r) => {
            if (String(r.badgeNo || '').trim()) return r;
            const match = findPermanentMatch(lookup, '', r.name);
            if (!match?.badge_no) return r;
            changed = true;
            return { ...r, badgeNo: match.badge_no };
          });
          return changed ? next : prev;
        });

        const payLookup = buildPermanentLookup(fresh, 'payments');
        setLoanPayments((prev) => {
          let changed = false;
          const next = prev.map((p) => {
            if (String(p.badgeNo || '').trim()) return p;
            const match = findPermanentMatch(payLookup, '', p.clientName);
            if (!match?.badge_no) return p;
            changed = true;
            return { ...p, badgeNo: match.badge_no };
          });
          return changed ? next : prev;
        });
      }
    } finally {
      setIsLoadingDirectory(false);
    }
  };

  useEffect(() => {
    void refreshPermanentDirectory();
  }, []);

  const preImportDirectoryRef = useRef<Record<string, EmployeeDirectoryEntry>>(directory);
  const preImportPaymentsRef = useRef<LoanPaymentRow[]>(loanPayments);
  const lastPaymentsFileNameRef = useRef<string>('List Of Payments');

  // Sync tab when sidebar sub-button changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Isolated localStorage persistence (does NOT touch main HRIS payroll or MySQL DB)
  useEffect(() => {
    try { localStorage.setItem(STORAGE_ROWS_KEY, JSON.stringify(rows)); } catch {}
  }, [rows]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_DIRECTORY_KEY, JSON.stringify(directory)); } catch {}
  }, [directory]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config)); } catch {}
  }, [config]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta)); } catch {}
  }, [meta]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_PAYMENTS_KEY, JSON.stringify(loanPayments)); } catch {}
  }, [loanPayments]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_PAYMENTS_META_KEY, JSON.stringify(loanPaymentsMeta)); } catch {}
  }, [loanPaymentsMeta]);

  const [branchTargetOverrides, setBranchTargetOverrides] = useState<Record<string, boolean>>(
    loadBranchTargetOverrides
  );
  const [targetFeedback, setTargetFeedback] = useState<string | null>(null);

  // Keep Table 3 and branch target status synced automatically on storage / custom events
  useEffect(() => {
    const syncOverrides = () => setBranchTargetOverrides(loadBranchTargetOverrides());
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_TARGET_OVERRIDES_KEY) syncOverrides();
      if (e.key === STORAGE_ROWS_KEY && e.newValue) {
        try { setRows(JSON.parse(e.newValue)); } catch {}
      }
    };
    window.addEventListener('vitas_branch_target_overrides_updated', syncOverrides);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('vitas_branch_target_overrides_updated', syncOverrides);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const report = useMemo(
    () => buildIncentiveReport(rows, config.targetAchieverMetric, lang, branchTargetOverrides),
    [rows, config.targetAchieverMetric, lang, branchTargetOverrides]
  );

  const handleToggleBranchTarget = (branch: string, currentAchieved: boolean) => {
    const nextAchieved = !currentAchieved;

    const nextOverrides: Record<string, boolean> = {
      ...branchTargetOverrides,
      [branch]: nextAchieved,
    };
    setBranchTargetOverrides(nextOverrides);
    try {
      localStorage.setItem(STORAGE_TARGET_OVERRIDES_KEY, JSON.stringify(nextOverrides));
      window.dispatchEvent(new CustomEvent('vitas_branch_target_overrides_updated', { detail: nextOverrides }));
    } catch {}

    // Automatically add or remove target bonuses in Payroll for this office's eligible admin staff
    try {
      const savedAdjRaw = localStorage.getItem('vitas_payroll_manual_adjustments');
      const adjustments: Record<string, any> = savedAdjRaw ? JSON.parse(savedAdjRaw) : {};
      const savedCommentsRaw = localStorage.getItem('vitas_payroll_cell_comments');
      const cellComments: Record<string, any> = savedCommentsRaw ? JSON.parse(savedCommentsRaw) : {};

      const branchLower = branch.trim().toLowerCase();
      const matchesOffice = (empOrRow: any): boolean => {
        if (isEmployeeInBranch(empOrRow, branch)) return true;
        const bStr = String(empOrRow.branch || empOrRow.branch_en || empOrRow.office || '').trim();
        return extractParentOfficeName(bStr).toLowerCase() === branchLower;
      };

      const seenIds = new Set<string>();
      const beneficiaries: Array<{ empId: string; bonusAmount: number }> = [];

      for (const emp of hrisEmployees || []) {
        const statusStr = String((emp as any).status || '').trim().toLowerCase();
        if (statusStr === 'inactive' || statusStr === 'resigned' || statusStr === 'terminated') continue;
        if (!matchesOffice(emp)) continue;
        const roleRule = matchTargetBeneficiaryRole(emp);
        if (!roleRule) continue;
        const empId = String((emp as any).id);
        if (!seenIds.has(empId)) {
          seenIds.add(empId);
          beneficiaries.push({ empId, bonusAmount: roleRule.bonusAmount });
        }
      }

      // Also match any row in the incentive sheet if linked to an HRIS employee
      const empByBadge = new Map<string, any>();
      for (const emp of hrisEmployees || []) {
        const bKey = normalizeBadgeKey(String((emp as any).badgeNo || (emp as any).badge_no || (emp as any).employeeId || ''));
        if (bKey) empByBadge.set(bKey, emp);
      }
      for (const r of rows) {
        if (!matchesOffice(r)) continue;
        const roleRule = matchTargetBeneficiaryRole(r);
        if (!roleRule) continue;
        const linked = empByBadge.get(normalizeBadgeKey(r.badgeNo || ''));
        const empId = linked ? String(linked.id) : '';
        if (empId && !seenIds.has(empId)) {
          seenIds.add(empId);
          beneficiaries.push({ empId, bonusAmount: roleRule.bonusAmount });
        }
      }

      let affected = 0;
      if (nextAchieved) {
        for (const b of beneficiaries) {
          const cur = adjustments[b.empId] || {};
          const prevTargetAmt = Number(cur._targetBonusAmount || 0);
          const curBonus = Number(cur.bonusOverride !== undefined ? cur.bonusOverride : (cur.bonus || 0));
          const baseBonus = Math.max(0, curBonus - prevTargetAmt);
          const nextBonus = baseBonus + b.bonusAmount;
          adjustments[b.empId] = {
            ...cur,
            bonus: nextBonus,
            bonusOverride: nextBonus,
            _targetBonusAmount: b.bonusAmount,
            _targetBonusOffice: branch,
            bonusNote: 'Reached Target',
          };
          cellComments[`${b.empId}_bonus`] = {
            empId: b.empId,
            fieldKey: 'bonus',
            value: nextBonus,
            note: `Reached Target (${branch})`,
            author: 'Offices Target Policy',
            updatedAt: new Date().toISOString(),
          };
          affected++;
        }
      } else {
        const targetIds = new Set(beneficiaries.map((b) => b.empId));
        const bonusById = new Map(beneficiaries.map((b) => [b.empId, b.bonusAmount]));
        Object.keys(adjustments).forEach((empId) => {
          const cur = adjustments[empId];
          if (!cur) return;
          const isOfficeTarget =
            cur._targetBonusOffice === branch ||
            (targetIds.has(empId) && (cur.bonusNote === 'Reached Target' || cellComments[`${empId}_bonus`]?.author === 'Offices Target Policy'));
          if (!isOfficeTarget) return;

          const removeAmt = Number(cur._targetBonusAmount || bonusById.get(empId) || 0);
          const curBonus = Number(cur.bonusOverride !== undefined ? cur.bonusOverride : (cur.bonus || 0));
          const nextBonus = Math.max(0, curBonus - removeAmt);
          adjustments[empId] = {
            ...cur,
            bonus: nextBonus,
            bonusOverride: nextBonus,
            _targetBonusAmount: 0,
            _targetBonusOffice: undefined,
            bonusNote: undefined,
          };
          if (cellComments[`${empId}_bonus`]?.author === 'Offices Target Policy') {
            delete cellComments[`${empId}_bonus`];
          }
          affected++;
        });
      }

      localStorage.setItem('vitas_payroll_manual_adjustments', JSON.stringify(adjustments));
      localStorage.setItem('vitas_payroll_cell_comments', JSON.stringify(cellComments));
      window.dispatchEvent(new CustomEvent('vitas_payroll_adjustments_updated', { detail: adjustments }));

      setTargetFeedback(
        lang === 'ar'
          ? nextAchieved
            ? `تم تفعيل التاركت لمكتب ${branch} (Achieved) وإضافة علاوة الهدف لـ ${affected} موظفاً في البيرول تلقائياً.`
            : `تم إلغاء التاركت لمكتب ${branch} (Not Achieved) وحذف علاوة الهدف المضافة لـ ${affected} موظفاً في البيرول تلقائياً.`
          : nextAchieved
            ? `${branch} marked as Achieved — target bonuses added for ${affected} staff in Payroll.`
            : `${branch} marked as Not Achieved — target bonuses removed for ${affected} staff in Payroll.`
      );
      setTimeout(() => setTargetFeedback(null), 6000);
    } catch (err) {
      console.warn('Failed to toggle branch target bonuses:', err);
    }
  };

  const roleCounts = useMemo<Record<EmployeeRole, number>>(() => {
    const counts: Record<EmployeeRole, number> = { LO: 0, LOS: 0, CO: 0, SUPPORT: 0 };
    for (const r of rows) counts[r.role]++;
    return counts;
  }, [rows]);

  const handleSelectTab = (tab: CalculatorTab) => {
    setActiveTab(tab);
    setActiveModuleId(TAB_TO_MODULE_ID[tab]);
  };

  const handleUploadFinalIncentive = async (file: File) => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      preImportDirectoryRef.current = directory;
      const parsed = await parseFinalIncentiveWorkbook(
        file,
        config,
        new Set<string>(),
        { nextLo: 257, nextLos: 246 }
      );

      if (parsed.detectedExchangeRate) {
        setConfig((prev) => ({
          ...prev,
          exchangeRateIqd: parsed.detectedExchangeRate!,
        }));
      }

      const latestPerm = await fetchPermanentBadgeDirectory();
      setPermanentRecords(latestPerm);
      const mergeResult = mergeMonthlyFinalIncentiveRows(parsed.rows, rows, directory, latestPerm);
      setRows(mergeResult.mergedRows);
      setDirectory(mergeResult.updatedDirectory);
      setMeta({
        fileName: file.name,
        sheetName: parsed.sheetName,
        detectedExchangeRate: parsed.detectedExchangeRate,
        matchedExistingCount: mergeResult.matchedExistingCount,
        addedNewCount: mergeResult.addedNewCount,
        excludedDriversSlcCount: parsed.excludedCount,
      });

      if (mergeResult.missingBadgeCount > 0) {
        setBadgeModalState({
          target: 'incentives',
          sourceLabel: file.name,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'حدث خطأ أثناء قراءة شيت Final Incentive'
            : 'Failed to parse the Final Incentive sheet.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddRow = (row: IncentiveRow) => {
    setRows((prev) => [...prev, row]);
    setDirectory((prevDir) => buildEmployeeDirectory([row], prevDir));
    if (row.badgeNo.trim() && row.name.trim()) {
      void bulkSavePermanentBadges(
        [{ sheet_type: 'incentives', badge_no: row.badgeNo, canonical_name: row.name, branch: row.branch, role: row.role }],
        true
      ).then(setPermanentRecords);
    }
  };

  const handleUpdateRow = (id: string, patch: Partial<IncentiveRow>) => {
    setRows((prev) => {
      const nextRows = prev.map((row) => (row.id === id ? { ...row, ...patch } : row));
      const updated = nextRows.find((row) => row.id === id);
      if (updated) {
        setDirectory((prevDir) => buildEmployeeDirectory([updated], prevDir));
        if ((patch.badgeNo !== undefined || patch.name !== undefined) && updated.badgeNo.trim() && updated.name.trim()) {
          void bulkSavePermanentBadges(
            [{ sheet_type: 'incentives', badge_no: updated.badgeNo, canonical_name: updated.name, branch: updated.branch, role: updated.role }],
            true
          ).then(setPermanentRecords);
        }
      }
      return nextRows;
    });
  };

  const handleDeleteRows = (ids: string[]) => {
    const idSet = new Set(ids);
    setRows((prev) => prev.filter((row) => !idSet.has(row.id)));
  };

  const handleReapplyFormulas = () => {
    setRows((prev) => prev.map((row) => recalculateRowFromConfig(row, config)));
    handleSelectTab('table');
  };

  const handleAddPaymentRow = (row: LoanPaymentRow) => {
    setLoanPayments((prev) => [...prev, row]);
    if (row.badgeNo.trim() && row.clientName.trim()) {
      void bulkSavePermanentBadges(
        [{ sheet_type: 'payments', badge_no: row.badgeNo, canonical_name: row.clientName }],
        true
      ).then(setPermanentRecords);
    }
  };

  const handleUpdatePaymentRow = (id: string, patch: Partial<LoanPaymentRow>) => {
    setLoanPayments((prev) => {
      const next = prev.map((row) => (row.id === id ? { ...row, ...patch } : row));
      const updated = next.find((row) => row.id === id);
      if (updated && (patch.badgeNo !== undefined || patch.clientName !== undefined) && updated.badgeNo.trim() && updated.clientName.trim()) {
        void bulkSavePermanentBadges(
          [{ sheet_type: 'payments', badge_no: updated.badgeNo, canonical_name: updated.clientName }],
          true
        ).then(setPermanentRecords);
      }
      return next;
    });
  };

  const handleDeletePaymentRows = (ids: string[]) => {
    const idSet = new Set(ids);
    setLoanPayments((prev) => prev.filter((row) => !idSet.has(row.id)));
  };

  const handleResetPaymentsToDefault = () => {
    setLoanPayments(buildDefaultLoanPayments());
    setLoanPaymentsMeta(DEFAULT_LOAN_PAYMENTS_META);
    setPaymentsImportNotice(null);
    setPaymentsImportError(null);
  };

  const handleImportLoanPaymentsFile = async (file: File) => {
    setIsImportingPayments(true);
    setPaymentsImportError(null);
    setPaymentsImportNotice(null);
    try {
      preImportPaymentsRef.current = loanPayments;
      lastPaymentsFileNameRef.current = file.name;
      const latestPerm = await fetchPermanentBadgeDirectory();
      setPermanentRecords(latestPerm);
      const parsed = await parseLoanPaymentsWorkbook(file, loanPayments, rows, loanPaymentsMeta, latestPerm);
      setLoanPayments(parsed.rows);
      setLoanPaymentsMeta(parsed.meta);
      setPaymentsImportNotice(
        t.payments.importSuccessSummary(
          file.name,
          parsed.rows.length,
          parsed.matchedExistingBadges,
          parsed.newlyBadgedCount
        )
      );

      if (parsed.missingBadgeCount > 0) {
        setBadgeModalState({
          target: 'payments',
          sourceLabel: file.name,
        });
      }
    } catch (err) {
      setPaymentsImportError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر قراءة ملف الدفعات.'
            : 'Failed to import the loan payments file.'
      );
    } finally {
      setIsImportingPayments(false);
    }
  };

  const badgeModalItems = useMemo<BadgeAssignmentItem[]>(() => {
    if (!badgeModalState) return [];
    if (badgeModalState.target === 'incentives') {
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        subtitle: `${r.branch} · ${r.role} · ${formatIqd(
          r.proposalIncentiveIqd + r.transportationIqd + r.bonusIqd
        )} IQD`,
        badgeNo: r.badgeNo,
      }));
    }
    return loanPayments.map((r) => ({
      id: r.id,
      name: r.clientName,
      subtitle: `Loan #${r.loanNumber || '—'} · ${formatAmount2(r.allocatedPayment)} IQD`,
      badgeNo: r.badgeNo,
    }));
  }, [badgeModalState, rows, loanPayments]);

  const badgeModalKnownKeys = useMemo<Set<string>>(() => {
    const keys = new Set<string>();
    for (const entry of Object.values(preImportDirectoryRef.current) as EmployeeDirectoryEntry[]) {
      const k = normalizeBadgeKey(entry.badgeNo);
      if (k) keys.add(k);
    }
    for (const p of preImportPaymentsRef.current) {
      const k = normalizeBadgeKey(p.badgeNo);
      if (k) keys.add(k);
    }
    for (const r of rows) {
      const k = normalizeBadgeKey(r.badgeNo);
      if (k) keys.add(k);
    }
    return keys;
  }, [rows, badgeModalState]);

  const handleSaveBadgeModal = (badgeMap: Record<string, string>) => {
    if (!badgeModalState) return;
    if (badgeModalState.target === 'incentives') {
      const applied = applyBadgeAssignmentsToIncentives(rows, badgeMap, preImportDirectoryRef.current);
      setRows(applied.mergedRows);
      setDirectory(applied.updatedDirectory);
      setMeta((prev) => ({
        ...prev,
        matchedExistingCount: applied.matchedExistingCount,
        addedNewCount: applied.addedNewCount,
      }));
      const toPersist = applied.mergedRows
        .filter((r) => r.badgeNo.trim() && r.name.trim())
        .map((r) => ({
          sheet_type: 'incentives' as DirectorySheetType,
          badge_no: r.badgeNo.trim(),
          canonical_name: r.name.trim(),
          aliases: [r.name.trim()],
          branch: r.branch || '',
          role: r.role || 'LO',
        }));
      void bulkSavePermanentBadges(toPersist, false).then(setPermanentRecords);
    } else {
      const applied = applyBadgeAssignmentsToLoanPayments(loanPayments, badgeMap, preImportPaymentsRef.current, rows);
      setLoanPayments(applied.rows);
      setPaymentsImportNotice(
        t.payments.importSuccessSummary(
          lastPaymentsFileNameRef.current || badgeModalState.sourceLabel,
          applied.rows.length,
          applied.matchedExistingBadges,
          applied.newlyBadgedCount
        )
      );
      const toPersist = applied.rows
        .filter((r) => r.badgeNo.trim() && r.clientName.trim())
        .map((r) => ({
          sheet_type: 'payments' as DirectorySheetType,
          badge_no: r.badgeNo.trim(),
          canonical_name: r.clientName.trim(),
          aliases: [r.clientName.trim()],
        }));
      void bulkSavePermanentBadges(toPersist, false).then(setPermanentRecords);
    }
    setBadgeModalState(null);
  };

  const handleSyncIncentivesToPayroll = () => {
    setPayrollSyncFeedback(null);
    if (rows.length === 0) {
      setPayrollSyncFeedback({
        type: 'error',
        text: lang === 'ar'
          ? 'لا توجد صفوف حوافز لتنزيلها إلى البيرول. يرجى رفع شيت Final Incentive أولاً.'
          : 'No incentive rows to sync. Please upload a Final Incentive sheet first.',
      });
      return;
    }

    // Build strict Badge-No-ONLY index of main HRIS Payroll employees
    const empByBadge = new Map<string, any>();
    for (const emp of hrisEmployees || []) {
      const bKey = normalizeBadgeKey(String((emp as any).badgeNo || (emp as any).badge_no || (emp as any).employeeId || (emp as any).employee_id || ''));
      if (bKey) empByBadge.set(bKey, emp);
    }

    // Aggregate per normalized Badge No (strictly by Badge No ONLY)
    const totalsByBadge = new Map<string, { incentives: number; transportation: number; bonus: number }>();
    let skippedNoBadge = 0;
    let skippedUnmatched = 0;

    for (const r of rows) {
      const bKey = normalizeBadgeKey(r.badgeNo);
      if (!bKey) {
        skippedNoBadge++;
        continue;
      }
      if (!empByBadge.has(bKey)) {
        skippedUnmatched++;
        continue;
      }
      const prev = totalsByBadge.get(bKey) || { incentives: 0, transportation: 0, bonus: 0 };
      totalsByBadge.set(bKey, {
        incentives: prev.incentives + Math.round(Number(r.proposalIncentiveIqd) || 0),
        transportation: prev.transportation + Math.round(Number(r.transportationIqd) || 0),
        bonus: prev.bonus + Math.round(Number(r.bonusIqd) || 0),
      });
    }

    if (totalsByBadge.size === 0) {
      setPayrollSyncFeedback({
        type: 'error',
        text: lang === 'ar'
          ? `لم يتم العثور على أي رقم بادج مطابق في البيرول (${skippedNoBadge} بدون بادج، ${skippedUnmatched} غير مطابق).`
          : `No matching Badge Numbers found in Payroll (${skippedNoBadge} missing badge, ${skippedUnmatched} unmatched).`,
      });
      return;
    }

    let currentAdj: Record<string, any> = {};
    try {
      const saved = localStorage.getItem('vitas_payroll_manual_adjustments');
      if (saved) currentAdj = JSON.parse(saved) || {};
    } catch {}

    let sumInc = 0;
    let sumTrans = 0;
    let sumBonus = 0;

    // Reset monthly variable incentives/transportation/bonus for employees not in this sheet
    // and apply matched values (clearing Override flags so Payroll adds Fixed + Monthly for all 3!)
    for (const emp of hrisEmployees || []) {
      const empId = String((emp as any).id);
      const bKey = normalizeBadgeKey(String((emp as any).badgeNo || (emp as any).badge_no || (emp as any).employeeId || (emp as any).employee_id || ''));
      const matched = bKey ? totalsByBadge.get(bKey) : undefined;
      const existing = { ...(currentAdj[empId] || {}) };
      delete existing.incentivesOverride;
      delete existing.transportationOverride;
      delete existing.bonusOverride;

      if (matched) {
        existing.incentives = matched.incentives;
        existing.transportation = matched.transportation;
        existing.bonus = matched.bonus;
        sumInc += matched.incentives;
        sumTrans += matched.transportation;
        sumBonus += matched.bonus;
      } else {
        // Explicitly zero monthly variable incentives/transportation/bonus for every employee not in the new sheet
        // (fixed baselines remain preserved automatically by Payroll!)
        existing.incentives = 0;
        existing.transportation = 0;
        existing.bonus = 0;
      }
      currentAdj[empId] = existing;
    }

    try {
      localStorage.setItem('vitas_payroll_manual_adjustments', JSON.stringify(currentAdj));
      window.dispatchEvent(new Event('vitas_payroll_adjustments_updated'));
    } catch {}

    const skippedTotal = skippedNoBadge + skippedUnmatched;
    setPayrollSyncFeedback({
      type: 'success',
      text: lang === 'ar'
        ? `تم تنزيل الحوافز والنقل والعلاوة لـ ${totalsByBadge.size} موظفاً في البيرول برقم البادج (حوافز: ${formatIqd(sumInc)} + نقل: ${formatIqd(sumTrans)} + علاوة: ${formatIqd(sumBonus)} د.ع — تُجمع تلقائياً مع المبالغ الثابتة).${skippedTotal > 0 ? ` تم تخطي ${skippedTotal} صفاً غير مطابق.` : ''}`
        : `Synced Incentives, Transportation & Bonus for ${totalsByBadge.size} employees to Payroll by Badge No (Inc: ${formatIqd(sumInc)}, Transp: ${formatIqd(sumTrans)}, Bonus: ${formatIqd(sumBonus)} IQD — added to fixed baselines).${skippedTotal > 0 ? ` Skipped ${skippedTotal} unmatched rows.` : ''}`,
    });
  };

  const handleSyncPaymentsToPayroll = () => {
    setPayrollSyncFeedback(null);
    if (loanPayments.length === 0) {
      setPayrollSyncFeedback({
        type: 'error',
        text: lang === 'ar'
          ? 'لا توجد دفعات لتنزيلها إلى البيرول. يرجى رفع شيت الدفعات أولاً.'
          : 'No loan payments to sync. Please import a Loan Payments sheet first.',
      });
      return;
    }

    // Strict Badge-No-ONLY index of main HRIS Payroll employees
    const empByBadge = new Map<string, any>();
    for (const emp of hrisEmployees || []) {
      const bKey = normalizeBadgeKey(String((emp as any).badgeNo || (emp as any).badge_no || (emp as any).employeeId || (emp as any).employee_id || ''));
      if (bKey) empByBadge.set(bKey, emp);
    }

    const paymentTotalsByBadge = new Map<string, number>();
    let skippedNoBadge = 0;
    let skippedUnmatched = 0;

    for (const p of loanPayments) {
      const bKey = normalizeBadgeKey(p.badgeNo);
      if (!bKey) {
        skippedNoBadge++;
        continue;
      }
      if (!empByBadge.has(bKey)) {
        skippedUnmatched++;
        continue;
      }
      const amt = Math.round(Number(p.allocatedPayment) || 0);
      paymentTotalsByBadge.set(bKey, (paymentTotalsByBadge.get(bKey) || 0) + amt);
    }

    if (paymentTotalsByBadge.size === 0) {
      setPayrollSyncFeedback({
        type: 'error',
        text: lang === 'ar'
          ? `لم يتم العثور على أي رقم بادج مطابق في البيرول (${skippedNoBadge} بدون بادج، ${skippedUnmatched} غير مطابق).`
          : `No matching Badge Numbers found in Payroll (${skippedNoBadge} missing badge, ${skippedUnmatched} unmatched).`,
      });
      return;
    }

    let currentAdj: Record<string, any> = {};
    try {
      const saved = localStorage.getItem('vitas_payroll_manual_adjustments');
      if (saved) currentAdj = JSON.parse(saved) || {};
    } catch {}

    let grandTotalPayments = 0;

    for (const emp of hrisEmployees || []) {
      const empId = String((emp as any).id);
      const bKey = normalizeBadgeKey(String((emp as any).badgeNo || (emp as any).badge_no || (emp as any).employeeId || (emp as any).employee_id || ''));
      const matchedAmt = bKey ? paymentTotalsByBadge.get(bKey) : undefined;
      const existing = { ...(currentAdj[empId] || {}) };

      if (matchedAmt !== undefined) {
        existing.loanPayment = matchedAmt;
        existing.loan_payment = matchedAmt;
        grandTotalPayments += matchedAmt;
      } else {
        // Explicitly zero Loan Payment for every employee not present in the new sheet
        // so completed loans from previous months NEVER carry over
        existing.loanPayment = 0;
        existing.loan_payment = 0;
      }
      currentAdj[empId] = existing;
    }

    try {
      localStorage.setItem('vitas_payroll_manual_adjustments', JSON.stringify(currentAdj));
      localStorage.setItem('vitas_loan_payments_rows', JSON.stringify(loanPayments));
      const syncItems = loanPayments
        .filter((p) => Boolean(normalizeBadgeKey(p.badgeNo)))
        .map((p) => ({
          badgeNo: p.badgeNo,
          loanNumber: p.loanNumber,
          installmentNumber: p.installmentNumber,
          dueDate: p.dueDate,
          paymentDate: p.paymentDate,
          amount: p.allocatedPayment,
          principal: p.principal,
          interest: p.interest,
          status: 'paid',
          receiptNumber: p.receiptNumber,
          transactionId: p.transactionId,
        }));
      if (syncItems.length > 0) {
        void fetch('/api/employee-loans/sync-installments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: syncItems }),
        }).catch(() => {});
      }
      window.dispatchEvent(new Event('vitas_payroll_adjustments_updated'));
    } catch {}

    const skippedTotal = skippedNoBadge + skippedUnmatched;
    setPayrollSyncFeedback({
      type: 'success',
      text: lang === 'ar'
        ? `تم تنزيل دفعات القروض لـ ${paymentTotalsByBadge.size} موظفاً في البيرول برقم البادج بإجمالي ${formatIqd(grandTotalPayments)} د.ع.${skippedTotal > 0 ? ` تم تخطي ${skippedTotal} صفاً غير مطابق.` : ''}`
        : `Synced Loan Payments for ${paymentTotalsByBadge.size} employees to Payroll by Badge No (Total: ${formatIqd(grandTotalPayments)} IQD).${skippedTotal > 0 ? ` Skipped ${skippedTotal} unmatched rows.` : ''}`,
    });
  };

  const handleExportPaymentsExcel = () => {
    void exportLoanPaymentsWorkbook(loanPayments, loanPaymentsMeta, lang);
  };

  const handleExportExcel = () => {
    if (activeTab === 'payments') {
      handleExportPaymentsExcel();
      return;
    }
    if (rows.length === 0) {
      handleSelectTab('upload');
      setErrorMessage(
        lang === 'ar'
          ? 'يرجى رفع ملف الإكسل المحتوي على شيت Final Incentive أو إضافة صفوف قبل تصدير تقرير Excel.'
          : 'Please upload an Excel workbook with a Final Incentive sheet or add rows before exporting.'
      );
      return;
    }
    void exportIncentiveWorkbook(rows, report, lang);
  };

  // Keep ONLY Incentives tabs inside the Incentives screen (Loan Payments & Settings live in the Sidebar)
  const incentiveNavItems: Array<{ id: CalculatorTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'upload', label: t.nav.upload, icon: FileSpreadsheet },
    { id: 'table', label: t.nav.table, icon: Table2 },
    { id: 'report', label: t.nav.report, icon: BarChart3 },
    {
      id: 'targets',
      label: lang === 'ar' ? 'المكاتب المحققة للهدف' : 'Offices Reached Target',
      icon: Trophy,
    },
    {
      id: 'bank-transfers',
      label: lang === 'ar' ? 'مكافآت نقل الاموال من المصرف' : 'Bank Cash Transfer Bonus',
      icon: Landmark,
    },
  ];
  const isIncentivesGroup =
    activeTab === 'upload' ||
    activeTab === 'table' ||
    activeTab === 'report' ||
    activeTab === 'targets' ||
    activeTab === 'bank-transfers';

  const targetViewRecords: EmployeePayoutRecord[] = useMemo(() => {
    const empByBadge = new Map<string, (typeof hrisEmployees)[number]>();
    hrisEmployees.forEach((emp) => {
      const bKey = normalizeBadgeKey(String(emp.badgeNo || emp.employeeId || ''));
      if (bKey) empByBadge.set(bKey, emp);
    });

    return rows.map((row, idx) => {
      const bKey = normalizeBadgeKey(row.badgeNo || '');
      const matched = bKey ? empByBadge.get(bKey) : undefined;
      const roleTitle =
        row.role === 'LO'
          ? 'Loan Officer'
          : row.role === 'LOS'
            ? 'Loan Officer Supervisor'
            : row.role === 'CO'
              ? 'Credit Coordinator'
              : row.positionLabel || row.role;

      return {
        index: idx + 1,
        employeeId: row.badgeNo || row.id,
        office: row.branch,
        employeeName: row.name,
        jobTitle: roleTitle,
        incentives: row.proposalIncentiveIqd,
        transportation: row.transportationIqd,
        bonus: row.bonusIqd,
        currency: 'IQD',
        sourceSheet: meta.sheetName || 'Final Incentive',
        sourceRowNumber: idx + 2,
        matchedEmployeeId: matched?.id,
        matchedEmployeeName: matched?.fullName || matched?.fullNameAr || matched?.name_ar || matched?.name,
        matchedBadgeNo: matched?.badgeNo || row.badgeNo,
        matchedBranch: matched?.branch || matched?.office,
        isMatched: Boolean(matched),
      };
    });
  }, [rows, hrisEmployees, meta.sheetName]);

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="incentives-calc-root w-full space-y-5 animate-in fade-in duration-300"
    >
      {/* HRIS-Styled Top Module Banner & Navigation Strip */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 shadow-xl transition-colors no-print ${
          isDark
            ? 'bg-[#111827] border-white/10 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-md'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Title & Standalone Status Badge */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center shadow-lg shadow-teal-600/25 shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className={`text-base sm:text-lg font-extrabold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {activeTab === 'payments'
                    ? (lang === 'ar' ? 'جدول الدفعات (Loan Payments)' : 'Loan Payments')
                    : activeTab === 'directory'
                      ? (lang === 'ar' ? 'سجل الأسماء وأرقام البادج الدائم' : 'Names & Badges Directory')
                      : activeTab === 'settings'
                        ? (lang === 'ar' ? 'إعدادات معادلات الحوافز (Settings)' : 'Incentive Formula Settings')
                        : (lang === 'ar' ? 'نظام ومحرك احتساب الحوافز (Incentives)' : 'Incentives & Commission Engine')}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    isDark
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'مرتبط بالبيرول برقم البادج' : 'Linked to Payroll by Badge No'}</span>
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'ar'
                  ? 'رفع شيتات Final Incentive، جدول الحوافز، التقارير، جدول الدفعات (Excel/PDF)، وتنزيلها للبيرول برقم البادج فقط'
                  : 'Final Incentive uploads, master table, reports, loan payments (Excel/PDF), and Badge-only Payroll sync'}
              </p>
            </div>
          </div>

          {/* Primary Actions: Sync to Payroll + Export Excel */}
          <div className="flex flex-wrap items-center gap-2">
            {isIncentivesGroup && (
              <button
                type="button"
                onClick={handleSyncIncentivesToPayroll}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 shadow-lg shadow-indigo-600/25 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تنزيل الحوافز للبيرول' : 'Sync Incentives to Payroll'}</span>
              </button>
            )}

            {activeTab === 'payments' && (
              <button
                type="button"
                onClick={handleSyncPaymentsToPayroll}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 shadow-lg shadow-indigo-600/25 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تنزيل الدفعات للبيرول' : 'Sync Payments to Payroll'}</span>
              </button>
            )}

            {activeTab !== 'directory' && activeTab !== 'settings' && (
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 shadow-lg shadow-teal-600/25 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>{t.actions.exportExcel}</span>
              </button>
            )}
          </div>
        </div>

        {/* Payroll Sync Feedback Banner */}
        {payrollSyncFeedback && (
          <div
            className={`mt-3 p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
              payrollSyncFeedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {payrollSyncFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{payrollSyncFeedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setPayrollSyncFeedback(null)}
              className="px-2 py-0.5 rounded-lg text-[11px] hover:bg-black/10 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Incentives Sub-Tabs ONLY (Loan Payments & Settings moved exclusively to Sidebar) */}
        {isIncentivesGroup && (
          <div
            className={`mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2 ${
              isDark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            {incentiveNavItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/25'
                      : isDark
                        ? 'bg-slate-800/70 text-slate-300 border border-white/10 hover:bg-slate-800 hover:text-white'
                        : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200/80 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Content Surface (HRIS Card Container) */}
      <div
        className={`rounded-3xl border p-4 sm:p-6 shadow-xl transition-colors print-only-full ${
          isDark
            ? 'bg-[#111827] border-white/10 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900 shadow-md'
        }`}
      >
        {activeTab === 'upload' && (
          <UploadWorkspace
            lang={lang}
            fileName={meta.fileName}
            sheetName={meta.sheetName}
            totalRowsCount={rows.length}
            roleCounts={roleCounts}
            detectedExchangeRate={meta.detectedExchangeRate}
            matchedExistingCount={meta.matchedExistingCount}
            addedNewCount={meta.addedNewCount}
            excludedDriversSlcCount={meta.excludedDriversSlcCount}
            isProcessing={isProcessing}
            errorMessage={errorMessage}
            config={config}
            onUploadFinalIncentive={handleUploadFinalIncentive}
            onProceedToTable={() => handleSelectTab('table')}
            onProceedToReport={() => handleSelectTab('report')}
          />
        )}

        {activeTab === 'table' && (
          <MasterIncentiveTable
            lang={lang}
            rows={rows}
            config={config}
            onAddRow={handleAddRow}
            onUpdateRow={handleUpdateRow}
            onDeleteRows={handleDeleteRows}
            onGenerateReport={() => handleSelectTab('report')}
            onGoToUpload={() => handleSelectTab('upload')}
            onOpenBadgeModal={() => {
              preImportDirectoryRef.current = directory;
              setBadgeModalState({
                target: 'incentives',
                sourceLabel: meta.fileName || 'Final Incentive',
              });
            }}
          />
        )}

        {activeTab === 'report' && (
          <IncentiveReportView
            lang={lang}
            report={report}
            rows={rows}
            onExportExcel={handleExportExcel}
            onBackToTable={() => handleSelectTab('table')}
            onToggleBranchTarget={handleToggleBranchTarget}
            targetFeedback={targetFeedback}
          />
        )}

        {activeTab === 'targets' && (
          <OfficesReachedTargetView
            extractedRecords={targetViewRecords}
            employees={hrisEmployees}
            onBack={() => handleSelectTab('table')}
            language={lang}
            theme={theme}
            t={(ar, en) => (lang === 'ar' ? ar : en)}
            setActiveModuleId={setActiveModuleId}
            activeFxRate={config.exchangeRateIqd}
            onToggleBranchTarget={handleToggleBranchTarget}
          />
        )}

        {activeTab === 'bank-transfers' && (
          <BankTransferIncentivesView
            lang={lang}
            isDark={isDark}
            employees={hrisEmployees}
            setActiveModuleId={setActiveModuleId}
          />
        )}

        {activeTab === 'payments' && (
          <LoanPaymentsTable
            lang={lang}
            rows={loanPayments}
            meta={loanPaymentsMeta}
            incentiveRows={rows}
            isImporting={isImportingPayments}
            importNotice={paymentsImportNotice}
            importError={paymentsImportError}
            onImportFile={handleImportLoanPaymentsFile}
            onAddRow={handleAddPaymentRow}
            onUpdateRow={handleUpdatePaymentRow}
            onDeleteRows={handleDeletePaymentRows}
            onResetDefault={handleResetPaymentsToDefault}
            onExportFormatted={handleExportPaymentsExcel}
            onOpenBadgeModal={() => {
              preImportPaymentsRef.current = loanPayments;
              setBadgeModalState({
                target: 'payments',
                sourceLabel: lastPaymentsFileNameRef.current || 'List Of Payments',
              });
            }}
          />
        )}

        {activeTab === 'directory' && (
          <BadgeDirectoryTable
            lang={lang}
            records={permanentRecords}
            isLoading={isLoadingDirectory}
            onRefresh={refreshPermanentDirectory}
            onAdd={async (entry) => {
              await fetch('/api/incentives-directory', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry),
              });
              await refreshPermanentDirectory();
            }}
            onUpdate={async (id, entry) => {
              await fetch(`/api/incentives-directory/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry),
              });
              await refreshPermanentDirectory();
            }}
            onDelete={async (id) => {
              await fetch(`/api/incentives-directory/${id}`, { method: 'DELETE' });
              await refreshPermanentDirectory();
            }}
          />
        )}

        {activeTab === 'settings' && (
          <FormulaSettingsPanel
            lang={lang}
            config={config}
            onChangeConfig={setConfig}
            onReapplyToTable={handleReapplyFormulas}
            hasRows={rows.length > 0}
          />
        )}
      </div>

      {badgeModalState && (
        <BadgeAssignmentModal
          lang={lang}
          sourceLabel={badgeModalState.sourceLabel}
          items={badgeModalItems}
          knownBadgeKeys={badgeModalKnownKeys}
          warnDuplicates={badgeModalState.target === 'incentives'}
          onSave={handleSaveBadgeModal}
          onClose={() => setBadgeModalState(null)}
        />
      )}
    </div>
  );
};
