import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Search,
  ArrowUpDown,
  FileBarChart2,
  X,
  Check,
  Pencil,
  Upload,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import {
  EmployeeRole,
  FormulaConfig,
  IncentiveRow,
  SegmentType,
} from '../types/incentives';
import { getNextAvailableBadge } from '../utils/badgeRegistry';
import { formatIqd, formatUsd } from '../utils/formatters';
import { AppLang, TRANSLATIONS } from '../utils/i18n';

interface MasterIncentiveTableProps {
  lang: AppLang;
  rows: IncentiveRow[];
  config: FormulaConfig;
  onAddRow: (row: IncentiveRow) => void;
  onUpdateRow: (id: string, patch: Partial<IncentiveRow>) => void;
  onDeleteRows: (ids: string[]) => void;
  onGenerateReport: () => void;
  onGoToUpload: () => void;
  onOpenBadgeModal?: () => void;
}

type SortKey =
  | 'badgeNo'
  | 'branch'
  | 'name'
  | 'proposalIncentiveUsd'
  | 'transportationUsd'
  | 'proposalIncentiveIqd'
  | 'transportationIqd'
  | 'bonusIqd';

export const MasterIncentiveTable: React.FC<MasterIncentiveTableProps> = ({
  lang,
  rows,
  config,
  onAddRow,
  onUpdateRow,
  onDeleteRows,
  onGenerateReport,
  onGoToUpload,
  onOpenBadgeModal,
}) => {
  const t = TRANSLATIONS[lang].table;
  const missingBadgeCount = useMemo(
    () => rows.filter((r) => !r.badgeNo.trim()).length,
    [rows]
  );
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | EmployeeRole>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Inline editing state
  const [editingCell, setEditingCell] = useState<{
    id: string;
    field: SortKey;
  } | null>(null);
  const [editValue, setEditValue] = useState<string>('');

  // Add / Full Edit Modal state
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [modalRowId, setModalRowId] = useState<string | null>(null);
  const [formBadgeNo, setFormBadgeNo] = useState('');
  const [formBranch, setFormBranch] = useState('Basra');
  const [formName, setFormName] = useState('');
  const [formRole, setFormRole] = useState<EmployeeRole>('LO');
  const [formSegment, setFormSegment] = useState<SegmentType>('Micro');
  const [formPropUsd, setFormPropUsd] = useState<number>(0);
  const [formTransUsd, setFormTransUsd] = useState<number>(0);
  const [formPropIqd, setFormPropIqd] = useState<number>(0);
  const [formTransIqd, setFormTransIqd] = useState<number>(0);
  const [formBonusIqd, setFormBonusIqd] = useState<number>(0);

  const branches = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.branch) set.add(r.branch);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (roleFilter !== 'ALL' && r.role !== roleFilter) return false;
      if (branchFilter !== 'ALL' && r.branch !== branchFilter) return false;
      if (q) {
        const hit =
          r.badgeNo.toLowerCase().includes(q) ||
          r.branch.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q);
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
  }, [rows, search, roleFilter, branchFilter, sortKey, sortAsc]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        proposalIncentiveUsd: acc.proposalIncentiveUsd + r.proposalIncentiveUsd,
        transportationUsd: acc.transportationUsd + r.transportationUsd,
        proposalIncentiveIqd: acc.proposalIncentiveIqd + r.proposalIncentiveIqd,
        transportationIqd: acc.transportationIqd + r.transportationIqd,
        bonusIqd: acc.bonusIqd + r.bonusIqd,
      }),
      {
        proposalIncentiveUsd: 0,
        transportationUsd: 0,
        proposalIncentiveIqd: 0,
        transportationIqd: 0,
        bonusIqd: 0,
      }
    );
  }, [filteredRows]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const startInlineEdit = (row: IncentiveRow, field: SortKey) => {
    setEditingCell({ id: row.id, field });
    setEditValue(String(row[field]));
  };

  const commitInlineEdit = () => {
    if (!editingCell) return;
    const { id, field } = editingCell;
    const existing = rows.find((r) => r.id === id);
    if (!existing) {
      setEditingCell(null);
      return;
    }

    const patch: Partial<IncentiveRow> = {
      rawMetrics: {
        ...(existing.rawMetrics || {
          activeLoans: 0,
          principalOutstanding: 0,
          disbursedCount: 0,
          disbursedUsd: 0,
          disbursedDinar: 0,
          par30Pct: 0,
          totalPoints: 0,
          pointsWithMin: 0,
        }),
        isManuallyEdited: true,
      },
    };

    switch (field) {
      case 'badgeNo':
        patch.badgeNo = editValue.trim() || existing.badgeNo;
        break;
      case 'branch':
        patch.branch = editValue.trim() || existing.branch;
        break;
      case 'name':
        patch.name = editValue.trim() || existing.name;
        break;
      case 'proposalIncentiveUsd': {
        const num = Math.max(0, Number(editValue) || 0);
        patch.proposalIncentiveUsd = num;
        patch.proposalIncentiveIqd = Math.round(num * config.exchangeRateIqd);
        break;
      }
      case 'transportationUsd': {
        const num = Math.max(0, Number(editValue) || 0);
        patch.transportationUsd = num;
        patch.transportationIqd = Math.round(num * config.exchangeRateIqd);
        break;
      }
      case 'proposalIncentiveIqd':
        patch.proposalIncentiveIqd = Math.max(0, Number(editValue) || 0);
        break;
      case 'transportationIqd':
        patch.transportationIqd = Math.max(0, Number(editValue) || 0);
        break;
      case 'bonusIqd':
        patch.bonusIqd = Math.max(0, Number(editValue) || 0);
        break;
    }

    onUpdateRow(id, patch);
    setEditingCell(null);
  };

  const openAddModal = () => {
    setModalMode('add');
    setModalRowId(null);
    setFormBadgeNo(getNextAvailableBadge(rows));
    setFormBranch(branches[0] || 'Basra');
    setFormName('');
    setFormRole('LO');
    setFormSegment('Micro');
    setFormPropUsd(0);
    setFormTransUsd(0);
    setFormPropIqd(0);
    setFormTransIqd(0);
    setFormBonusIqd(0);
  };

  const openEditModal = (row: IncentiveRow) => {
    setModalMode('edit');
    setModalRowId(row.id);
    setFormBadgeNo(row.badgeNo);
    setFormBranch(row.branch);
    setFormName(row.name);
    setFormRole(row.role);
    setFormSegment(row.segment);
    setFormPropUsd(row.proposalIncentiveUsd);
    setFormTransUsd(row.transportationUsd);
    setFormPropIqd(row.proposalIncentiveIqd);
    setFormTransIqd(row.transportationIqd);
    setFormBonusIqd(row.bonusIqd);
  };

  const handleModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const positionLabel =
      formRole === 'LOS'
        ? 'Senior / Loan Officer Supervisor'
        : formRole === 'CO'
          ? 'Credit Coordinator'
          : formRole === 'SUPPORT'
            ? 'Collection & Support Staff'
            : `Loan Officer (${formSegment === 'LOS' ? 'Micro' : formSegment})`;

    if (modalMode === 'add') {
      const newRow: IncentiveRow = {
        id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        badgeNo: formBadgeNo.trim() || getNextAvailableBadge(rows),
        branch: formBranch.trim() || 'Basra',
        name: formName.trim(),
        proposalIncentiveUsd: formPropUsd,
        transportationUsd: formTransUsd,
        proposalIncentiveIqd: formPropIqd,
        transportationIqd: formTransIqd,
        bonusIqd: formBonusIqd,
        role: formRole,
        segment: formRole === 'LOS' ? 'LOS' : formSegment,
        positionLabel,
        source: 'Manual',
        rawMetrics: {
          activeLoans: 0,
          principalOutstanding: 0,
          disbursedCount: 0,
          disbursedUsd: 0,
          disbursedDinar: 0,
          par30Pct: 0,
          totalPoints: 0,
          pointsWithMin: 0,
          isManuallyEdited: true,
        },
      };
      onAddRow(newRow);
    } else if (modalMode === 'edit' && modalRowId) {
      const existing = rows.find((r) => r.id === modalRowId);
      onUpdateRow(modalRowId, {
        badgeNo: formBadgeNo.trim(),
        branch: formBranch.trim(),
        name: formName.trim(),
        role: formRole,
        segment: formRole === 'LOS' ? 'LOS' : formSegment,
        positionLabel,
        proposalIncentiveUsd: formPropUsd,
        transportationUsd: formTransUsd,
        proposalIncentiveIqd: formPropIqd,
        transportationIqd: formTransIqd,
        bonusIqd: formBonusIqd,
        rawMetrics: {
          ...(existing?.rawMetrics || {
            activeLoans: 0,
            principalOutstanding: 0,
            disbursedCount: 0,
            disbursedUsd: 0,
            disbursedDinar: 0,
            par30Pct: 0,
            totalPoints: 0,
            pointsWithMin: 0,
          }),
          isManuallyEdited: true,
        },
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

  if (rows.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-4">
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t.emptyTitle}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.emptyDesc}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToUpload}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{t.uploadBtn}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addManualBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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

      {/* Action & Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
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
              className={`py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg w-60 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                lang === 'ar' ? 'pr-9 pl-3' : 'pl-9 pr-3'
              }`}
            />
          </div>

          {/* Segmented Role Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                ['ALL', t.allRoles(rows.length)],
                ['LO', `LO (${rows.filter((r) => r.role === 'LO').length})`],
                ['LOS', `LOS (${rows.filter((r) => r.role === 'LOS').length})`],
                ...(rows.some((r) => r.role === 'CO')
                  ? [['CO', `CO (${rows.filter((r) => r.role === 'CO').length})`] as const]
                  : []),
                ...(rows.some((r) => r.role === 'SUPPORT')
                  ? [
                      [
                        'SUPPORT',
                        `Support (${rows.filter((r) => r.role === 'SUPPORT').length})`,
                      ] as const,
                    ]
                  : []),
              ] as ReadonlyArray<readonly ['ALL' | EmployeeRole, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  roleFilter === key
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Branch Filter */}
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="ALL">{t.allBranches}</option>
            {branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={() => {
                onDeleteRows(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.deleteSelected(selectedIds.size)}</span>
            </button>
          )}

          {onOpenBadgeModal && (
            <button
              type="button"
              onClick={onOpenBadgeModal}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                missingBadgeCount > 0
                  ? 'text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                  : 'text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {missingBadgeCount > 0
                  ? `${t.assignBadgesBtn} (${missingBadgeCount})`
                  : t.assignBadgesBtn}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addRow}</span>
          </button>

          <button
            type="button"
            onClick={onGenerateReport}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileBarChart2 className="w-4 h-4" />
            <span>{t.generateReport}</span>
          </button>
        </div>
      </div>

      {/* Inline edit tip */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
        <span>{t.tip}</span>
        <span className="font-mono-num">
          {t.displayedCount(filteredRows.length, rows.length)}
        </span>
      </div>

      {/* Main 8-Column Spreadsheet Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
              <tr>
                <th className="w-10 px-3 py-3 text-center">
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
                {(
                  [
                    ['badgeNo', 'Badge No', false],
                    ['branch', 'Branch', false],
                    ['name', 'LO-Remove Space', false],
                    ['proposalIncentiveUsd', 'Proposal Incentive', true],
                    ['transportationUsd', 'Transportation', true],
                    ['proposalIncentiveIqd', 'Proposal Incentive ( IQD)', true],
                    ['transportationIqd', 'Transportation ( IQD)', true],
                    ['bonusIqd', 'Bonus ( IQD)', true],
                  ] as Array<[SortKey, string, boolean]>
                ).map(([key, label, isNumeric]) => (
                  <th
                    key={key}
                    onClick={() => toggleSort(key)}
                    className={`px-3 py-3 font-semibold whitespace-nowrap cursor-pointer select-none hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors ${
                      isNumeric ? 'text-end' : 'text-start'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1" dir="ltr">
                      <span>{label}</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                ))}
                <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">
                  {t.colCategory}
                </th>
                <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">
                  {t.colActions}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRows.map((row) => {
                const isSelected = selectedIds.has(row.id);

                const renderEditableCell = (
                  field: SortKey,
                  displayText: string,
                  isNumeric: boolean
                ) => {
                  const isEditing =
                    editingCell?.id === row.id && editingCell?.field === field;
                  if (isEditing) {
                    return (
                      <div className="flex items-center gap-1" dir="ltr">
                        <input
                          autoFocus
                          type={isNumeric ? 'number' : 'text'}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlineEdit();
                            if (e.key === 'Escape') setEditingCell(null);
                          }}
                          onBlur={commitInlineEdit}
                          className={`w-full min-w-[70px] px-2 py-1 text-xs border border-teal-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none ${
                            isNumeric ? 'font-mono-num text-end' : 'text-start'
                          }`}
                        />
                      </div>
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
                      <span dir="ltr" className="inline-block">
                        {displayText}
                      </span>
                    </button>
                  );
                };

                return (
                  <tr
                    key={row.id}
                    className={`h-10 transition-colors ${
                      isSelected
                        ? 'bg-teal-50/50 dark:bg-teal-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="px-3 py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRowSelection(row.id)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-teal-700 cursor-pointer"
                      />
                    </td>
                    <td className="px-2 py-1.5 font-mono-num text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.badgeNo.trim()
                        ? renderEditableCell('badgeNo', row.badgeNo, false)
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
                    <td className="px-2 py-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {renderEditableCell('branch', row.branch, false)}
                    </td>
                    <td className="px-2 py-1.5 font-medium text-slate-900 dark:text-slate-100 min-w-[200px]">
                      {renderEditableCell('name', row.name, false)}
                    </td>
                    <td className="px-2 py-1.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {renderEditableCell(
                        'proposalIncentiveUsd',
                        formatUsd(row.proposalIncentiveUsd),
                        true
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {renderEditableCell(
                        'transportationUsd',
                        formatUsd(row.transportationUsd),
                        true
                      )}
                    </td>
                    <td className="px-2 py-1.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {renderEditableCell(
                        'proposalIncentiveIqd',
                        formatIqd(row.proposalIncentiveIqd),
                        true
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {renderEditableCell(
                        'transportationIqd',
                        formatIqd(row.transportationIqd),
                        true
                      )}
                    </td>
                    <td className="px-2 py-1.5 font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
                      {renderEditableCell(
                        'bonusIqd',
                        formatIqd(row.bonusIqd),
                        true
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-center text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.role} · {row.segment}
                    </td>
                    <td className="px-3 py-1.5 text-center whitespace-nowrap">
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

            {/* Totals Footer */}
            <tfoot className="bg-slate-100 dark:bg-slate-800 border-t-2 border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100 text-xs">
              <tr>
                <td className="px-3 py-3" />
                <td className="px-3 py-3 font-mono-num text-start" dir="ltr">
                  TOTAL
                </td>
                <td className="px-3 py-3" />
                <td className="px-3 py-3 text-start">
                  {t.employeesCount(filteredRows.length)}
                </td>
                <td className="px-3 py-3 text-end font-mono-num" dir="ltr">
                  {formatUsd(totals.proposalIncentiveUsd)}
                </td>
                <td className="px-3 py-3 text-end font-mono-num" dir="ltr">
                  {formatUsd(totals.transportationUsd)}
                </td>
                <td className="px-3 py-3 text-end font-mono-num" dir="ltr">
                  {formatIqd(totals.proposalIncentiveIqd)}
                </td>
                <td className="px-3 py-3 text-end font-mono-num" dir="ltr">
                  {formatIqd(totals.transportationIqd)}
                </td>
                <td className="px-3 py-3 text-end font-mono-num text-teal-800 dark:text-teal-400" dir="ltr">
                  {formatIqd(totals.bonusIqd)}
                </td>
                <td colSpan={2} className="px-3 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-full max-w-xl p-6 space-y-5 shadow-lg">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Badge No
                  </span>
                  <input
                    required
                    type="text"
                    dir="ltr"
                    value={formBadgeNo}
                    onChange={(e) => setFormBadgeNo(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Branch
                  </span>
                  <input
                    required
                    type="text"
                    dir="ltr"
                    list="branch-suggestions"
                    value={formBranch}
                    onChange={(e) => setFormBranch(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <datalist id="branch-suggestions">
                    {branches.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.employeeNameLabel}
                </span>
                <input
                  required
                  type="text"
                  dir="ltr"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={t.employeeNamePlaceholder}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.roleLabel}
                  </span>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as EmployeeRole)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="LO">Loan Officer (LO)</option>
                    <option value="LOS">Loan Officer Supervisor (LOS)</option>
                    <option value="CO">Credit Coordinator (CO)</option>
                    <option value="SUPPORT">Collection & Support Staff</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.segmentLabel}
                  </span>
                  <select
                    value={formSegment}
                    disabled={formRole === 'LOS'}
                    onChange={(e) =>
                      setFormSegment(e.target.value as SegmentType)
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800/50"
                  >
                    <option value="Micro">Micro</option>
                    <option value="VSE">VSE</option>
                    <option value="SE">SE</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Proposal Incentive ($)
                  </span>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={formPropUsd}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setFormPropUsd(val);
                      setFormPropIqd(Math.round(val * config.exchangeRateIqd));
                    }}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Transportation ($)
                  </span>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={formTransUsd}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setFormTransUsd(val);
                      setFormTransIqd(Math.round(val * config.exchangeRateIqd));
                    }}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Proposal Incentive ( IQD)
                  </span>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={formPropIqd}
                    onChange={(e) =>
                      setFormPropIqd(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Transportation ( IQD)
                  </span>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={formTransIqd}
                    onChange={(e) =>
                      setFormTransIqd(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Bonus ( IQD)
                  </span>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={formBonusIqd}
                    onChange={(e) =>
                      setFormBonusIqd(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
