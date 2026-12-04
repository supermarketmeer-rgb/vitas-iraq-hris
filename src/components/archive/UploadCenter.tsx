import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';

interface UploadCenterProps {
  preselectedEmployeeId?: string;
  preselectedCategoryId?: string;
  onUploadSuccess: (doc: any) => void;
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
}

interface BulkQueueItem {
  key: string;
  file: File;
  matchedEmployeeId: string;
  matchedLabel: string;
  autoMatched: boolean;
  status: 'pending' | 'uploading' | 'done' | 'skipped' | 'error';
  errorMsg?: string;
}

function matchEmployeeFromFilename(filename: string, employees: any[]): any | null {
  if (!filename || !employees.length) return null;
  const base = filename.replace(/\.[^.]+$/, '').trim();
  const baseLower = base.toLowerCase();

  // 1. Exact badge match (e.g. V25.pdf, V326_contract.pdf, contract-V74.pdf)
  const vTokens = base.match(/\bV\d+\b/gi) || [];
  for (const tok of vTokens) {
    const upper = tok.toUpperCase();
    const found = employees.find(e =>
      String(e.badge_no || '').trim().toUpperCase() === upper ||
      String(e.employee_id || '').trim().toUpperCase() === upper
    );
    if (found) return found;
  }

  // 2. Numeric badge token (e.g. 25.pdf -> matches badge V25 or 25)
  const numTokens = base.match(/\b\d{1,5}\b/g) || [];
  for (const num of numTokens) {
    const found = employees.find(e => {
      const b = String(e.badge_no || '').trim().toUpperCase();
      const eid = String(e.employee_id || '').trim().toUpperCase();
      return b === num || b === `V${num}` || eid === num || eid === `V${num}`;
    });
    if (found) return found;
  }

  // 3. Employee full name substring match (Arabic or English)
  const normalizedBase = baseLower.replace(/[_-]+/g, ' ').trim();
  if (normalizedBase.length >= 5) {
    const found = employees.find(e => {
      const ar = String(e.full_name_ar || '').trim().toLowerCase();
      const en = String(e.full_name_en || '').trim().toLowerCase();
      return (ar && normalizedBase.includes(ar)) || (en && normalizedBase.includes(en));
    });
    if (found) return found;
  }

  return null;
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
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const bulkCancelRef = useRef(false);

  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [employees, setEmployees] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Single upload state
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

  // Bulk upload state
  const [bulkQueue, setBulkQueue] = useState<BulkQueueItem[]>([]);
  const [bulkCategoryId, setBulkCategoryId] = useState<string>(preselectedCategoryId || '');
  const [bulkTitlePrefix, setBulkTitlePrefix] = useState('');
  const [bulkIssueDate, setBulkIssueDate] = useState('');
  const [bulkExpiryDate, setBulkExpiryDate] = useState('');
  const [bulkTags, setBulkTags] = useState('');
  const [skipUnmatched, setSkipUnmatched] = useState(true);
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const [bulkDragging, setBulkDragging] = useState(false);

  useEffect(() => {
    if (preselectedEmployeeId) {
      setSelectedEmpId(preselectedEmployeeId);
      setMode('single');
    }
  }, [preselectedEmployeeId]);

  useEffect(() => {
    if (preselectedCategoryId) {
      setCategoryId(preselectedCategoryId);
      setBulkCategoryId(preselectedCategoryId);
    }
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
        setBulkCategoryId(String(catArr[0].id));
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
    if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setOcrText(reader.result.slice(0, 15000));
      };
      reader.readAsText(file);
    }
    setFeedback(null);
  };

  const handleBulkFilesAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const newItems: BulkQueueItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const matched = matchEmployeeFromFilename(file.name, employees);
      const label = matched
        ? `${matched.badge_no || matched.employee_id ? `[${matched.badge_no || matched.employee_id}] ` : ''}${isAr ? (matched.full_name_ar || matched.full_name_en) : (matched.full_name_en || matched.full_name_ar)}`
        : '';
      newItems.push({
        key: `${Date.now()}-${i}-${file.name}`,
        file,
        matchedEmployeeId: matched ? String(matched.id) : '',
        matchedLabel: label,
        autoMatched: Boolean(matched),
        status: 'pending'
      });
    }
    setBulkQueue(prev => [...prev, ...newItems]);
    setFeedback(null);
  };

  const handleBulkEmployeeChange = (key: string, empId: string) => {
    const emp = employees.find(e => String(e.id) === String(empId));
    const label = emp
      ? `${emp.badge_no || emp.employee_id ? `[${emp.badge_no || emp.employee_id}] ` : ''}${isAr ? (emp.full_name_ar || emp.full_name_en) : (emp.full_name_en || emp.full_name_ar)}`
      : '';
    setBulkQueue(prev =>
      prev.map(item =>
        item.key === key
          ? { ...item, matchedEmployeeId: empId, matchedLabel: label, autoMatched: false, status: 'pending', errorMsg: undefined }
          : item
      )
    );
  };

  const handleStartBulkUpload = async () => {
    if (bulkQueue.length === 0) return;
    setIsBulkRunning(true);
    bulkCancelRef.current = false;
    setFeedback(null);

    const uploader = (currentUser as any)?.full_name || (currentUser as any)?.username || 'System Admin';
    let successCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < bulkQueue.length; i++) {
      if (bulkCancelRef.current) break;
      const item = bulkQueue[i];
      if (item.status === 'done') {
        successCount++;
        continue;
      }

      if (!item.matchedEmployeeId && skipUnmatched) {
        skippedCount++;
        setBulkQueue(prev => prev.map(q => q.key === item.key ? { ...q, status: 'skipped' } : q));
        continue;
      }

      setBulkQueue(prev => prev.map(q => q.key === item.key ? { ...q, status: 'uploading', errorMsg: undefined } : q));

      try {
        const emp = employees.find(e => String(e.id) === String(item.matchedEmployeeId));
        const empName = emp
          ? (emp.full_name_en || emp.full_name_ar || `${emp.first_name || ''} ${emp.last_name || ''}`.trim())
          : '';
        const badgeNo = emp ? (emp.badge_no || emp.employee_id || '') : '';
        const baseName = item.file.name.replace(/\.[^.]+$/, '');
        const finalTitle = bulkTitlePrefix.trim()
          ? `${bulkTitlePrefix.trim()} ${empName || baseName}`
          : (empName ? `${baseName} - ${empName}` : baseName);

        const formData = new FormData();
        formData.append('file', item.file);
        formData.append('title', finalTitle);
        if (item.matchedEmployeeId) formData.append('employee_id', item.matchedEmployeeId);
        if (empName) formData.append('employee_name', empName);
        if (badgeNo) formData.append('badge_no', String(badgeNo));
        if (bulkCategoryId) formData.append('category_id', bulkCategoryId);
        if (bulkIssueDate) formData.append('issue_date', bulkIssueDate);
        if (bulkExpiryDate) formData.append('expiry_date', bulkExpiryDate);
        if (bulkTags.trim()) formData.append('tags', bulkTags.trim());
        formData.append('uploaded_by', uploader);

        const res = await fetch('/api/archive/documents', {
          method: 'POST',
          body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');

        successCount++;
        setBulkQueue(prev => prev.map(q => q.key === item.key ? { ...q, status: 'done' } : q));
      } catch (err: any) {
        errorCount++;
        setBulkQueue(prev => prev.map(q => q.key === item.key ? { ...q, status: 'error', errorMsg: err.message || 'Error' } : q));
      }
    }

    setIsBulkRunning(false);
    setFeedback({
      type: errorCount === 0 ? 'success' : 'error',
      msg: t(
        `اكتمل الرفع الجماعي: تم رفع ${successCount} ملف بنجاح، تخطي ${skippedCount}، فشل ${errorCount}.`,
        `Bulk upload finished: ${successCount} uploaded, ${skippedCount} skipped, ${errorCount} failed.`
      )
    });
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

  const bulkMatchedCount = bulkQueue.filter(q => Boolean(q.matchedEmployeeId)).length;
  const bulkUnmatchedCount = bulkQueue.length - bulkMatchedCount;
  const bulkDoneCount = bulkQueue.filter(q => q.status === 'done').length;
  const bulkProcessedCount = bulkQueue.filter(q => q.status === 'done' || q.status === 'skipped' || q.status === 'error').length;
  const bulkProgressPct = bulkQueue.length > 0 ? Math.round((bulkProcessedCount / bulkQueue.length) * 100) : 0;

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className={`p-6 rounded-3xl border ${cardClass}`}>
      {/* Header + Single/Bulk Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
            isDark ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-teal-50 text-teal-700 border border-teal-200'
          }`}>
            <span className="material-symbols-outlined text-2xl">{mode === 'bulk' ? 'drive_folder_upload' : 'cloud_upload'}</span>
          </div>
          <div>
            <h2 className="text-lg font-bold">{t('مركز الرفع والمسح الضوئي (OCR)', 'Upload & OCR Center')}</h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {mode === 'bulk'
                ? t('ارفع مئات العقود والوثائق دفعة واحدة مع المطابقة التلقائية للموظف عبر الرقم الوظيفي في اسم الملف (مثل V25.pdf)', 'Upload hundreds of contracts/documents at once with automatic employee matching by Badge No. in filename (e.g. V25.pdf)')
                : t('ارفع الوثائق واربطها بالموظف والتصنيف وتاريخ الانتهاء مع الفهرسة النصية للبحث السريع', 'Upload documents linked to an employee, category, expiry date, and searchable OCR text')}
            </p>
          </div>
        </div>

        <div className={`inline-flex p-1 rounded-xl border self-start sm:self-auto ${isDark ? 'bg-slate-900 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              mode === 'single'
                ? 'bg-teal-600 text-white shadow'
                : isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-sm">upload_file</span>
            <span>{t('رفع فردي', 'Single Upload')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('bulk')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              mode === 'bulk'
                ? 'bg-teal-600 text-white shadow'
                : isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-sm">drive_folder_upload</span>
            <span>{t('رفع جماعي ذكي (Bulk)', 'Smart Bulk Upload')}</span>
          </button>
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

      {mode === 'single' ? (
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
      ) : (
        /* BULK UPLOAD MODE */
        <div className="space-y-5">
          {/* Batch Settings */}
          <div className={`p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 ${
            isDark ? 'bg-slate-900/50 border-white/10' : 'bg-slate-50 border-slate-200'
          }`}>
            <div>
              <label className="block text-[11px] font-bold mb-1">{t('التصنيف الموحد للدفعة', 'Batch Category')}</label>
              <select value={bulkCategoryId} onChange={e => setBulkCategoryId(e.target.value)} className={inputClass} disabled={isBulkRunning}>
                <option value="">{t('-- بدون تصنيف --', '-- Uncategorized --')}</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{isAr ? c.name_ar : c.name_en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">{t('بادئة العنوان (اختياري)', 'Title Prefix (Optional)')}</label>
              <input
                type="text"
                value={bulkTitlePrefix}
                onChange={e => setBulkTitlePrefix(e.target.value)}
                placeholder={t('مثال: عقد عمل 2027 -', 'e.g. Contract 2027 -')}
                className={inputClass}
                disabled={isBulkRunning}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">{t('تاريخ الإصدار الموحد', 'Batch Issue Date')}</label>
              <input type="date" value={bulkIssueDate} onChange={e => setBulkIssueDate(e.target.value)} className={inputClass} disabled={isBulkRunning} />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">{t('تاريخ الانتهاء الموحد', 'Batch Expiry Date')}</label>
              <input type="date" value={bulkExpiryDate} onChange={e => setBulkExpiryDate(e.target.value)} className={inputClass} disabled={isBulkRunning} />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">{t('وسوم موحدة', 'Batch Tags')}</label>
              <input
                type="text"
                value={bulkTags}
                onChange={e => setBulkTags(e.target.value)}
                placeholder="contract, 2027"
                className={inputClass}
                disabled={isBulkRunning}
              />
            </div>
          </div>

          {/* Multi-file Dropzone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setBulkDragging(true); }}
            onDragLeave={() => setBulkDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setBulkDragging(false);
              if (!isBulkRunning) handleBulkFilesAdded(e.dataTransfer.files);
            }}
            onClick={() => !isBulkRunning && bulkInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-all ${
              bulkDragging
                ? 'border-teal-500 bg-teal-500/10'
                : isDark
                  ? 'border-white/15 bg-slate-900/40 hover:border-teal-500/60'
                  : 'border-slate-300 bg-slate-50 hover:border-teal-500 hover:bg-teal-50/30'
            }`}
          >
            <input
              ref={bulkInputRef}
              type="file"
              multiple
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.txt"
              onChange={(e) => {
                handleBulkFilesAdded(e.target.files);
                if (bulkInputRef.current) bulkInputRef.current.value = '';
              }}
            />
            <span className="material-symbols-outlined text-5xl text-teal-500 mb-2 block">drive_folder_upload</span>
            <p className="text-sm font-bold mb-1">
              {t('اسحب جميع ملفات العقود (حتى 350+ ملف PDF) وأفلتها هنا دفعة واحدة', 'Drag & drop all contract files (350+ PDFs) here at once')}
            </p>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {t('تسمية الملف المقترحة للمطابقة التلقائية: V25.pdf أو V326_Contract_2027.pdf', 'Recommended naming for auto-matching: V25.pdf or V326_Contract_2027.pdf')}
            </p>
          </div>

          {/* Queue Summary & Controls */}
          {bulkQueue.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className={`px-3 py-1 rounded-full ${isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'}`}>
                    {t('الإجمالي:', 'Total:')} {bulkQueue.length}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600">
                    ✓ {t('متطابق تلقائياً:', 'Matched:')} {bulkMatchedCount}
                  </span>
                  {bulkUnmatchedCount > 0 && (
                    <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-600">
                      ⚠ {t('غير متطابق:', 'Unmatched:')} {bulkUnmatchedCount}
                    </span>
                  )}
                  {bulkDoneCount > 0 && (
                    <span className="px-3 py-1 rounded-full bg-teal-500/15 text-teal-600">
                      ✅ {t('تم رفعه:', 'Uploaded:')} {bulkDoneCount}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipUnmatched}
                      onChange={e => setSkipUnmatched(e.target.checked)}
                      disabled={isBulkRunning}
                    />
                    <span>{t('تخطي الملفات غير المرتبطة بموظف', 'Skip unmatched files')}</span>
                  </label>

                  {!isBulkRunning ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setBulkQueue([])}
                        className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                      >
                        {t('مسح القائمة', 'Clear Queue')}
                      </button>
                      <button
                        type="button"
                        onClick={handleStartBulkUpload}
                        className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">rocket_launch</span>
                        <span>{t(`بدء الرفع الجماعي (${bulkQueue.length} ملف)`, `Start Bulk Upload (${bulkQueue.length} files)`)}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { bulkCancelRef.current = true; }}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                    >
                      {t('إيقاف الرفع', 'Stop Upload')}
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              {(isBulkRunning || bulkProcessedCount > 0) && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>{t('تقدم الرفع الجماعي', 'Bulk Upload Progress')}</span>
                    <span className="font-mono">{bulkProcessedCount} / {bulkQueue.length} ({bulkProgressPct}%)</span>
                  </div>
                  <div className={`w-full h-3 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                    <div
                      className="h-full bg-teal-500 transition-all duration-300"
                      style={{ width: `${bulkProgressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Queue Table */}
              <div className={`rounded-2xl border overflow-hidden max-h-[380px] overflow-y-auto ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                <table className="w-full text-xs">
                  <thead className={isDark ? 'bg-slate-900 text-slate-400 sticky top-0' : 'bg-slate-100 text-slate-600 sticky top-0'}>
                    <tr>
                      <th className="py-2.5 px-3 text-start">#</th>
                      <th className="py-2.5 px-3 text-start">{t('اسم الملف', 'File Name')}</th>
                      <th className="py-2.5 px-3 text-start">{t('الحجم', 'Size')}</th>
                      <th className="py-2.5 px-3 text-start">{t('الموظف المطابق', 'Matched Employee')}</th>
                      <th className="py-2.5 px-3 text-start">{t('الحالة', 'Status')}</th>
                      <th className="py-2.5 px-3 text-end"></th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-white/5' : 'divide-slate-100'}`}>
                    {bulkQueue.map((item, idx) => (
                      <tr key={item.key} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                        <td className="py-2 px-3 font-mono opacity-60">{idx + 1}</td>
                        <td className="py-2 px-3 font-semibold max-w-[220px] truncate" title={item.file.name}>{item.file.name}</td>
                        <td className="py-2 px-3 font-mono opacity-70">{Math.max(1, Math.round(item.file.size / 1024))} KB</td>
                        <td className="py-2 px-3">
                          <select
                            value={item.matchedEmployeeId}
                            onChange={e => handleBulkEmployeeChange(item.key, e.target.value)}
                            disabled={isBulkRunning || item.status === 'done'}
                            className={`px-2 py-1 rounded-lg border text-xs max-w-[240px] ${
                              item.matchedEmployeeId
                                ? (isDark ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-300 text-emerald-900')
                                : (isDark ? 'bg-amber-950/30 border-amber-500/40 text-amber-300' : 'bg-amber-50 border-amber-300 text-amber-900')
                            }`}
                          >
                            <option value="">{t('-- غير مطابق (اختر موظفاً) --', '-- Unmatched (Select Employee) --')}</option>
                            {employees.map(emp => (
                              <option key={emp.id} value={emp.id}>
                                {(emp.badge_no || emp.employee_id) ? `[${emp.badge_no || emp.employee_id}] ` : ''}
                                {isAr ? (emp.full_name_ar || emp.full_name_en) : (emp.full_name_en || emp.full_name_ar)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3 font-bold">
                          {item.status === 'pending' && <span className="opacity-60">{t('بانتظار الرفع', 'Pending')}</span>}
                          {item.status === 'uploading' && <span className="text-blue-500">{t('جاري الرفع...', 'Uploading...')}</span>}
                          {item.status === 'done' && <span className="text-emerald-600">✅ {t('تم', 'Done')}</span>}
                          {item.status === 'skipped' && <span className="text-amber-600">⏭ {t('تم التخطي', 'Skipped')}</span>}
                          {item.status === 'error' && <span className="text-rose-500" title={item.errorMsg}>❌ {t('فشل', 'Failed')}</span>}
                        </td>
                        <td className="py-2 px-3 text-end">
                          {!isBulkRunning && item.status !== 'done' && (
                            <button
                              type="button"
                              onClick={() => setBulkQueue(prev => prev.filter(q => q.key !== item.key))}
                              className="text-rose-500 hover:underline text-xs cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
