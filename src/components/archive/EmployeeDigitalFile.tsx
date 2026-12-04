import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { useDocumentRouting } from '../../context/DocumentRoutingContext';

interface EmployeeDigitalFileProps {
  employee: any;
  onBack: () => void;
  onUploadForEmployee: (empId: string, catId?: string) => void;
  onViewDocument: (doc: any) => void;
  onArchiveDocument: (docId: string) => void;
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

export const EmployeeDigitalFile: React.FC<EmployeeDigitalFileProps> = ({
  employee,
  onBack,
  onUploadForEmployee,
  onViewDocument,
  language,
  theme
}) => {
  const { t, currentUser } = useApp();
  const { openDocumentRouting } = useDocumentRouting();
  const isAr = language === 'ar';
  const isDark = theme === 'dark';

  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all');

  const name = isAr
    ? (employee.full_name_ar || employee.fullName || `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || employee.full_name_en || 'موظف')
    : (employee.full_name_en || employee.fullNameEn || `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || employee.full_name_ar || 'Employee');
  const empCode = employee.employee_id || employee.employeeId || employee.badge_no || `EMP-${employee.id}`;
  const pos = employee.position_ar || employee.position || employee.position_en || employee.department || '';
  const dept = employee.department || employee.department_name || '';
  const branch = employee.branch || employee.branch_name || '';

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/archive/documents?employee_id=${encodeURIComponent(String(employee.id))}`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error loading employee documents:', e);
    } finally {
      setLoading(false);
    }
  }, [employee.id]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleToggleArchive = async (doc: any) => {
    const nextStatus = doc.status === 'archived' ? 'active' : 'archived';
    const userName = (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin';
    await fetch(`/api/archive/documents/${doc.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus, user_name: userName })
    });
    fetchDocuments();
  };

  const handleDelete = async (doc: any) => {
    if (!window.confirm(t(`هل أنت متأكد من حذف الوثيقة "${doc.title}" نهائياً؟`, `Permanently delete "${doc.title}"?`))) return;
    const userName = (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin';
    await fetch(`/api/archive/documents/${doc.id}?user_name=${encodeURIComponent(userName)}`, { method: 'DELETE' });
    fetchDocuments();
  };

  const filteredDocs = documents.filter(d => statusFilter === 'all' || d.status === statusFilter);
  const expiringCount = documents.filter(d => d.days_until_expiry !== null && d.days_until_expiry !== undefined && d.days_until_expiry <= 30).length;

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <button
        onClick={onBack}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
          isDark ? 'bg-slate-900 border-white/10 text-slate-300 hover:text-white hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50 shadow-sm'
        }`}
      >
        <span className="material-symbols-outlined text-base">{isAr ? 'arrow_forward' : 'arrow_back'}</span>
        <span>{t('العودة إلى قائمة الموظفين', 'Back to Employee List')}</span>
      </button>

      {/* Employee Header */}
      <div className={`p-6 rounded-3xl border transition-all ${
        isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-bold text-2xl shrink-0 ${
              isDark
                ? 'bg-gradient-to-br from-teal-500/20 to-emerald-500/20 border border-teal-500/30 text-teal-400'
                : 'bg-teal-50 border border-teal-200 text-teal-700'
            }`}>
              {name.charAt(0) || '?'}
            </div>
            <div>
              <h2 className="text-xl font-bold">{name}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                  isDark ? 'bg-teal-900/40 text-teal-300 border border-teal-500/30' : 'bg-teal-50 text-teal-700 border border-teal-200'
                }`}>
                  {empCode}
                </span>
                {dept && (
                  <span className={`text-xs px-2.5 py-0.5 rounded-full ${
                    isDark ? 'bg-slate-800 text-slate-300 border border-white/5' : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}>
                    {dept}
                  </span>
                )}
                {branch && (
                  <span className={`text-xs px-2.5 py-0.5 rounded-full ${
                    isDark ? 'bg-slate-800 text-slate-300 border border-white/5' : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}>
                    {branch}
                  </span>
                )}
              </div>
              {pos && <p className={`text-xs mt-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{pos}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => onUploadForEmployee(String(employee.id))}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-500 text-white px-4 py-2.5 rounded-xl transition font-semibold text-xs shadow-md shadow-teal-600/20 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">upload_file</span>
              <span>{t('رفع وثيقة جديدة', 'Upload New Document')}</span>
            </button>

            <button
              onClick={() => {
                openDocumentRouting({
                  documentType: 'employee_document',
                  documentId: empCode,
                  documentTitle: `${t('ملف وثائق الموظف', 'Employee Digital File')} - ${name}`,
                  sourceModule: 'archive',
                  employeeId: employee.id || employee.employee_id,
                  employeeName: name,
                  suggestedRecipient: 'direct_supervisor'
                });
              }}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl transition font-semibold text-xs shadow-md shadow-blue-600/20 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">forward_to_inbox</span>
              <span>{t('توجيه المستند إلكترونياً', 'Document Routing')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Documents Section */}
      <div className={`p-6 rounded-3xl border transition-all ${
        isDark ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h3 className="text-base font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-teal-500 text-lg">folder_shared</span>
            <span>{t('الملفات والوثائق المؤرشفة', 'Archived Files & Documents')}</span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-mono ${isDark ? 'bg-slate-800 text-teal-300' : 'bg-teal-50 text-teal-700'}`}>
              {documents.length}
            </span>
            {expiringCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 border border-amber-500/30">
                {expiringCount} {t('قريبة الانتهاء/منتهية', 'Expiring/Expired')}
              </span>
            )}
          </h3>

          <div className="flex items-center gap-1.5">
            {(['all', 'active', 'archived'] as const).map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  statusFilter === st
                    ? 'bg-teal-600 text-white'
                    : isDark ? 'bg-slate-900 text-slate-300 hover:bg-slate-800' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st === 'all' ? t('الكل', 'All') : st === 'active' ? t('نشط', 'Active') : t('مؤرشف', 'Archived')}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-sm opacity-60">{t('جاري تحميل الوثائق...', 'Loading documents...')}</div>
        ) : filteredDocs.length === 0 ? (
          <div className={`text-center py-12 rounded-2xl border ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
            <span className="material-symbols-outlined text-5xl mb-2 text-slate-400 block">folder_open</span>
            <p className="text-sm font-medium">{t('لا توجد وثائق مؤرشفة لهذا الموظف حالياً', 'No archived documents yet for this employee')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocs.map((doc) => {
              const isExpired = doc.days_until_expiry !== null && doc.days_until_expiry !== undefined && doc.days_until_expiry < 0;
              const isExpiringSoon = doc.days_until_expiry !== null && doc.days_until_expiry !== undefined && doc.days_until_expiry >= 0 && doc.days_until_expiry <= 30;
              return (
                <div
                  key={doc.id}
                  className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition ${
                    isDark ? 'bg-slate-900/60 border-white/10 hover:border-teal-500/40' : 'bg-slate-50/70 border-slate-200 hover:border-teal-400 hover:bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: doc.category_color || '#0d9488' }}
                      >
                        {isAr ? (doc.category_name_ar || 'عام') : (doc.category_name_en || 'General')}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        doc.status === 'archived'
                          ? 'bg-slate-500/20 text-slate-500'
                          : 'bg-emerald-500/15 text-emerald-600'
                      }`}>
                        {doc.status === 'archived' ? t('مؤرشف', 'Archived') : t('نشط', 'Active')}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm line-clamp-1 mb-1">{doc.title}</h4>
                    <p className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {doc.file_name} · {Math.max(1, Math.round((doc.file_size || 0) / 1024))} KB
                    </p>

                    {doc.expiry_date && (
                      <div className={`mt-2 text-xs font-semibold flex items-center gap-1 ${
                        isExpired ? 'text-rose-500' : isExpiringSoon ? 'text-amber-500' : (isDark ? 'text-slate-300' : 'text-slate-600')
                      }`}>
                        <span className="material-symbols-outlined text-sm">event</span>
                        <span>{t('الانتهاء:', 'Expires:')} {doc.expiry_date}</span>
                      </div>
                    )}
                  </div>

                  <div className={`pt-2.5 border-t flex items-center justify-between gap-1 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                    <button
                      onClick={() => onViewDocument(doc)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600/15 text-teal-600 hover:bg-teal-600 hover:text-white text-xs font-bold transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">visibility</span>
                      <span>{t('عرض', 'View')}</span>
                    </button>
                    <a
                      href={`/api/archive/documents/${doc.id}/file?download=1`}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                        isDark ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-200/80 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm">download</span>
                    </a>
                    <button
                      onClick={() => handleToggleArchive(doc)}
                      title={doc.status === 'archived' ? t('استعادة', 'Restore') : t('أرشفة', 'Archive')}
                      className={`px-2 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                        isDark ? 'bg-slate-800 text-amber-400 hover:bg-slate-700' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm">
                        {doc.status === 'archived' ? 'unarchive' : 'archive'}
                      </span>
                    </button>
                    <button
                      onClick={() => handleDelete(doc)}
                      title={t('حذف', 'Delete')}
                      className={`px-2 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                        isDark ? 'bg-slate-800 text-rose-400 hover:bg-rose-500/20' : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
