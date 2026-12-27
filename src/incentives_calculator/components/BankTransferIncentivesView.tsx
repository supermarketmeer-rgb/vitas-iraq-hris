import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Landmark,
  Plus,
  Pencil,
  Trash2,
  Send,
  Download,
  Search,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RotateCcw,
  Save,
  X,
  Users,
  Calendar,
  Hash,
  Upload,
  Wand2,
} from 'lucide-react';
import ExcelJS from 'exceljs';
import { Employee } from '../../types';
import { AppLang } from '../utils/i18n';
import { normalizeBadgeKey } from '../utils/badgeRegistry';
import { matchEmployeeByFuzzyName, parseBankTransferPdfFile } from '../utils/bankTransferPdfParser';
import { normalizePdfArabicFuzzyKey } from '../utils/loanPaymentsPdfParser';

export interface BankTransferRow {
  id: string;
  badgeNo: string;
  employeeName: string;
  branch: string;
  visitDates: string;
  visitsCount: number;
  rewardAmount: number;
}

const STORAGE_KEY = 'hris_bank_transfer_incentives_v1';
const UNIT_REWARD_STORAGE_KEY = 'hris_bank_transfer_unit_reward_v1';
const DEFAULT_UNIT_REWARD_IQD = 20000;

function loadUnitReward(): number {
  try {
    const raw = localStorage.getItem(UNIT_REWARD_STORAGE_KEY);
    const n = raw ? Number(raw) : DEFAULT_UNIT_REWARD_IQD;
    return Number.isFinite(n) && n >= 0 ? n : DEFAULT_UNIT_REWARD_IQD;
  } catch {
    return DEFAULT_UNIT_REWARD_IQD;
  }
}

export const DEFAULT_BANK_TRANSFER_ROWS: BankTransferRow[] = [
  { id: 'bt-1', badgeNo: 'V1214', employeeName: 'بلال كاظم شاكر', branch: 'الحلة', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-2', badgeNo: 'V1006', employeeName: 'ضرغام عبد الرضا', branch: 'الحلة', visitDates: '18/10/2026, 19/10/2026, 21/10/2026', visitsCount: 3, rewardAmount: 60000 },
  { id: 'bt-3', badgeNo: 'V873', employeeName: 'همام جميل كتو', branch: 'الحلة', visitDates: '18/10/2026, 19/10/2026', visitsCount: 2, rewardAmount: 40000 },
  { id: 'bt-4', badgeNo: 'V204', employeeName: 'علي محمود محمد رضا', branch: 'المنصور', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-5', badgeNo: 'V636', employeeName: 'عبد الجبار ناصر خضير', branch: 'المنصور', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-6', badgeNo: 'V1236', employeeName: 'كريم حسين زكي', branch: 'المنصور', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-7', badgeNo: 'V101', employeeName: 'محمد مرشد كاظم', branch: 'المنصور', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-8', badgeNo: 'V91', employeeName: 'عزت شمخي جابر', branch: 'الوحدة', visitDates: '20/10/2026, 26/10/2026', visitsCount: 2, rewardAmount: 40000 },
  { id: 'bt-9', badgeNo: 'V1245', employeeName: 'مهند لواء ناجي', branch: 'الوحدة', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-10', badgeNo: 'V291', employeeName: 'حسن هادي حمزة', branch: 'الوحدة', visitDates: '20/10/2026, 26/10/2026', visitsCount: 2, rewardAmount: 40000 },
  { id: 'bt-11', badgeNo: 'V89', employeeName: 'علي سلمان علي', branch: 'الوحدة', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-12', badgeNo: 'V1106', employeeName: 'سعدون جلاوي نظيف', branch: 'النجف', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-13', badgeNo: 'V326', employeeName: 'عباس رزاق عبد الرزاق', branch: 'النجف', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-14', badgeNo: 'V894', employeeName: 'جعفر ضياء صالح', branch: 'النجف', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-15', badgeNo: 'V572', employeeName: 'عمار صاحب عبد', branch: 'النجف', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-16', badgeNo: 'V875', employeeName: 'علاء عزيز كاظم', branch: 'الديوانية', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-17', badgeNo: 'V598', employeeName: 'عامر احمد عبد الواحد', branch: 'الديوانية', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-18', badgeNo: 'V1381', employeeName: 'زين العابدين مهدي محلول', branch: 'الديوانية', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-19', badgeNo: 'V1231', employeeName: 'زينب رزاق اكريم', branch: 'الديوانية', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-20', badgeNo: 'V368', employeeName: 'احمد سعدي طه', branch: 'الحلة', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-21', badgeNo: 'V987', employeeName: 'محمد غسان علي', branch: 'الحلة', visitDates: '19/10/2026, 21/10/2026', visitsCount: 2, rewardAmount: 40000 },
  { id: 'bt-22', badgeNo: 'V892', employeeName: 'منتظر عبد الامير عباس', branch: 'كربلاء', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-23', badgeNo: 'V685', employeeName: 'ضياء نافع حميد', branch: 'كربلاء', visitDates: '18/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-24', badgeNo: 'V1068', employeeName: 'علي حسن محي', branch: 'الحلة', visitDates: '19/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-25', badgeNo: 'V749', employeeName: 'زيد هادي عيسى', branch: 'الحلة', visitDates: '19/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-26', badgeNo: 'V1216', employeeName: 'مصطفى باسم عبود', branch: 'الحلة', visitDates: '19/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-27', badgeNo: 'V1283', employeeName: 'حسون علي خضير', branch: 'الناصرية', visitDates: '21/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-28', badgeNo: 'V1268', employeeName: 'حسين زامل مشرف', branch: 'الناصرية', visitDates: '21/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-29', badgeNo: 'V1267', employeeName: 'علي عزيز نعمه', branch: 'الناصرية', visitDates: '21/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-30', badgeNo: 'V175', employeeName: 'يحيى مجيد جبوري', branch: 'الكوت', visitDates: '21/10/2026, 22/10/2026', visitsCount: 2, rewardAmount: 40000 },
  { id: 'bt-31', badgeNo: 'V1189', employeeName: 'محمد حسين علي', branch: 'الكوت', visitDates: '21/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-32', badgeNo: 'V983', employeeName: 'سعد كريم راشد', branch: 'الكوت', visitDates: '21/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-33', badgeNo: 'V294', employeeName: 'علي مهدي داود', branch: 'الوحدة', visitDates: '21/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-34', badgeNo: 'V177', employeeName: 'عبد المحسن منصور جابر', branch: 'الكوت', visitDates: '22/10/2026', visitsCount: 1, rewardAmount: 20000 },
  { id: 'bt-35', badgeNo: 'V1401', employeeName: 'ذو الفقار رزاق اغثيث', branch: 'الكوت', visitDates: '22/10/2026', visitsCount: 1, rewardAmount: 20000 },
];

function loadRows(): BankTransferRow[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BANK_TRANSFER_ROWS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BANK_TRANSFER_ROWS;
  } catch {
    return DEFAULT_BANK_TRANSFER_ROWS;
  }
}

interface BankTransferIncentivesViewProps {
  lang: AppLang;
  isDark: boolean;
  employees: Employee[];
  setActiveModuleId: (id: string) => void;
}

export const BankTransferIncentivesView: React.FC<BankTransferIncentivesViewProps> = ({
  lang,
  isDark,
  employees,
  setActiveModuleId,
}) => {
  const isAr = lang === 'ar';
  const [rows, setRows] = useState<BankTransferRow[]>(loadRows);
  const [unitRewardIqd, setUnitRewardIqd] = useState<number>(loadUnitReward);
  const [pdfImporting, setPdfImporting] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal state for Create / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Omit<BankTransferRow, 'id'>>({
    badgeNo: '',
    employeeName: '',
    branch: '',
    visitDates: '',
    visitsCount: 1,
    rewardAmount: loadUnitReward(),
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
    } catch { /* ignore */ }
  }, [rows]);

  useEffect(() => {
    try {
      localStorage.setItem(UNIT_REWARD_STORAGE_KEY, String(unitRewardIqd));
    } catch { /* ignore */ }
  }, [unitRewardIqd]);

  const branches = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.branch) set.add(r.branch);
    });
    return Array.from(set);
  }, [rows]);

  const filteredRows = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (branchFilter !== 'ALL' && r.branch !== branchFilter) return false;
      if (!term) return true;
      return (
        r.badgeNo.toLowerCase().includes(term) ||
        r.employeeName.toLowerCase().includes(term) ||
        r.branch.toLowerCase().includes(term) ||
        r.visitDates.toLowerCase().includes(term)
      );
    });
  }, [rows, searchQuery, branchFilter]);

  const totalVisits = useMemo(() => rows.reduce((s, r) => s + (Number(r.visitsCount) || 0), 0), [rows]);
  const totalReward = useMemo(() => rows.reduce((s, r) => s + (Number(r.rewardAmount) || 0), 0), [rows]);

  const openAddModal = () => {
    setEditingRowId(null);
    setFormState({
      badgeNo: '',
      employeeName: '',
      branch: '',
      visitDates: '',
      visitsCount: 1,
      rewardAmount: unitRewardIqd,
    });
    setModalOpen(true);
  };

  const handleImportPdf = async (file: File) => {
    setPdfImporting(true);
    setSyncFeedback(null);
    try {
      const parsed = await parseBankTransferPdfFile(file, employees, unitRewardIqd, DEFAULT_BANK_TRANSFER_ROWS);
      let addedCount = 0;
      let updatedCount = 0;
      let preservedCount = 0;

      setRows((prev) => {
        const next = prev.map((r) => ({ ...r }));
        const matchedExistingIndices = new Set<number>();

        for (const inc of parsed.rows) {
          const incBadge = normalizeBadgeKey(inc.badgeNo);
          const incNameKey = normalizePdfArabicFuzzyKey(inc.employeeName);

          const existingIdx = next.findIndex((ex) => {
            const exBadge = normalizeBadgeKey(ex.badgeNo);
            if (incBadge && exBadge && incBadge === exBadge) return true;
            const exNameKey = normalizePdfArabicFuzzyKey(ex.employeeName);
            return Boolean(incNameKey && exNameKey && incNameKey === exNameKey);
          });

          if (existingIdx !== -1) {
            matchedExistingIndices.add(existingIdx);
            const ex = next[existingIdx];
            next[existingIdx] = {
              ...ex,
              badgeNo: ex.badgeNo || inc.badgeNo,
              branch: ex.branch || inc.branch,
              visitDates: inc.visitDates || ex.visitDates,
              visitsCount: inc.visitsCount,
              rewardAmount: inc.rewardAmount,
            };
            updatedCount++;
          } else {
            next.push(inc);
            addedCount++;
          }
        }

        preservedCount = next.length - addedCount - updatedCount;
        return next;
      });

      setSyncFeedback({
        type: 'success',
        text: isAr
          ? `تم استيراد "${parsed.fileName}": أُضيف ${addedCount} موظفاً جديداً، وتم تحديث ${updatedCount} موظفاً موجوداً مع الاحتفاظ بأرقام البادج، وبقي ${preservedCount} سجلاً سابقاً دون حذف.`
          : `Imported "${parsed.fileName}": added ${addedCount} new staff, updated ${updatedCount} existing (Badge No preserved), and kept ${preservedCount} prior records.`,
      });
    } catch (err: any) {
      setSyncFeedback({
        type: 'error',
        text: err?.message || (isAr ? 'تعذر قراءة ملف PDF.' : 'Failed to parse PDF file.'),
      });
    } finally {
      setPdfImporting(false);
    }
  };

  const handleAutoMatchBadges = () => {
    let matchedCount = 0;
    setRows((prev) =>
      prev.map((r) => {
        const m = matchEmployeeByFuzzyName(r.employeeName, employees, DEFAULT_BANK_TRANSFER_ROWS);
        if (m) {
          matchedCount++;
          return {
            ...r,
            badgeNo: r.badgeNo || m.badgeNo,
            branch: r.branch || m.branch,
          };
        }
        return r;
      })
    );
    setSyncFeedback({
      type: 'success',
      text: isAr
        ? `تمت مطابقة وإضافة رقم البادج تلقائياً لـ ${matchedCount} موظفاً.`
        : `Auto-matched Badge No for ${matchedCount} employees.`,
    });
  };

  const handleApplyUnitRewardToAll = () => {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        rewardAmount: Math.max(0, Number(r.visitsCount) || 0) * unitRewardIqd,
      }))
    );
    setSyncFeedback({
      type: 'success',
      text: isAr
        ? `تم تحديث مبلغ المكافأة لجميع السجلات على أساس ${unitRewardIqd.toLocaleString('en-US')} د.ع للمرة الواحدة.`
        : `Updated all rows using ${unitRewardIqd.toLocaleString('en-US')} IQD per visit.`,
    });
  };

  const openEditModal = (row: BankTransferRow) => {
    setEditingRowId(row.id);
    setFormState({
      badgeNo: row.badgeNo,
      employeeName: row.employeeName,
      branch: row.branch,
      visitDates: row.visitDates,
      visitsCount: row.visitsCount,
      rewardAmount: row.rewardAmount,
    });
    setModalOpen(true);
  };

  const handleSelectEmployeeFromDirectory = (badgeNoInput: string) => {
    const key = normalizeBadgeKey(badgeNoInput);
    const matched = employees.find(
      (e) => normalizeBadgeKey(String(e.badgeNo || e.employeeId || '')) === key
    );
    setFormState((prev) => ({
      ...prev,
      badgeNo: badgeNoInput.toUpperCase(),
      employeeName: matched
        ? String(matched.fullNameAr || matched.name_ar || matched.fullName || prev.employeeName)
        : prev.employeeName,
      branch: matched ? String(matched.branch || matched.office || prev.branch) : prev.branch,
    }));
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.employeeName.trim() || !formState.badgeNo.trim()) return;

    const cleanRow: Omit<BankTransferRow, 'id'> = {
      badgeNo: formState.badgeNo.trim().toUpperCase(),
      employeeName: formState.employeeName.trim(),
      branch: formState.branch.trim(),
      visitDates: formState.visitDates.trim(),
      visitsCount: Math.max(0, Number(formState.visitsCount) || 0),
      rewardAmount: Math.max(0, Number(formState.rewardAmount) || 0),
    };

    if (editingRowId) {
      setRows((prev) => prev.map((r) => (r.id === editingRowId ? { ...r, ...cleanRow } : r)));
    } else {
      setRows((prev) => [...prev, { id: `bt-${Date.now()}`, ...cleanRow }]);
    }
    setModalOpen(false);
  };

  const handleDeleteRow = (row: BankTransferRow) => {
    if (!window.confirm(isAr ? `هل أنت متأكد من حذف (${row.employeeName})؟` : `Delete ${row.employeeName}?`)) {
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== row.id));
  };

  const handleResetDefaults = () => {
    if (!window.confirm(isAr ? 'استعادة الجدول الافتراضي (35 موظفاً)؟' : 'Restore default 35 rows?')) {
      return;
    }
    setRows(DEFAULT_BANK_TRANSFER_ROWS);
  };

  const handleSyncToVariableAllowances = () => {
    try {
      const empByBadge = new Map<string, Employee>();
      employees.forEach((emp) => {
        const bKey = normalizeBadgeKey(String(emp.badgeNo || emp.employeeId || ''));
        if (bKey) empByBadge.set(bKey, emp);
      });

      const savedAdjRaw = localStorage.getItem('vitas_payroll_manual_adjustments');
      const adjustments: Record<string, any> = savedAdjRaw ? JSON.parse(savedAdjRaw) : {};

      const savedCommRaw = localStorage.getItem('vitas_payroll_cell_comments');
      const cellComments: Record<string, any> = savedCommRaw ? JSON.parse(savedCommRaw) : {};

      // Aggregate by employee badge in case a badge appears on multiple rows
      const totalsByBadge = new Map<string, { reward: number; visits: number; dates: string[] }>();
      rows.forEach((r) => {
        const bKey = normalizeBadgeKey(r.badgeNo);
        if (!bKey) return;
        const cur = totalsByBadge.get(bKey) || { reward: 0, visits: 0, dates: [] };
        cur.reward += Number(r.rewardAmount) || 0;
        cur.visits += Number(r.visitsCount) || 0;
        if (r.visitDates) cur.dates.push(r.visitDates);
        totalsByBadge.set(bKey, cur);
      });

      let matchedCount = 0;
      let unmatchedBadges: string[] = [];
      let syncedTotal = 0;

      totalsByBadge.forEach((info, bKey) => {
        const emp = empByBadge.get(bKey);
        if (!emp) {
          unmatchedBadges.push(bKey.toUpperCase());
          return;
        }
        const empId = String(emp.id);
        const curAdj = adjustments[empId] || {};
        const prevBank = Number(curAdj._bankTransferSynced || 0);
        const prevTarget = curAdj._bankTransferTarget || (prevBank > 0 ? 'bonus' : '');

        const nextAdj: Record<string, any> = { ...curAdj };

        // Clean up any previous bank-transfer amount/note from incentives or fixed_incentives
        if (prevBank > 0 && prevTarget === 'incentives') {
          const cleaned = Math.max(0, Number(curAdj.incentives || 0) - prevBank);
          nextAdj.incentives = cleaned;
          nextAdj.incentivesOverride = cleaned;
          if (cellComments[`${empId}_incentives`]?.author === 'حوافز نقل الأموال') {
            delete cellComments[`${empId}_incentives`];
          }
        } else if (prevBank > 0 && prevTarget === 'fixed_incentives') {
          const baseFixed = Math.max(
            0,
            Number(curAdj.fixedIncentives ?? (emp as any).incentivesFixed ?? (emp as any).fixed_incentives ?? 0) - prevBank
          );
          nextAdj.fixedIncentives = baseFixed;
          if (cellComments[`${empId}_fixed_incentives`]?.author === 'حوافز نقل الأموال') {
            delete cellComments[`${empId}_fixed_incentives`];
          }
        }

        const prevInBonus = prevTarget === 'bonus' ? prevBank : 0;
        const curBonus = Number(
          curAdj.bonusOverride !== undefined
            ? curAdj.bonusOverride
            : (curAdj.bonus ?? curAdj.bonusExtra ?? 0)
        );
        const baseBonus = Math.max(0, curBonus - prevInBonus);
        const updatedBonus = baseBonus + info.reward;

        adjustments[empId] = {
          ...nextAdj,
          bonus: updatedBonus,
          bonusOverride: updatedBonus,
          _bankTransferSynced: info.reward,
          _bankTransferTarget: 'bonus',
        };

        cellComments[`${empId}_bonus`] = {
          empId,
          fieldKey: 'bonus',
          value: updatedBonus,
          note: `مكافآت نقل الأموال من المصرف (${info.visits} مراجعة: ${info.dates.join('، ')}) - ${info.reward.toLocaleString('en-US')} د.ع`,
          author: 'حوافز نقل الأموال',
          updatedAt: new Date().toISOString(),
        };

        matchedCount++;
        syncedTotal += info.reward;
      });

      localStorage.setItem('vitas_payroll_manual_adjustments', JSON.stringify(adjustments));
      localStorage.setItem('vitas_payroll_cell_comments', JSON.stringify(cellComments));
      window.dispatchEvent(new Event('vitas_payroll_adjustments_updated'));

      setSyncFeedback({
        type: 'success',
        text: isAr
          ? `تم ترحيل مبالغ نقل الأموال وملاحظاتها لـ ${matchedCount} موظفاً إلى العلاوات المتغيرة في البيرول بإجمالي ${syncedTotal.toLocaleString('en-US')} د.ع.${unmatchedBadges.length > 0 ? ` (لم يتم العثور على البادج: ${unmatchedBadges.join(', ')})` : ''}`
          : `Synced bank transfer amounts & notes for ${matchedCount} staff to Payroll Variable Allowances (Total: ${syncedTotal.toLocaleString('en-US')} IQD).`,
      });
    } catch (err: any) {
      setSyncFeedback({
        type: 'error',
        text: err?.message || (isAr ? 'حدث خطأ أثناء الترحيل' : 'Failed to sync'),
      });
    }
  };

  const handleExportExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Vitas Iraq HRIS';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Bank Cash Transfer Bonus', {
      views: [{ state: 'frozen', ySplit: 1, activeCell: 'A2' }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    const cols = [
      { header: isAr ? 'ت' : 'No.', key: 'no', width: 8, align: 'center' },
      { header: isAr ? 'رقم البادج' : 'Badge No.', key: 'badgeNo', width: 14, align: 'center' },
      { header: isAr ? 'اسم الموظف' : 'Employee Name', key: 'employeeName', width: 32, align: isAr ? 'right' : 'left' },
      { header: isAr ? 'الفرع' : 'Branch', key: 'branch', width: 18, align: 'center' },
      { header: isAr ? 'تاريخ المراجعة' : 'Visit Date(s)', key: 'visitDates', width: 32, align: 'center' },
      { header: isAr ? 'عدد المراجعات' : 'Visits Count', key: 'visitsCount', width: 16, align: 'center', isCount: true },
      { header: isAr ? 'مبلغ المكافأة (د.ع)' : 'Reward Amount (IQD)', key: 'rewardAmount', width: 22, align: 'right', isMoney: true },
    ];

    worksheet.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.width }));

    const headerRow = worksheet.getRow(1);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } };
      cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: false };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF0369A1' } },
        bottom: { style: 'medium', color: { argb: 'FF0369A1' } },
        left: { style: 'thin', color: { argb: 'FF38BDF8' } },
        right: { style: 'thin', color: { argb: 'FF38BDF8' } },
      };
    });

    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, filteredRows.length + 1), column: cols.length },
    };

    const empByBadge = new Map<string, Employee>();
    employees.forEach((emp) => {
      const bKey = normalizeBadgeKey(String(emp.badgeNo || emp.employeeId || ''));
      if (bKey) empByBadge.set(bKey, emp);
    });

    filteredRows.forEach((r, idx) => {
      const isEven = idx % 2 === 1;
      const matched = empByBadge.get(normalizeBadgeKey(r.badgeNo));
      const displayName = !isAr && matched
        ? String(matched.fullName || (matched as any).full_name_en || r.employeeName)
        : r.employeeName;
      const displayBranch = !isAr && matched
        ? String((matched as any).branchEn || (matched as any).branch_en || matched.branch || r.branch)
        : r.branch;

      const added = worksheet.addRow({
        no: idx + 1,
        badgeNo: r.badgeNo,
        employeeName: displayName,
        branch: displayBranch,
        visitDates: r.visitDates,
        visitsCount: Number(r.visitsCount || 0),
        rewardAmount: Number(r.rewardAmount || 0),
      });
      added.height = 22;
      added.eachCell((cell, colNumber) => {
        const colDef = cols[colNumber - 1];
        if (!colDef) return;
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: colDef.key === 'badgeNo' || Boolean(colDef.isMoney),
          color: { argb: colDef.isMoney ? 'FF047857' : 'FF0F172A' },
        };
        cell.alignment = { vertical: 'middle', horizontal: (colDef.align as any) || 'left' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
        if (isEven) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        if (colDef.isMoney) {
          cell.numFmt = '#,##0';
        } else if (colDef.isCount) {
          cell.numFmt = '#,##0';
        }
      });
    });

    const totalRowIndex = filteredRows.length + 2;
    const totalRow = worksheet.addRow({
      no: '',
      badgeNo: '',
      employeeName: isAr ? 'المجموع الكلي' : 'Totals / المجموع',
      branch: '',
      visitDates: '',
      visitsCount: { formula: `SUM(F2:F${totalRowIndex - 1})` },
      rewardAmount: { formula: `SUM(G2:G${totalRowIndex - 1})` },
    });
    totalRow.height = 25;
    totalRow.eachCell((cell, colNumber) => {
      const colDef = cols[colNumber - 1];
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
      cell.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', horizontal: (colDef?.align as any) || 'center' };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'double', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
      if (colDef?.isMoney || colDef?.isCount) {
        cell.numFmt = '#,##0';
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Bank_Cash_Transfer_Incentives.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-slate-900/70 border-white/10' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h2 className={`text-base sm:text-lg font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isAr ? 'مكافآت نقل الأموال من المصرف' : 'Bank Cash Transfer Bonus'}
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr
                ? `جدول مراجعات نقل الأموال من المصرف (${unitRewardIqd.toLocaleString('en-US')} د.ع لكل مراجعة) مع استيراد PDF ومطابقة البادج تلقائياً وتعديل كامل وترحيل للبيرول`
                : `Bank transfer visits table (${unitRewardIqd.toLocaleString('en-US')} IQD/visit) with PDF import, auto Badge matching, full CRUD & Payroll sync`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportPdf(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={pdfImporting}
            onClick={() => pdfInputRef.current?.click()}
            style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 !text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4 !text-white" style={{ color: '#ffffff' }} />
            <span className="!text-white" style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}>
              {pdfImporting ? (isAr ? 'جاري قراءة PDF...' : 'Importing PDF...') : isAr ? 'استيراد من PDF' : 'Upload PDF'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleAutoMatchBadges}
            title={isAr ? 'مطابقة أرقام البادج تلقائياً بالاسم' : 'Auto-match Badge No by name'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? 'bg-slate-800 border-white/10 text-amber-300 hover:bg-slate-700'
                : 'bg-white border-amber-300 text-amber-700 hover:bg-amber-50'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'مطابقة البادج' : 'Auto Badge'}</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 !text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 !text-white" style={{ color: '#ffffff' }} />
            <span className="!text-white" style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}>{isAr ? 'إضافة موظف' : 'Add Row'}</span>
          </button>

          <button
            type="button"
            onClick={handleSyncToVariableAllowances}
            style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 !text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            <Send className="w-4 h-4 !text-white" style={{ color: '#ffffff' }} />
            <span className="!text-white" style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}>{isAr ? 'ترحيل إلى العلاوات المتغيرة في البيرول' : 'Sync to Variable Allowances'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModuleId('payroll-mgmt')}
            style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 !text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 !text-white" style={{ color: '#ffffff' }} />
            <span className="!text-white" style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }}>{isAr ? 'معاينة مسير الرواتب' : 'View in Payroll'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? 'bg-slate-800 border-white/10 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>{isAr ? 'تصدير Excel' : 'Export Excel'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            title={isAr ? 'استعادة البيانات الافتراضية' : 'Reset defaults'}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? 'bg-slate-800 border-white/10 text-slate-300 hover:bg-slate-700'
                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {syncFeedback && (
        <div
          className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            syncFeedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {syncFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{syncFeedback.text}</span>
          </div>
          <button type="button" onClick={() => setSyncFeedback(null)} className="px-2 py-0.5 rounded hover:bg-black/10 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Summary KPIs + Configurable Per-Visit Amount */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? 'عدد الموظفين في القائمة' : 'Total Staff'}</span>
            <Users className="w-4 h-4 text-teal-500" />
          </div>
          <p className={`text-2xl font-black mt-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>{rows.length}</p>
        </div>

        <div className={`rounded-2xl border p-4 ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? 'إجمالي عدد المراجعات' : 'Total Visits'}</span>
            <Calendar className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black mt-1 font-mono text-amber-600 dark:text-amber-400">{totalVisits}</p>
        </div>

        <div className={`rounded-2xl border p-4 ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? 'إجمالي مبالغ المكافآت' : 'Total Rewards'}</span>
            <Hash className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black mt-1 font-mono text-emerald-600 dark:text-emerald-400">
            {totalReward.toLocaleString('en-US')} <span className="text-xs font-bold">{isAr ? 'د.ع' : 'IQD'}</span>
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="text-xs text-slate-500 font-bold mb-1.5">
            {isAr ? 'مبلغ الاستحصال للمرة الواحدة (د.ع)' : 'Reward per Visit (IQD)'}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              step={1000}
              value={unitRewardIqd}
              onChange={(e) => setUnitRewardIqd(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-sm font-mono font-bold ${
                isDark ? 'bg-slate-800 border-white/15 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
            <button
              type="button"
              onClick={handleApplyUnitRewardToAll}
              style={{ backgroundColor: '#0d9488', color: '#ffffff', WebkitTextFillColor: '#ffffff' }}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 !text-white text-[11px] font-bold whitespace-nowrap shadow-sm transition-all cursor-pointer"
            >
              {isAr ? 'تطبيق' : 'Apply'}
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isAr ? 'بحث برقم البادج، الاسم، الفرع، أو التاريخ...' : 'Search by badge, name, branch, date...'}
            className={`w-full pr-9 pl-3 py-2 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
              isDark
                ? 'bg-slate-900 border-white/10 text-white placeholder:text-slate-500'
                : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
            }`}
          />
        </div>

        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className={`px-3 py-2 rounded-xl border text-xs font-bold focus:outline-none cursor-pointer ${
            isDark
              ? 'bg-slate-900 border-white/10 text-white'
              : 'bg-white border-slate-300 text-slate-800'
          }`}
        >
          <option value="ALL">{isAr ? 'كل الفروع' : 'All Branches'}</option>
          {branches.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className={`overflow-x-auto rounded-2xl border ${isDark ? 'border-white/10' : 'border-slate-300'}`}>
        <table className="w-full text-xs border-collapse" dir={isAr ? 'rtl' : 'ltr'}>
          <thead style={{ backgroundColor: '#0284c7' }} className="text-white font-bold">
            <tr style={{ backgroundColor: '#0284c7' }}>
              <th className="p-3 text-center border-r border-sky-600/40 w-12" style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'ت' : 'No.'}</th>
              <th className="p-3 text-center border-r border-sky-600/40 w-28" style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'رقم البادج' : 'Badge No.'}</th>
              <th className={`p-3 ${isAr ? 'text-right' : 'text-left'} border-r border-sky-600/40`} style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'اسم الموظف' : 'Employee Name'}</th>
              <th className="p-3 text-center border-r border-sky-600/40" style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'الفرع' : 'Branch'}</th>
              <th className="p-3 text-center border-r border-sky-600/40" style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'تاريخ المراجعة' : 'Visit Date(s)'}</th>
              <th className="p-3 text-center border-r border-sky-600/40 w-28" style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'عدد المراجعات' : 'Visits Count'}</th>
              <th className="p-3 text-center border-r border-sky-600/40 w-40" style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'مبلغ المكافأة' : 'Reward Amount (IQD)'}</th>
              <th className="p-3 text-center w-24" style={{ backgroundColor: '#0284c7', color: '#ffffff' }}>{isAr ? 'إجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isDark ? 'divide-white/5 text-slate-200' : 'divide-slate-200 text-slate-900'}`}>
            {filteredRows.map((row, idx) => {
              const matchedEmp = !isAr
                ? employees.find((e) => normalizeBadgeKey(String(e.badgeNo || e.employeeId || '')) === normalizeBadgeKey(row.badgeNo))
                : undefined;
              const displayName = !isAr && matchedEmp
                ? String(matchedEmp.fullName || (matchedEmp as any).full_name_en || row.employeeName)
                : row.employeeName;
              const displayBranch = !isAr && matchedEmp
                ? String((matchedEmp as any).branchEn || (matchedEmp as any).branch_en || matchedEmp.branch || row.branch)
                : row.branch;
              return (
              <tr
                key={row.id}
                className={
                  isDark
                    ? 'hover:bg-slate-800/60'
                    : idx % 2 === 0
                      ? 'bg-white hover:bg-slate-50'
                      : 'bg-slate-50/70 hover:bg-slate-100'
                }
              >
                <td className="p-2.5 text-center font-mono text-slate-500 border-r border-slate-200 dark:border-white/5">{idx + 1}</td>
                <td className="p-2.5 text-center font-mono font-bold border-r border-slate-200 dark:border-white/5">
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                    {row.badgeNo}
                  </span>
                </td>
                <td className="p-2.5 font-bold border-r border-slate-200 dark:border-white/5">{displayName}</td>
                <td className="p-2.5 text-center border-r border-slate-200 dark:border-white/5">{displayBranch}</td>
                <td className="p-2.5 text-center font-mono border-r border-slate-200 dark:border-white/5" dir="ltr">{row.visitDates}</td>
                <td className="p-2.5 text-center font-mono font-bold border-r border-slate-200 dark:border-white/5">{row.visitsCount}</td>
                <td className="p-2.5 text-center font-mono font-extrabold text-emerald-700 dark:text-emerald-400 border-r border-slate-200 dark:border-white/5">
                  {Number(row.rewardAmount || 0).toLocaleString('en-US')}
                </td>
                <td className="p-2.5 text-center">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(row)}
                      title={isAr ? 'تعديل' : 'Edit'}
                      className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-500/10 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row)}
                      title={isAr ? 'حذف' : 'Delete'}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
          <tfoot className={`font-extrabold border-t-2 ${isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-slate-100 border-slate-300 text-slate-900'}`}>
            <tr>
              <td colSpan={5} className="p-3 text-center">
                {isAr ? 'المجموع الكلي' : 'Grand Total'} ({filteredRows.length})
              </td>
              <td className="p-3 text-center font-mono">
                {filteredRows.reduce((s, r) => s + (Number(r.visitsCount) || 0), 0)}
              </td>
              <td className="p-3 text-center font-mono text-emerald-700 dark:text-emerald-400">
                {filteredRows.reduce((s, r) => s + (Number(r.rewardAmount) || 0), 0).toLocaleString('en-US')}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`rounded-3xl border max-w-md w-full p-6 space-y-4 shadow-2xl ${isDark ? 'bg-[#111827] border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <h3 className="text-base font-bold flex items-center gap-2">
                <Landmark className="w-5 h-5 text-amber-500" />
                <span>{editingRowId ? (isAr ? 'تعديل سجل نقل أموال' : 'Edit Entry') : (isAr ? 'إضافة موظف نقل أموال' : 'Add Entry')}</span>
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-black/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">{isAr ? 'رقم البادج *' : 'Badge No *'}</label>
                <input
                  type="text"
                  required
                  value={formState.badgeNo}
                  onChange={(e) => handleSelectEmployeeFromDirectory(e.target.value)}
                  placeholder="V1214"
                  className={`w-full px-3 py-2 rounded-xl border font-mono ${isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className="font-bold block mb-1">{isAr ? 'اسم الموظف *' : 'Employee Name *'}</label>
                <input
                  type="text"
                  required
                  value={formState.employeeName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const matched = !formState.badgeNo ? matchEmployeeByFuzzyName(val, employees, DEFAULT_BANK_TRANSFER_ROWS) : null;
                    setFormState((p) => ({
                      ...p,
                      employeeName: val,
                      badgeNo: p.badgeNo || matched?.badgeNo || '',
                      branch: p.branch || matched?.branch || '',
                    }));
                  }}
                  className={`w-full px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className="font-bold block mb-1">{isAr ? 'الفرع' : 'Branch'}</label>
                <input
                  type="text"
                  value={formState.branch}
                  onChange={(e) => setFormState((p) => ({ ...p, branch: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className="font-bold block mb-1">{isAr ? 'تاريخ المراجعة' : 'Visit Date(s)'}</label>
                <input
                  type="text"
                  value={formState.visitDates}
                  onChange={(e) => setFormState((p) => ({ ...p, visitDates: e.target.value }))}
                  placeholder="18/10/2026"
                  dir="ltr"
                  className={`w-full px-3 py-2 rounded-xl border font-mono ${isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">{isAr ? 'عدد المراجعات' : 'Visits Count'}</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.visitsCount}
                    onChange={(e) => {
                      const cnt = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                      setFormState((p) => ({ ...p, visitsCount: cnt, rewardAmount: cnt * unitRewardIqd }));
                    }}
                    className={`w-full px-3 py-2 rounded-xl border font-mono ${isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">{isAr ? 'مبلغ المكافأة (د.ع)' : 'Reward Amount (IQD)'}</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={formState.rewardAmount}
                    onChange={(e) => setFormState((p) => ({ ...p, rewardAmount: Math.max(0, parseInt(e.target.value || '0', 10) || 0) }))}
                    className={`w-full px-3 py-2 rounded-xl border font-mono ${isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
              </div>

              <div className={`flex justify-end gap-2 pt-3 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold shadow-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ' : 'Save'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
