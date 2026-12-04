import React from 'react';
import { useApp } from '../../context/AppContext';

interface DocumentViewModalProps {
  document: any;
  onClose: () => void;
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

export const DocumentViewModal: React.FC<DocumentViewModalProps> = ({
  document,
  onClose,
  language,
  theme
}) => {
  const { t, currentUser } = useApp();
  const isDark = theme === 'dark';
  const isAr = language === 'ar';

  if (!document) return null;

  const userName = encodeURIComponent((currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin');
  const previewUrl = `/api/archive/documents/${document.id}/file?user_name=${userName}`;
  const downloadUrl = `/api/archive/documents/${document.id}/file?download=1&user_name=${userName}`;
  const mime = String(document.file_mime || '').toLowerCase();
  const isPdf = mime.includes('pdf') || String(document.file_name || '').toLowerCase().endsWith('.pdf');
  const isImage = mime.startsWith('image/');

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border overflow-hidden shadow-2xl ${
          isDark ? 'bg-[#0d1117] border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between gap-4 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate">{document.title}</h3>
            <p className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {document.file_name} · {Math.max(1, Math.round((document.file_size || 0) / 1024))} KB
              {document.employee_name ? ` · ${document.employee_name}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={downloadUrl}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition"
            >
              <span className="material-symbols-outlined text-base">download</span>
              <span>{t('تحميل', 'Download')}</span>
            </a>
            <button
              onClick={onClose}
              className={`p-2 rounded-xl transition cursor-pointer ${isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-600'}`}
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Metadata pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <span className="opacity-60 block mb-0.5">{t('التصنيف', 'Category')}</span>
              <span className="font-bold">{isAr ? (document.category_name_ar || 'عام') : (document.category_name_en || 'General')}</span>
            </div>
            <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <span className="opacity-60 block mb-0.5">{t('تاريخ الإصدار', 'Issue Date')}</span>
              <span className="font-bold font-mono">{document.issue_date || '—'}</span>
            </div>
            <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <span className="opacity-60 block mb-0.5">{t('تاريخ الانتهاء', 'Expiry Date')}</span>
              <span className="font-bold font-mono">{document.expiry_date || '—'}</span>
            </div>
            <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <span className="opacity-60 block mb-0.5">{t('رُفع بواسطة', 'Uploaded By')}</span>
              <span className="font-bold">{document.uploaded_by || 'System'}</span>
            </div>
          </div>

          {/* Live Preview */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? 'border-white/10 bg-slate-950' : 'border-slate-200 bg-slate-100'}`}>
            {isPdf ? (
              <iframe src={previewUrl} title={document.title} className="w-full h-[460px]" />
            ) : isImage ? (
              <div className="p-4 flex items-center justify-center">
                <img src={previewUrl} alt={document.title} className="max-h-[460px] rounded-xl object-contain shadow" />
              </div>
            ) : (
              <div className="py-16 text-center">
                <span className="material-symbols-outlined text-5xl text-teal-500 mb-2 block">description</span>
                <p className="text-sm font-semibold mb-3">
                  {t('المعاينة المباشرة غير متاحة لهذا النوع من الملفات. يمكنك تحميله أدناه.', 'Direct preview is not available for this file format. You can download it below.')}
                </p>
                <a
                  href={downloadUrl}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold"
                >
                  <span className="material-symbols-outlined text-base">download</span>
                  <span>{t('تحميل الملف', 'Download File')}</span>
                </a>
              </div>
            )}
          </div>

          {document.description && (
            <div className={`p-4 rounded-2xl border text-xs ${isDark ? 'bg-slate-900/50 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <div className="font-bold mb-1 opacity-75">{t('الوصف', 'Description')}</div>
              <p className="whitespace-pre-wrap leading-relaxed">{document.description}</p>
            </div>
          )}

          {document.ocr_text && (
            <div className={`p-4 rounded-2xl border text-xs ${isDark ? 'bg-slate-900/50 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <div className="font-bold mb-1 opacity-75">{t('النص المستخرج (OCR)', 'Extracted OCR Text')}</div>
              <p className="whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">{document.ocr_text}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
