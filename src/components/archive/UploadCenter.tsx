import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';

interface UploadCenterProps {
  preselectedEmployeeId?: string;
  preselectedCategoryId?: string;
  onUploadSuccess: (doc: any) => void;
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

export const UploadCenter: React.FC<UploadCenterProps> = ({
  preselectedEmployeeId,
  preselectedCategoryId,
  onUploadSuccess,
  language,
  theme = 'light'
}) => {
  const { t, theme: appTheme, currentUser } = useApp();
  const isDark = (theme || appTheme) === 'dark';
  const isAr = language === 'ar';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [employees, setEmployees] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<string>(preselectedEmployeeId || '');
  const [categoryId, setCategoryId] = useState<string>(preselectedCategoryId || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [tags, setTags] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (preselectedEmployeeId) setSelectedEmpId(preselectedEmployeeId);
  }, [preselectedEmployeeId]);

  useEffect(() => {
    if (preselectedCategoryId) setCategoryId(preselectedCategoryId);
  }, [preselectedCategoryId]);

  useEffect(() => {
    Promise.all([
      fetch('/api/employees').then(r => r.ok ? r.json() : []).catch(() => []),
      fetch('/api/archive/categories').then(r => r.ok ? r.json() : []).catch(() => [])
    ]).then(([emps, cats]) => {
      const empArr = Array.isArray(emps) ? emps : (emps?.employees || []);
      setEmployees(empArr);
      const catArr = Array.isArray(cats) ? cats : [];
      setCategories(catArr);
      if (!preselectedCategoryId && catArr.length > 0) {
        setCategoryId(String(catArr[0].id));
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelect = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    if (!title) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
    // Auto-read text files into OCR searchable text
    if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setOcrText(reader.result.slice(0, 15000));
      };
      reader.readAsText(file);
    }
    setFeedback(null);
  };

  const filteredEmployees = employees.filter((e) => {
    if (!empSearch.trim()) return true;
    const q = empSearch.toLowerCase();
    const nameAr = String(e.full_name_ar || '').toLowerCase();
    const nameEn = String(e.full_name_en || '').toLowerCase();
    const badge = String(e.badge_no || e.employee_id || '').toLowerCase();
    return nameAr.includes(q) || nameEn.includes(q) || badge.includes(q);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFeedback({ type: 'error', msg: t('يرجى اختيار ملف للرفع أولاً', 'Please select a file to upload first') });
      return;
    }

    setIsUploading(true);
    setFeedback(null);
    try {
      const emp = employees.find(em => String(em.id) === String(selectedEmpId));
      const empName = emp
        ? (emp.full_name_en || emp.full_name_ar || `${emp.first_name || ''} ${emp.last_name || ''}`.trim())
        : '';
      const badgeNo = emp ? (emp.badge_no || emp.employee_id || '') : '';

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', title.trim() || selectedFile.name);
      if (selectedEmpId) formData.append('employee_id', String(selectedEmpId));
      if (empName) formData.append('employee_name', empName);
      if (badgeNo) formData.append('badge_no', String(badgeNo));
      if (categoryId) formData.append('category_id', String(categoryId));
      if (description.trim()) formData.append('description', description.trim());
      if (issueDate) formData.append('issue_date', issueDate);
      if (expiryDate) formData.append('expiry_date', expiryDate);
      if (tags.trim()) formData.append('tags', tags.trim());
      if (ocrText.trim()) formData.append('ocr_text', ocrText.trim());
      formData.append('uploaded_by', (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin');

      const res = await fetch('/api/archive/documents', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setFeedback({ type: 'success', msg: t('تم رفع وأرشفة الوثيقة بنجاح!', 'Document uploaded and archived successfully!') });
      setSelectedFile(null);
      setPreviewUrl(null);
      setTitle('');
      setDescription('');
      setIssueDate('');
      setExpiryDate('');
      setTags('');
      setOcrText('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (emp) {
        onUploadSuccess({ ...data, employee: emp, employeeId: emp.id });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message || t('فشل رفع الملف', 'Failed to upload file') });
    } finally {
      setIsUploading(false);
    }
  };

  const cardClass = isDark
    ? 'bg-[#0a0c10] border-white/10 text-white shadow-xl'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inputClass = isDark
    ? 'w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-sm focus:outline-none focus:border-teal-500'
    : 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-teal-500 focus:bg-white';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className={`p-6 rounded-3xl border ${cardClass}`}>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
            isDark ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-teal-50 text-teal-700 border border-teal-200'
          }`}>
            <span className="material-symbols-outlined text-2xl">cloud_upload</span>
          </div>
          <div>
            <h2 className="text-lg font-bold">{t('مركز الرفع والمسح الضوئي (OCR)', 'Upload & OCR Center')}</h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {t('ارفع الوثائق واربطها بالموظف والتصنيف وتاريخ الانتهاء مع الفهرسة النصية للبحث السريع', 'Upload documents linked to an employee, category, expiry date, and searchable OCR text')}
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className={`mb-5 px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-2 border ${
          feedback.type === 'success'
            ? (isDark ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800')
            : (isDark ? 'bg-rose-500/15 border-rose-500/40 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-800')
        }`}>
          <span className="material-symbols-outlined text-lg">
            {feedback.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{feedback.msg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dropzone */}
        <div className="lg:col-span-5 space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleFileSelect(e.dataTransfer.files[0]);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
              isDragging
                ? 'border-teal-500 bg-teal-500/10'
                : isDark
                  ? 'border-white/15 bg-slate-900/50 hover:border-teal-500/60'
                  : 'border-slate-300 bg-slate-50 hover:border-teal-500 hover:bg-teal-50/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.txt"
              onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
            />
            {previewUrl ? (
              <img src={previewUrl} alt="Preview" className="max-h-48 mx-auto rounded-xl object-contain mb-3 shadow" />
            ) : (
              <span className="material-symbols-outlined text-5xl text-teal-500 mb-2 block">
                {selectedFile ? 'task' : 'upload_file'}
              </span>
            )}
            {selectedFile ? (
              <div>
                <p className="text-sm font-bold truncate">{selectedFile.name}</p>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {(selectedFile.size / 1024).toFixed(1)} KB · {selectedFile.type || 'file'}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    setPreviewUrl(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="mt-3 text-xs text-rose-500 hover:underline font-semibold"
                >
                  {t('إزالة الملف', 'Remove file')}
                </button>
              </div>
            ) : (
              <div>
                <p className="text-sm font-bold mb-1">
                  {t('اسحب الملف وأفلته هنا أو انقر للاختيار', 'Drag & drop a file here or click to browse')}
                </p>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  PDF, JPG, PNG, WEBP, DOC, DOCX, XLS, XLSX, TXT (Max 15 MB)
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5">
              {t('النص المستخرج (OCR) للفهرسة والبحث المتقدم', 'Extracted OCR Text (for Full-Text Search)')}
            </label>
            <textarea
              rows={5}
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              placeholder={t('أدخل أو الصق النص المستخرج من الوثيقة الممسوحة ضوئياً ليظهر في نتائج البحث...', 'Paste or type extracted text from scanned documents to index for instant search...')}
              className={inputClass}
            />
          </div>
        </div>

        {/* Right: Metadata Fields */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1.5">{t('عنوان الوثيقة *', 'Document Title *')}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('مثال: عقد العمل 2026 - الهوية الوطنية', 'e.g. Employment Contract 2026')}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">{t('التصنيف', 'Category')}</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t('-- بدون تصنيف --', '-- Uncategorized --')}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr ? c.name_ar : c.name_en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5">{t('ربط بموظف (اختياري)', 'Link to Employee (Optional)')}</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder={t('ابحث بالاسم أو الرقم الوظيفي...', 'Filter by name or badge...')}
                className={inputClass}
              />
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t('-- وثيقة عامة للشركة --', '-- General Company Document --')}</option>
                {filteredEmployees.slice(0, 150).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {(emp.badge_no || emp.employee_id) ? `[${emp.badge_no || emp.employee_id}] ` : ''}
                    {isAr ? (emp.full_name_ar || emp.full_name_en) : (emp.full_name_en || emp.full_name_ar)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1.5">{t('تاريخ الإصدار', 'Issue Date')}</label>
              <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{t('تاريخ الانتهاء (للتنبيهات)', 'Expiry Date (for Alerts)')}</label>
              <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5">{t('الوسوم / الكلمات المفتاحية (مفصولة بفاصلة)', 'Tags / Keywords (comma separated)')}</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder={t('عقد, 2026, سري, موارد بشرية', 'contract, 2026, confidential, hr')}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5">{t('الوصف / الملاحظات', 'Description / Notes')}</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('ملاحظات إضافية حول الوثيقة...', 'Additional notes about this document...')}
              className={inputClass}
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isUploading || !selectedFile}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-teal-600/20 transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">
                {isUploading ? 'hourglass_top' : 'cloud_done'}
              </span>
              <span>{isUploading ? t('جاري الرفع والأرشفة...', 'Uploading & Archiving...') : t('رفع وأرشفة الوثيقة', 'Upload & Archive Document')}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
