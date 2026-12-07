import React, { useMemo, useState } from 'react';
import {
  Edit2,
  KeyRound,
  Lock,
  Plus,
  Search,
  Trash2,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';
import { AppLang } from '../utils/i18n';
import { DirectorySheetType, PermanentBadgeRecord } from '../utils/permanentBadgeStore';

interface BadgeDirectoryTableProps {
  lang: AppLang;
  records: PermanentBadgeRecord[];
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onAdd: (entry: {
    sheet_type: DirectorySheetType;
    badge_no: string;
    canonical_name: string;
    branch: string;
    role: string;
  }) => Promise<void>;
  onUpdate: (
    id: number,
    entry: {
      sheet_type: DirectorySheetType;
      badge_no: string;
      canonical_name: string;
      branch: string;
      role: string;
    }
  ) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export const BadgeDirectoryTable: React.FC<BadgeDirectoryTableProps> = ({
  lang,
  records,
  isLoading,
  onRefresh,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const isAr = lang === 'ar';
  const [search, setSearch] = useState('');
  const [sheetFilter, setSheetFilter] = useState<'all' | 'incentives' | 'payments'>('all');
  const [showAddRow, setShowAddRow] = useState(false);
  const [newForm, setNewForm] = useState({
    sheet_type: 'both' as DirectorySheetType,
    badge_no: '',
    canonical_name: '',
    branch: '',
    role: 'LO',
  });

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    sheet_type: 'both' as DirectorySheetType,
    badge_no: '',
    canonical_name: '',
    branch: '',
    role: 'LO',
  });
  const [isSaving, setIsSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (sheetFilter !== 'all' && r.sheet_type !== sheetFilter && r.sheet_type !== 'both') {
        return false;
      }
      if (q) {
        const hay = `${r.badge_no} ${r.canonical_name} ${r.branch || ''} ${r.role || ''} ${(r.aliases || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, search, sheetFilter]);

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.badge_no.trim() || !newForm.canonical_name.trim()) return;
    setIsSaving(true);
    try {
      await onAdd({
        sheet_type: newForm.sheet_type,
        badge_no: newForm.badge_no.trim(),
        canonical_name: newForm.canonical_name.trim(),
        branch: newForm.branch.trim(),
        role: newForm.role.trim() || 'LO',
      });
      setNewForm({ sheet_type: 'both', badge_no: '', canonical_name: '', branch: '', role: 'LO' });
      setShowAddRow(false);
    } finally {
      setIsSaving(false);
    }
  };

  const startEdit = (rec: PermanentBadgeRecord) => {
    if (!rec.id) return;
    setEditingId(rec.id);
    setEditForm({
      sheet_type: rec.sheet_type,
      badge_no: rec.badge_no,
      canonical_name: rec.canonical_name,
      branch: rec.branch || '',
      role: rec.role || 'LO',
    });
  };

  const handleSaveEdit = async () => {
    if (editingId === null || !editForm.badge_no.trim() || !editForm.canonical_name.trim()) return;
    setIsSaving(true);
    try {
      await onUpdate(editingId, {
        sheet_type: editForm.sheet_type,
        badge_no: editForm.badge_no.trim(),
        canonical_name: editForm.canonical_name.trim(),
        branch: editForm.branch.trim(),
        role: editForm.role.trim() || 'LO',
      });
      setEditingId(null);
    } finally {
      setIsSaving(false);
    }
  };

  const getSheetLabel = (st: DirectorySheetType) => {
    if (st === 'incentives') return isAr ? 'الحوافز' : 'Incentives';
    if (st === 'payments') return isAr ? 'الدفعات' : 'Loan Payments';
    return isAr ? 'الحوافز والدفعات' : 'Both Sheets';
  };

  return (
    <div className="space-y-4">
      {/* Isolation & Permanent Lock Banner */}
      <div className="bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-xl p-3.5 flex items-start gap-2.5 text-xs">
        <Lock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-bold text-teal-900 dark:text-teal-200">
            {isAr
              ? 'سجل الأسماء وأرقام البادج الدائم (معزول تماماً عن جدول الموظفين الرئيسي)'
              : 'Permanent Names & Badges Directory (Strictly Isolated from Main Employees Table)'}
          </p>
          <p className="text-teal-800 dark:text-teal-300">
            {isAr
              ? 'أي اسم أو رقم بادج محفوظ هنا يبقى ثابتاً ولا يتغير عند رفع أي شيت جديد للحوافز أو الدفعات إلا إذا قمت بتعديله يدوياً.'
              : 'Every saved Name & Badge No remains permanently locked on all future Incentives & Loan Payments sheet uploads unless manually edited.'}
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                isAr ? 'right-3' : 'left-3'
              }`}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو رقم البادج أو الفرع...' : 'Search by name, badge, or branch...'}
              className={`py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-xl w-64 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'
              }`}
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
            {(
              [
                ['all', isAr ? `الكل (${records.length})` : `All (${records.length})`],
                ['incentives', isAr ? 'الحوافز' : 'Incentives'],
                ['payments', isAr ? 'الدفعات' : 'Loan Payments'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSheetFilter(key)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                  sheetFilter === key
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddRow((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة اسم وبادج' : 'Add Name & Badge'}</span>
          </button>
        </div>
      </div>

      {/* Add Form */}
      {showAddRow && (
        <form
          onSubmit={handleSaveNew}
          className="p-4 rounded-2xl border border-teal-300 dark:border-teal-800 bg-slate-50 dark:bg-slate-900/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end text-xs"
        >
          <div>
            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
              {isAr ? 'رقم البادج *' : 'Badge No *'}
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={newForm.badge_no}
              onChange={(e) => setNewForm((p) => ({ ...p, badge_no: e.target.value }))}
              placeholder="e.g. V105"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono-num"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
              {isAr ? 'الاسم الثابت *' : 'Permanent Name *'}
            </label>
            <input
              type="text"
              required
              value={newForm.canonical_name}
              onChange={(e) => setNewForm((p) => ({ ...p, canonical_name: e.target.value }))}
              placeholder={isAr ? 'اسم الموظف المعتمد' : 'Canonical employee name'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
              {isAr ? 'الشيت' : 'Sheet Scope'}
            </label>
            <select
              value={newForm.sheet_type}
              onChange={(e) => setNewForm((p) => ({ ...p, sheet_type: e.target.value as DirectorySheetType }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="both">{isAr ? 'الحوافز والدفعات' : 'Both Sheets'}</option>
              <option value="incentives">{isAr ? 'الحوافز فقط' : 'Incentives Only'}</option>
              <option value="payments">{isAr ? 'الدفعات فقط' : 'Loan Payments Only'}</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
              {isAr ? 'الفرع' : 'Branch'}
            </label>
            <input
              type="text"
              value={newForm.branch}
              onChange={(e) => setNewForm((p) => ({ ...p, branch: e.target.value }))}
              placeholder={isAr ? 'اختياري' : 'Optional'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex gap-1.5">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
            >
              {isAr ? 'حفظ' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddRow(false)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="px-3 py-2.5 text-center font-bold">#</th>
              <th className="px-3 py-2.5 text-start font-bold">{isAr ? 'رقم البادج (ثابت)' : 'Badge No (Locked)'}</th>
              <th className="px-3 py-2.5 text-start font-bold">{isAr ? 'الاسم المعتمد (ثابت)' : 'Canonical Name (Locked)'}</th>
              <th className="px-3 py-2.5 text-start font-bold">{isAr ? 'النطاق (الشيت)' : 'Sheet Scope'}</th>
              <th className="px-3 py-2.5 text-start font-bold">{isAr ? 'الفرع' : 'Branch'}</th>
              <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'إجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                  <KeyRound className="w-7 h-7 mx-auto mb-2 opacity-40" />
                  {isAr
                    ? 'لا توجد أسماء وأرقام بادج محفوظة بعد. ستُحفظ تلقائياً عند إضافة البادج في شيت الحوافز أو الدفعات أو عبر زر "إضافة اسم وبادج".'
                    : 'No saved Names & Badges yet. They are saved automatically when assigning badges or via "Add Name & Badge".'}
                </td>
              </tr>
            ) : (
              filtered.map((rec, idx) => {
                const isEditing = editingId === rec.id;
                return (
                  <tr key={rec.id || `${rec.sheet_type}-${rec.badge_no}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 text-center font-mono-num">{idx + 1}</td>
                    <td className="px-3 py-2 font-mono-num font-bold" dir="ltr">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editForm.badge_no}
                          onChange={(e) => setEditForm((p) => ({ ...p, badge_no: e.target.value }))}
                          className="w-28 px-2 py-1 rounded border border-teal-500 bg-white dark:bg-slate-800"
                        />
                      ) : (
                        rec.badge_no
                      )}
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editForm.canonical_name}
                          onChange={(e) => setEditForm((p) => ({ ...p, canonical_name: e.target.value }))}
                          className="w-full min-w-[200px] px-2 py-1 rounded border border-teal-500 bg-white dark:bg-slate-800"
                        />
                      ) : (
                        rec.canonical_name
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {isEditing ? (
                        <select
                          value={editForm.sheet_type}
                          onChange={(e) => setEditForm((p) => ({ ...p, sheet_type: e.target.value as DirectorySheetType }))}
                          className="px-2 py-1 rounded border border-teal-500 bg-white dark:bg-slate-800"
                        >
                          <option value="both">{isAr ? 'الحوافز والدفعات' : 'Both Sheets'}</option>
                          <option value="incentives">{isAr ? 'الحوافز' : 'Incentives'}</option>
                          <option value="payments">{isAr ? 'الدفعات' : 'Loan Payments'}</option>
                        </select>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          {getSheetLabel(rec.sheet_type)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editForm.branch}
                          onChange={(e) => setEditForm((p) => ({ ...p, branch: e.target.value }))}
                          className="w-32 px-2 py-1 rounded border border-teal-500 bg-white dark:bg-slate-800"
                        />
                      ) : (
                        rec.branch || '—'
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit()}
                            disabled={isSaving}
                            className="p-1.5 rounded-lg bg-teal-600 text-white hover:bg-teal-700 cursor-pointer"
                            title={isAr ? 'حفظ' : 'Save'}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                            title={isAr ? 'إلغاء' : 'Cancel'}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(rec)}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title={isAr ? 'تعديل يدوي' : 'Edit'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {rec.id && (
                            <button
                              type="button"
                              onClick={() => void onDelete(rec.id!)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title={isAr ? 'حذف' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
