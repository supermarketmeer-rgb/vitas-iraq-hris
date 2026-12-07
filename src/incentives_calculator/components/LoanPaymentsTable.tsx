import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Search,
  ArrowUpDown,
  Download,
  RotateCcw,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
  Check,
  Pencil,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import {
  IncentiveRow,
  LoanPaymentRow,
  LoanPaymentsMeta,
} from '../types/incentives';
import {
  getNextAvailableBadge,
  normalizeBadgeKey,
} from '../utils/badgeRegistry';
import { formatAmount2 } from '../utils/formatters';
import { AppLang, TRANSLATIONS } from '../utils/i18n';

interface LoanPaymentsTableProps {
  lang: AppLang;
  rows: LoanPaymentRow[];
  meta: LoanPaymentsMeta;
  incentiveRows: IncentiveRow[];
  isImporting?: boolean;
  importNotice?: string | null;
  importError?: string | null;
  onImportFile: (file: File) => Promise<void>;
  onAddRow: (row: LoanPaymentRow) => void;
  onUpdateRow: (id: string, patch: Partial<LoanPaymentRow>) => void;
  onDeleteRows: (ids: string[]) => void;
  onResetDefault: () => void;
  onExportFormatted: () => void;
  onOpenBadgeModal?: () => void;
}

type SortKey =
  | 'badgeNo'
  | 'loanNumber'
  | 'clientName'
  | 'paymentDate'
  | 'dueDate'
  | 'installmentNumber'
  | 'allocatedPayment'
  | 'principal'
  | 'sourcePayment'
  | 'overpayments'
  | 'interest'
  | 'penalties'
  | 'fees'
  | 'lateFeeDue'
  | 'additionalInterest'
  | 'transactionMode'
  | 'receiptNumber'
  | 'note'
  | 'transactionId'
  | 'providerInfo';

const NUMERIC_FIELDS = new Set<SortKey>([
  'installmentNumber',
  'allocatedPayment',
  'principal',
  'overpayments',
  'interest',
  'penalties',
  'fees',
  'lateFeeDue',
]);

export const LoanPaymentsTable: React.FC<LoanPaymentsTableProps> = ({
  lang,
  rows,
  meta,
  incentiveRows,
  isImporting = false,
  importNotice,
  importError,
  onImportFile,
  onAddRow,
  onUpdateRow,
  onDeleteRows,
  onResetDefault,
  onExportFormatted,
  onOpenBadgeModal,
}) => {
  const t = TRANSLATIONS[lang].payments;
  const missingBadgeCount = useMemo(
    () => rows.filter((r) => !r.badgeNo.trim()).length,
    [rows]
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Inline editing
  const [editingCell, setEditingCell] = useState<{
    id: string;
    field: SortKey;
  } | null>(null);
  const [editValue, setEditValue] = useState('');

  // Modal state
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [modalRowId, setModalRowId] = useState<string | null>(null);
  const [badgeManuallyEdited, setBadgeManuallyEdited] = useState(false);

  const [formBadgeNo, setFormBadgeNo] = useState('');
  const [formLoanNumber, setFormLoanNumber] = useState('');
  const [formClientName, setFormClientName] = useState('');
  const [formPaymentDate, setFormPaymentDate] = useState('30-Nov-2026');
  const [formDueDate, setFormDueDate] = useState('01-Dec-2026');
  const [formInstallmentNumber, setFormInstallmentNumber] = useState<number>(1);
  const [formAllocatedPayment, setFormAllocatedPayment] = useState<number>(0);
  const [formPrincipal, setFormPrincipal] = useState<number>(0);
  const [formSourcePayment, setFormSourcePayment] = useState('');
  const [formOverpayments, setFormOverpayments] = useState<number>(0);
  const [formInterest, setFormInterest] = useState<number>(0);
  const [formPenalties, setFormPenalties] = useState<number>(0);
  const [formFees, setFormFees] = useState<number>(0);
  const [formLateFeeDue, setFormLateFeeDue] = useState<number>(0);
  const [formAdditionalInterest, setFormAdditionalInterest] = useState('');
  const [formTransactionMode, setFormTransactionMode] = useState('Other');
  const [formReceiptNumber, setFormReceiptNumber] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formTransactionId, setFormTransactionId] = useState('');
  const [formProviderInfo, setFormProviderInfo] = useState('');

  const modes = useMemo(() => {
    const counts = new Map<string, number>();
    rows.forEach((r) => {
      const m = r.transactionMode || 'Other';
      counts.set(m, (counts.get(m) || 0) + 1);
    });
    return Array.from(counts.entries());
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (modeFilter !== 'ALL' && (r.transactionMode || 'Other') !== modeFilter) {
        return false;
      }
      if (q) {
        const hit =
          r.badgeNo.toLowerCase().includes(q) ||
          r.loanNumber.toLowerCase().includes(q) ||
          r.clientName.toLowerCase().includes(q) ||
          r.receiptNumber.toLowerCase().includes(q) ||
          r.transactionId.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    if (!sortKey) return list;

    return [...list].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [rows, search, modeFilter, sortKey, sortAsc]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        allocatedPayment: acc.allocatedPayment + r.allocatedPayment,
        principal: acc.principal + r.principal,
        overpayments: acc.overpayments + r.overpayments,
        interest: acc.interest + r.interest,
        penalties: acc.penalties + r.penalties,
        fees: acc.fees + r.fees,
        lateFeeDue: acc.lateFeeDue + r.lateFeeDue,
      }),
      {
        allocatedPayment: 0,
        principal: 0,
        overpayments: 0,
        interest: 0,
        penalties: 0,
        fees: 0,
        lateFeeDue: 0,
      }
    );
  }, [filteredRows]);

  const findClientNameByBadge = (badgeNo: string): string | null => {
    const bKey = normalizeBadgeKey(badgeNo);
    if (!bKey) return null;
    const existingPayment = rows.find(
      (r) => normalizeBadgeKey(r.badgeNo) === bKey
    );
    return existingPayment?.clientName || null;
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const startInlineEdit = (row: LoanPaymentRow, field: SortKey) => {
    setEditingCell({ id: row.id, field });
    setEditValue(String(row[field] ?? ''));
  };

  const commitInlineEdit = () => {
    if (!editingCell) return;
    const { id, field } = editingCell;
    const existing = rows.find((r) => r.id === id);
    if (!existing) {
      setEditingCell(null);
      return;
    }

    const patch: Partial<LoanPaymentRow> = {};
    if (NUMERIC_FIELDS.has(field)) {
      const num = Math.max(0, Number(editValue) || 0);
      if (field === 'installmentNumber') {
        patch.installmentNumber = Math.max(1, Math.round(num));
      } else {
        (patch as Record<string, number>)[field] = Math.round(num * 100) / 100;
      }
    } else {
      const trimmed = editValue.trim();
      if (field === 'badgeNo') {
        patch.badgeNo = trimmed || existing.badgeNo;
      } else if (field === 'clientName') {
        patch.clientName = trimmed || existing.clientName;
      } else if (field === 'loanNumber') {
        patch.loanNumber = trimmed || existing.loanNumber;
      } else {
        (patch as Record<string, string>)[field] = trimmed;
      }
    }

    onUpdateRow(id, patch);
    setEditingCell(null);
  };

  const openAddModal = () => {
    setModalMode('add');
    setModalRowId(null);
    setBadgeManuallyEdited(false);
    setFormBadgeNo(getNextAvailableBadge([...rows, ...incentiveRows]));
    setFormLoanNumber('');
    setFormClientName('');
    setFormPaymentDate('30-Nov-2026');
    setFormDueDate('01-Dec-2026');
    setFormInstallmentNumber(1);
    setFormAllocatedPayment(0);
    setFormPrincipal(0);
    setFormSourcePayment('');
    setFormOverpayments(0);
    setFormInterest(0);
    setFormPenalties(0);
    setFormFees(0);
    setFormLateFeeDue(0);
    setFormAdditionalInterest('');
    setFormTransactionMode('Other');
    setFormReceiptNumber('');
    setFormNote('');
    setFormTransactionId('');
    setFormProviderInfo('');
  };

  const openEditModal = (row: LoanPaymentRow) => {
    setModalMode('edit');
    setModalRowId(row.id);
    setBadgeManuallyEdited(true);
    setFormBadgeNo(row.badgeNo);
    setFormLoanNumber(row.loanNumber);
    setFormClientName(row.clientName);
    setFormPaymentDate(row.paymentDate);
    setFormDueDate(row.dueDate);
    setFormInstallmentNumber(row.installmentNumber);
    setFormAllocatedPayment(row.allocatedPayment);
    setFormPrincipal(row.principal);
    setFormSourcePayment(row.sourcePayment);
    setFormOverpayments(row.overpayments);
    setFormInterest(row.interest);
    setFormPenalties(row.penalties);
    setFormFees(row.fees);
    setFormLateFeeDue(row.lateFeeDue);
    setFormAdditionalInterest(row.additionalInterest);
    setFormTransactionMode(row.transactionMode);
    setFormReceiptNumber(row.receiptNumber);
    setFormNote(row.note);
    setFormTransactionId(row.transactionId);
    setFormProviderInfo(row.providerInfo);
  };

  const handleModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formClientName.trim()) return;

    const cleanBadge =
      formBadgeNo.trim() || getNextAvailableBadge([...rows, ...incentiveRows]);

    if (modalMode === 'add') {
      const newRow: LoanPaymentRow = {
        id: `loan-pay-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        badgeNo: cleanBadge,
        loanNumber: formLoanNumber.trim(),
        clientName: formClientName.trim(),
        paymentDate: formPaymentDate.trim(),
        dueDate: formDueDate.trim(),
        installmentNumber: Math.max(1, Math.round(formInstallmentNumber) || 1),
        allocatedPayment: Math.round(formAllocatedPayment * 100) / 100,
        principal: Math.round(formPrincipal * 100) / 100,
        sourcePayment: formSourcePayment.trim(),
        overpayments: Math.round(formOverpayments * 100) / 100,
        interest: Math.round(formInterest * 100) / 100,
        penalties: Math.round(formPenalties * 100) / 100,
        fees: Math.round(formFees * 100) / 100,
        lateFeeDue: Math.round(formLateFeeDue * 100) / 100,
        additionalInterest: formAdditionalInterest.trim(),
        transactionMode: formTransactionMode.trim() || 'Other',
        receiptNumber: formReceiptNumber.trim(),
        note: formNote.trim(),
        transactionId: formTransactionId.trim(),
        providerInfo: formProviderInfo.trim(),
      };
      onAddRow(newRow);
    } else if (modalMode === 'edit' && modalRowId) {
      onUpdateRow(modalRowId, {
        badgeNo: cleanBadge,
        loanNumber: formLoanNumber.trim(),
        clientName: formClientName.trim(),
        paymentDate: formPaymentDate.trim(),
        dueDate: formDueDate.trim(),
        installmentNumber: Math.max(1, Math.round(formInstallmentNumber) || 1),
        allocatedPayment: Math.round(formAllocatedPayment * 100) / 100,
        principal: Math.round(formPrincipal * 100) / 100,
        sourcePayment: formSourcePayment.trim(),
        overpayments: Math.round(formOverpayments * 100) / 100,
        interest: Math.round(formInterest * 100) / 100,
        penalties: Math.round(formPenalties * 100) / 100,
        fees: Math.round(formFees * 100) / 100,
        lateFeeDue: Math.round(formLateFeeDue * 100) / 100,
        additionalInterest: formAdditionalInterest.trim(),
        transactionMode: formTransactionMode.trim() || 'Other',
        receiptNumber: formReceiptNumber.trim(),
        note: formNote.trim(),
        transactionId: formTransactionId.trim(),
        providerInfo: formProviderInfo.trim(),
      });
    }

    setModalMode(null);
  };

  const toggleAllVisible = () => {
    if (
      filteredRows.length > 0 &&
      filteredRows.every((r) => selectedIds.has(r.id))
    ) {
      const next = new Set(selectedIds);
      filteredRows.forEach((r) => next.delete(r.id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      filteredRows.forEach((r) => next.add(r.id));
      setSelectedIds(next);
    }
  };

  const toggleRowSelection = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".xlsx,.xls,.xlsm,.xlsb,.csv,.pdf,application/pdf"
      className="hidden"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) void onImportFile(file);
        e.target.value = '';
      }}
    />
  );

  if (rows.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-4">
        {hiddenFileInput}
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t.emptyTitle}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.emptyDesc}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{isImporting ? t.importingBtn : t.importBtn}</span>
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.emptyResetBtn}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.emptyAddBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  const columns: Array<{ key: SortKey; label: string; numeric: boolean; minW?: string }> = [
    { key: 'badgeNo', label: 'Badge No', numeric: false },
    { key: 'loanNumber', label: 'Loan Number', numeric: false },
    { key: 'clientName', label: "Client's Name", numeric: false, minW: 'min-w-[190px]' },
    { key: 'paymentDate', label: 'Payment Date', numeric: false },
    { key: 'dueDate', label: 'Due Date', numeric: false },
    { key: 'installmentNumber', label: 'Installment Number', numeric: true },
    { key: 'allocatedPayment', label: 'Allocated Payment', numeric: true },
    { key: 'principal', label: 'Principal', numeric: true },
    { key: 'sourcePayment', label: 'Source Payment', numeric: false },
    { key: 'overpayments', label: 'Overpayments', numeric: true },
    { key: 'interest', label: 'Interest', numeric: true },
    { key: 'penalties', label: 'Penalties', numeric: true },
    { key: 'fees', label: 'Fees', numeric: true },
    { key: 'lateFeeDue', label: 'Late Fee Due', numeric: true },
    { key: 'additionalInterest', label: 'Additional Interest', numeric: false },
    { key: 'transactionMode', label: 'Transaction mode', numeric: false },
    { key: 'receiptNumber', label: 'Receipt Number', numeric: false },
    { key: 'note', label: 'Note', numeric: false },
    { key: 'transactionId', label: 'Transaction ID', numeric: false },
    { key: 'providerInfo', label: 'Provider Info', numeric: false },
  ];

  return (
    <div className="space-y-4">
      {hiddenFileInput}

      {/* Header Banner & Metadata Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-600 dark:text-slate-300" dir="ltr">
            <span><strong>Bank:</strong> {meta.banks}</span>
            <span><strong>Group:</strong> {meta.accountGroup}</span>
            <span><strong>Date:</strong> {meta.paymentDateFrom}</span>
            <span><strong>User:</strong> {meta.userName}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>{isImporting ? t.importingBtn : t.importBtn}</span>
          </button>

          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.resetDefault}</span>
          </button>

          {onOpenBadgeModal && (
            <button
              type="button"
              onClick={onOpenBadgeModal}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                missingBadgeCount > 0
                  ? 'text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                  : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                {missingBadgeCount > 0
                  ? `${t.assignBadgesBtn} (${missingBadgeCount})`
                  : t.assignBadgesBtn}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportFormatted}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1F3864] hover:bg-[#162849] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t.exportFormatted}</span>
          </button>
        </div>
      </div>

      {missingBadgeCount > 0 && onOpenBadgeModal && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900 dark:text-amber-200 font-medium">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{t.missingBadgesBanner(missingBadgeCount)}</span>
          </div>
          <button
            type="button"
            onClick={onOpenBadgeModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{t.assignBadgesBtn}</span>
          </button>
        </div>
      )}

      {importError && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-3.5 flex items-center gap-3 text-sm text-red-800 dark:text-red-300">
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>{importError}</span>
        </div>
      )}

      {importNotice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg p-3.5 flex items-center gap-3 text-sm text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{importNotice}</span>
        </div>
      )}

      {/* KPI Totals Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.summaryRecords}
          </div>
          <div className="mt-1 text-xl font-bold font-mono-num text-slate-900 dark:text-slate-100" dir="ltr">
            {filteredRows.length.toLocaleString('en-US')}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.summaryTotalAllocated}
          </div>
          <div className="mt-1 text-xl font-bold font-mono-num text-[#1F3864] dark:text-sky-300" dir="ltr">
            {formatAmount2(totals.allocatedPayment)} IQD
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.summaryTotalPrincipal}
          </div>
          <div className="mt-1 text-xl font-bold font-mono-num text-teal-800 dark:text-teal-400" dir="ltr">
            {formatAmount2(totals.principal)} IQD
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.summaryTotalInterest}
          </div>
          <div className="mt-1 text-xl font-bold font-mono-num text-amber-700 dark:text-amber-400" dir="ltr">
            {formatAmount2(totals.interest)} IQD
          </div>
        </div>
      </div>

      {/* Filter & CRUD Action Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                lang === 'ar' ? 'right-3' : 'left-3'
              }`}
            />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg w-64 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                lang === 'ar' ? 'pr-9 pl-3' : 'pl-9 pr-3'
              }`}
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setModeFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                modeFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.allModes(rows.length)}
            </button>
            {modes.map(([mode, count]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setModeFilter(mode)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  modeFilter === mode
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode} ({count})
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={() => {
                onDeleteRows(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.deleteSelected(selectedIds.size)}</span>
            </button>
          )}

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addRow}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
        <span>{t.tip}</span>
        <span className="font-mono-num">
          {t.displayedCount(filteredRows.length, rows.length)}
        </span>
      </div>

      {/* Main 21-Column Loan Payments Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table
            className="w-full text-xs border-collapse"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            <thead className="bg-[#C6D9F1] dark:bg-slate-800 border-b border-[#8EA9DB] dark:border-slate-700 text-slate-900 dark:text-slate-100">
              <tr>
                <th className="w-10 px-2.5 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={
                      filteredRows.length > 0 &&
                      filteredRows.every((r) => selectedIds.has(r.id))
                    }
                    onChange={toggleAllVisible}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-teal-700 cursor-pointer"
                  />
                </th>
                <th className="px-2.5 py-3 text-center font-bold whitespace-nowrap">
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => toggleSort(col.key)}
                    className={`px-2.5 py-3 font-bold whitespace-nowrap cursor-pointer select-none hover:bg-[#B4C6E7] dark:hover:bg-slate-700 transition-colors ${
                      col.numeric ? 'text-end' : 'text-start'
                    } ${col.minW || ''}`}
                  >
                    <span className="inline-flex items-center gap-1" dir="ltr">
                      <span>{col.label}</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-600 dark:text-slate-400" />
                    </span>
                  </th>
                ))}
                <th className="px-2.5 py-3 text-center font-bold whitespace-nowrap">
                  {t.colActions}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRows.map((row, idx) => {
                const isSelected = selectedIds.has(row.id);

                const renderCell = (
                  field: SortKey,
                  displayText: string,
                  isNumeric: boolean,
                  isArabicText = false
                ) => {
                  const isEditing =
                    editingCell?.id === row.id && editingCell?.field === field;
                  if (isEditing) {
                    return (
                      <input
                        autoFocus
                        type={isNumeric ? 'number' : 'text'}
                        step={field === 'installmentNumber' ? '1' : '0.01'}
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitInlineEdit();
                          if (e.key === 'Escape') setEditingCell(null);
                        }}
                        onBlur={commitInlineEdit}
                        className={`w-full min-w-[75px] px-2 py-1 text-xs border border-teal-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none ${
                          isNumeric ? 'font-mono-num text-end' : 'text-start'
                        }`}
                      />
                    );
                  }
                  return (
                    <button
                      type="button"
                      onClick={() => startInlineEdit(row, field)}
                      title={t.clickToEdit}
                      className={`w-full px-1.5 py-1 rounded hover:bg-teal-50/70 dark:hover:bg-teal-950/50 transition-colors cursor-text ${
                        isNumeric ? 'text-end font-mono-num' : 'text-start'
                      }`}
                    >
                      <span
                        dir={isArabicText ? 'rtl' : 'ltr'}
                        className="inline-block"
                      >
                        {displayText || '—'}
                      </span>
                    </button>
                  );
                };

                return (
                  <tr
                    key={row.id}
                    className={`h-9 transition-colors ${
                      isSelected
                        ? 'bg-teal-50/50 dark:bg-teal-950/30'
                        : idx % 2 === 1
                          ? 'bg-slate-50/70 dark:bg-slate-800/30 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="px-2.5 py-1 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRowSelection(row.id)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-teal-700 cursor-pointer"
                      />
                    </td>
                    <td className="px-2.5 py-1 text-center font-mono-num text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-2 py-1 font-mono-num font-semibold text-teal-800 dark:text-teal-300 whitespace-nowrap">
                      {row.badgeNo.trim()
                        ? renderCell('badgeNo', row.badgeNo, false)
                        : (
                          <button
                            type="button"
                            onClick={() => startInlineEdit(row, 'badgeNo')}
                            className="px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 border border-dashed border-amber-400 dark:border-amber-700 rounded hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-text"
                          >
                            {t.addBadgeCell}
                          </button>
                        )}
                    </td>
                    <td className="px-2 py-1 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderCell('loanNumber', row.loanNumber, false)}
                    </td>
                    <td className="px-2 py-1 font-semibold text-slate-900 dark:text-slate-100 min-w-[190px]">
                      {renderCell('clientName', row.clientName, false, true)}
                    </td>
                    <td className="px-2 py-1 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderCell('paymentDate', row.paymentDate, false)}
                    </td>
                    <td className="px-2 py-1 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderCell('dueDate', row.dueDate, false)}
                    </td>
                    <td className="px-2 py-1 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderCell(
                        'installmentNumber',
                        String(row.installmentNumber),
                        true
                      )}
                    </td>
                    <td className="px-2 py-1 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {renderCell(
                        'allocatedPayment',
                        formatAmount2(row.allocatedPayment),
                        true
                      )}
                    </td>
                    <td className="px-2 py-1 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {renderCell('principal', formatAmount2(row.principal), true)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell('sourcePayment', row.sourcePayment, false)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell(
                        'overpayments',
                        formatAmount2(row.overpayments),
                        true
                      )}
                    </td>
                    <td className="px-2 py-1 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {renderCell('interest', formatAmount2(row.interest), true)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell('penalties', formatAmount2(row.penalties), true)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell('fees', formatAmount2(row.fees), true)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell('lateFeeDue', formatAmount2(row.lateFeeDue), true)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell(
                        'additionalInterest',
                        row.additionalInterest,
                        false
                      )}
                    </td>
                    <td className="px-2 py-1 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderCell('transactionMode', row.transactionMode, false)}
                    </td>
                    <td className="px-2 py-1 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderCell('receiptNumber', row.receiptNumber, false)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell('note', row.note, false)}
                    </td>
                    <td className="px-2 py-1 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderCell('transactionId', row.transactionId, false)}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {renderCell('providerInfo', row.providerInfo, false)}
                    </td>
                    <td className="px-2.5 py-1 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          title={t.editFullRow}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRows([row.id])}
                          title={t.deleteRow}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot className="bg-[#D9D9D9] dark:bg-slate-800 border-t-2 border-[#1F3864] dark:border-slate-600 font-bold text-slate-900 dark:text-slate-100 text-xs">
              <tr>
                <td colSpan={8} className="px-3 py-3 text-start" dir="ltr">
                  Total ( {meta.accountGroup} )
                </td>
                <td className="px-2 py-3 text-end font-mono-num" dir="ltr">
                  {formatAmount2(totals.allocatedPayment)}
                </td>
                <td className="px-2 py-3 text-end font-mono-num" dir="ltr">
                  {formatAmount2(totals.principal)}
                </td>
                <td className="px-2 py-3" />
                <td className="px-2 py-3 text-end font-mono-num" dir="ltr">
                  {formatAmount2(totals.overpayments)}
                </td>
                <td className="px-2 py-3 text-end font-mono-num" dir="ltr">
                  {formatAmount2(totals.interest)}
                </td>
                <td className="px-2 py-3 text-end font-mono-num" dir="ltr">
                  {formatAmount2(totals.penalties)}
                </td>
                <td className="px-2 py-3 text-end font-mono-num" dir="ltr">
                  {formatAmount2(totals.fees)}
                </td>
                <td className="px-2 py-3 text-end font-mono-num" dir="ltr">
                  {formatAmount2(totals.lateFeeDue)}
                </td>
                <td colSpan={7} className="px-2 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-full max-w-2xl p-6 space-y-5 shadow-lg my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {modalMode === 'add' ? t.modalAddTitle : t.modalEditTitle}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Badge No
                  </span>
                  <input
                    required
                    type="text"
                    dir="ltr"
                    value={formBadgeNo}
                    onChange={(e) => {
                      const nextBadge = e.target.value;
                      setBadgeManuallyEdited(true);
                      setFormBadgeNo(nextBadge);
                      if (modalMode === 'add' && !formClientName.trim()) {
                        const matchedName = findClientNameByBadge(nextBadge);
                        if (matchedName) setFormClientName(matchedName);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Loan Number
                  </span>
                  <input
                    required
                    type="text"
                    dir="ltr"
                    value={formLoanNumber}
                    onChange={(e) => setFormLoanNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Installment Number
                  </span>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={formInstallmentNumber}
                    onChange={(e) =>
                      setFormInstallmentNumber(
                        Math.max(1, parseInt(e.target.value, 10) || 1)
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Client&apos;s Name
                </span>
                <input
                  required
                  type="text"
                  value={formClientName}
                  onChange={(e) => {
                    setFormClientName(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Payment Date
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={formPaymentDate}
                    onChange={(e) => setFormPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Due Date
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Allocated Payment
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    dir="ltr"
                    value={formAllocatedPayment}
                    onChange={(e) =>
                      setFormAllocatedPayment(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Principal
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    dir="ltr"
                    value={formPrincipal}
                    onChange={(e) =>
                      setFormPrincipal(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Interest
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    dir="ltr"
                    value={formInterest}
                    onChange={(e) =>
                      setFormInterest(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Overpayments
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    dir="ltr"
                    value={formOverpayments}
                    onChange={(e) =>
                      setFormOverpayments(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Penalties
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    dir="ltr"
                    value={formPenalties}
                    onChange={(e) =>
                      setFormPenalties(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Fees
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    dir="ltr"
                    value={formFees}
                    onChange={(e) =>
                      setFormFees(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Late Fee Due
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    dir="ltr"
                    value={formLateFeeDue}
                    onChange={(e) =>
                      setFormLateFeeDue(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Transaction mode
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={formTransactionMode}
                    onChange={(e) => setFormTransactionMode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Receipt Number
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={formReceiptNumber}
                    onChange={(e) => setFormReceiptNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Transaction ID
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={formTransactionId}
                    onChange={(e) => setFormTransactionId(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Source Payment
                  </span>
                  <input
                    type="text"
                    value={formSourcePayment}
                    onChange={(e) => setFormSourcePayment(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Additional Interest
                  </span>
                  <input
                    type="text"
                    value={formAdditionalInterest}
                    onChange={(e) => setFormAdditionalInterest(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Note
                  </span>
                  <input
                    type="text"
                    value={formNote}
                    onChange={(e) => setFormNote(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Provider Info
                  </span>
                  <input
                    type="text"
                    value={formProviderInfo}
                    onChange={(e) => setFormProviderInfo(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{modalMode === 'add' ? t.addToTable : t.saveChanges}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
