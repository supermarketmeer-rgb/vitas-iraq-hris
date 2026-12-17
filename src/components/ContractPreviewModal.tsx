import React, { useState, useEffect, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { toJpeg } from 'html-to-image';
import { api } from '../api/client';
import { CHF_IRAQ_LOGO_BASE64 } from '../data/contractHeaderLogo';
import { formatIraqiPhoneNumber } from '../utils/phoneHelper';
import { useDocumentRouting } from '../context/DocumentRoutingContext';
import { SendDocumentDialog } from './m365/SendDocumentDialog';
import { useApp } from '../context/AppContext';
import { getAnnexPages, AnnexPageItem } from './ContractAnnexPages';

interface ContractClause {
  id?: number | string;
  contract_type_id?: number | string;
  clause_number?: number;
  title_ar?: string;
  text_ar?: string;
}

interface ContractPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: any;
  contractTypes: any[];
  language?: string;
  companyProfile?: any;
  isEmployeeReadOnly?: boolean;
  allowPrint?: boolean;
}

export const CONTRACT_FONT_OPTIONS = [
  {
    id: 'Cairo',
    label: 'Cairo (الرسمي)',
    cssValue: "'Cairo', sans-serif",
    googleCssUrl: 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap',
  },
  {
    id: 'Tajawal',
    label: 'Tajawal',
    cssValue: "'Tajawal', sans-serif",
    googleCssUrl: 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap',
  },
  {
    id: 'Amiri',
    label: 'Amiri (أميري)',
    cssValue: "'Amiri', serif",
    googleCssUrl: 'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap',
  },
  {
    id: 'Noto Naskh Arabic',
    label: 'Noto Naskh Arabic (نسخ)',
    cssValue: "'Noto Naskh Arabic', serif",
    googleCssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap',
  },
  {
    id: 'Tahoma',
    label: 'Tahoma',
    cssValue: 'Tahoma, Arial, sans-serif',
    googleCssUrl: '',
  },
  {
    id: 'Times New Roman',
    label: 'Times New Roman',
    cssValue: "'Times New Roman', Times, serif",
    googleCssUrl: '',
  },
] as const;

const embeddedFontCssCache = new Map<string, string>();

async function buildEmbeddedFontCss(googleCssUrl: string): Promise<string> {
  if (!googleCssUrl) return '';
  const cached = embeddedFontCssCache.get(googleCssUrl);
  if (cached !== undefined) return cached;

  try {
    const res = await fetch(googleCssUrl);
    if (!res.ok) return '';
    let cssText = await res.text();
    const matches = Array.from(cssText.matchAll(/url\((https?:\/\/[^)]+)\)/g));
    const uniqueUrls = Array.from(new Set(matches.map(m => m[1].replace(/["']/g, ''))));

    const urlToDataUri = new Map<string, string>();
    await Promise.all(
      uniqueUrls.map(async (fontUrl) => {
        try {
          const fRes = await fetch(fontUrl);
          if (!fRes.ok) return;
          const blob = await fRes.blob();
          const dataUri = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
          });
          if (dataUri) urlToDataUri.set(fontUrl, dataUri);
        } catch {
          // ignore individual font slice failure
        }
      })
    );

    urlToDataUri.forEach((dataUri, fontUrl) => {
      cssText = cssText.split(fontUrl).join(dataUri);
    });

    embeddedFontCssCache.set(googleCssUrl, cssText);
    return cssText;
  } catch {
    return '';
  }
}

export const ContractPreviewModal: React.FC<ContractPreviewModalProps> = ({
  isOpen,
  onClose,
  employee,
  contractTypes = [],
  language = 'ar',
  companyProfile,
  isEmployeeReadOnly = false,
  allowPrint = true
}) => {
  const { openDocumentRouting } = useDocumentRouting();
  const { isBranchManager } = useApp();
  const [selectedTypeId, setSelectedTypeId] = useState<number | string | null>(null);
  const [isM365DialogOpen, setIsM365DialogOpen] = useState(false);
  const [clauses, setClauses] = useState<ContractClause[]>([]);
  const [showMetaTable, setShowMetaTable] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [activeDocFilter, setActiveDocFilter] = useState<string>('all');
  const [selectedFontId, setSelectedFontId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('vitas_contract_font_family');
      if (saved && CONTRACT_FONT_OPTIONS.some(f => f.id === saved)) return saved;
    } catch {}
    return 'Cairo';
  });

  const selectedFontConfig = useMemo(
    () => CONTRACT_FONT_OPTIONS.find(f => f.id === selectedFontId) || CONTRACT_FONT_OPTIONS[0],
    [selectedFontId]
  );

  useEffect(() => {
    try {
      localStorage.setItem('vitas_contract_font_family', selectedFontId);
    } catch {}
  }, [selectedFontId]);

  // Helper to get clauses from localStorage synchronously
  const getCachedClauses = (typeId: number | string | null): ContractClause[] => {
    if (!typeId) return [];
    try {
      const raw = localStorage.getItem(`vitas_contract_clauses_${typeId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}

    // Check other types with matching name
    try {
      const ct = contractTypes.find((c: any) => c.id === Number(typeId) || c.id === typeId);
      if (ct?.name_ar) {
        for (const other of contractTypes) {
          if (other.name_ar === ct.name_ar && other.id !== typeId) {
            const rawOther = localStorage.getItem(`vitas_contract_clauses_${other.id}`);
            if (rawOther) {
              const pOther = JSON.parse(rawOther);
              if (Array.isArray(pOther) && pOther.length > 0) return pOther;
            }
          }
        }
      }
    } catch (e) {}

    return [];
  };

  // Helper to count clauses
  const getCachedClauseCount = (typeId: number | string): number => {
    return getCachedClauses(typeId).length;
  };

  // Sorted contract types prioritizing official contracts (عقد موظف جديد first, then عقد دائمي)
  const sortedContractTypes = useMemo(() => {
    return [...contractTypes].sort((a, b) => {
      const getPriority = (item: any) => {
        const name = String(item.name_ar || item.name_en || '').trim();
        if (name === 'عقد موظف جديد' || name === 'New Employee Contract') return 1;
        if (name === 'عقد دائمي' || name === 'Permanent Contract') return 2;
        return 10;
      };
      return getPriority(a) - getPriority(b);
    });
  }, [contractTypes]);

  // Match initial contract type from employee data
  useEffect(() => {
    if (employee && sortedContractTypes.length > 0) {
      const start = String(employee.originalStartDate || employee.original_start_date || employee.contract_original_start || employee.joinDate || '').split('T')[0].trim();
      const contractStart = String(employee.contractStartDate || employee.contract_start_date || '').split('T')[0].trim();
      const isNewEmployee = Boolean(start && contractStart && start === contractStart);

      const targetContractNameAr = isNewEmployee ? 'عقد موظف جديد' : 'عقد دائمي';
      const targetContractNameEn = isNewEmployee ? 'New Employee Contract' : 'Permanent Contract';

      // 1. Match the designated official contract type
      const matchingType = sortedContractTypes.find((ct: any) => {
        const nameAr = String(ct.name_ar || '').trim();
        const nameEn = String(ct.name_en || '').trim();
        return nameAr === targetContractNameAr || nameEn === targetContractNameEn;
      });

      if (matchingType) {
        setSelectedTypeId(matchingType.id);
        return;
      }

      // 2. Fallback to existing logic if any
      const preferred = sortedContractTypes.find((ct: any) => ct.name_ar === 'عقد موظف جديد' || ct.name_en === 'New Employee Contract')
        || sortedContractTypes.find((ct: any) => ct.name_ar === 'عقد دائمي' || ct.name_en === 'Permanent Contract');

      if (preferred) {
        setSelectedTypeId(preferred.id);
        return;
      }

      setSelectedTypeId(sortedContractTypes[0]?.id || null);
    }
  }, [isOpen, employee, sortedContractTypes]);

  // Listen for real-time contract clause updates from Settings Templates tab
  useEffect(() => {
    const handleUpdate = (e: any) => {
      const updatedTypeId = e?.detail?.contractTypeId;
      if (!selectedTypeId || !updatedTypeId || updatedTypeId === selectedTypeId || String(updatedTypeId) === String(selectedTypeId)) {
        if (e?.detail?.clauses && Array.isArray(e.detail.clauses)) {
          setClauses(e.detail.clauses);
          setIsLoading(false);
        } else if (selectedTypeId) {
          const fresh = getCachedClauses(selectedTypeId);
          setClauses(fresh);
          setIsLoading(false);
        }
      }
    };
    window.addEventListener('vitas_contract_clauses_updated', handleUpdate);
    return () => window.removeEventListener('vitas_contract_clauses_updated', handleUpdate);
  }, [selectedTypeId]);

  // Load clauses immediately from localStorage, then verify with API in background
  useEffect(() => {
    if (!isOpen || !selectedTypeId) {
      if (!isOpen) setClauses([]);
      return;
    }

    // 1. Synchronously load from localStorage immediately (0ms delay)
    const cached = getCachedClauses(selectedTypeId);
    if (cached.length > 0) {
      setClauses(cached);
      setIsLoading(false);
    } else {
      setClauses([]);
      setIsLoading(true);
    }

    // 2. Background check API with a 3-second timeout
    let isCancelled = false;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const fetchFromApi = async () => {
      try {
        let res: any = await api.getContractClauses(selectedTypeId.toString());
        clearTimeout(timeoutId);

        // If this contract_type_id returned 0 clauses, check sibling types with the same name
        if (Array.isArray(res) && res.length === 0) {
          const currentCt = contractTypes.find((c: any) => c.id === Number(selectedTypeId) || c.id === selectedTypeId);
          if (currentCt?.name_ar || currentCt?.name_en) {
            const siblings = contractTypes.filter(
              (other: any) =>
                other.id !== selectedTypeId &&
                ((currentCt.name_ar && other.name_ar === currentCt.name_ar) ||
                  (currentCt.name_en && other.name_en === currentCt.name_en))
            );
            for (const sib of siblings) {
              try {
                const sibRes: any = await api.getContractClauses(String(sib.id));
                if (Array.isArray(sibRes) && sibRes.length > 0) {
                  res = sibRes;
                  break;
                }
              } catch {}
            }
          }
        }

        if (!isCancelled && Array.isArray(res) && res.length > 0) {
          setClauses(res);
          try {
            localStorage.setItem(`vitas_contract_clauses_${selectedTypeId}`, JSON.stringify(res));
          } catch (e) {}
        }
      } catch (err) {
        // Ignore API timeout/error if localStorage already provided data
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchFromApi();

    return () => {
      isCancelled = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [isOpen, selectedTypeId, contractTypes]);

  // Selected contract type object
  const currentContractType = useMemo(() => {
    return contractTypes.find((ct: any) => ct.id === Number(selectedTypeId) || ct.id === selectedTypeId);
  }, [contractTypes, selectedTypeId]);

  // Format number to Arabic words fallback
  const numberToArabicWords = (n: number): string => {
    if (!n || n === 0) return 'صفر';
    const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة',
      'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر',
      'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
    const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
    const hundreds = ['', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة'];

    if (n < 20) return ones[n];
    if (n < 100) {
      const t = Math.floor(n / 10);
      const o = n % 10;
      return o ? `${ones[o]} و ${tens[t]}` : tens[t];
    }
    if (n < 1000) {
      const h = Math.floor(n / 100);
      const rem = n % 100;
      return rem ? `${hundreds[h]} و ${numberToArabicWords(rem)}` : hundreds[h];
    }
    if (n < 1000000) {
      const th = Math.floor(n / 1000);
      const rem = n % 1000;
      const thWord = th === 1 ? 'ألف' : th === 2 ? 'ألفان' : `${numberToArabicWords(th)} آلاف`;
      return rem ? `${thWord} و ${numberToArabicWords(rem)}` : thWord;
    }
    const mil = Math.floor(n / 1000000);
    const rem = n % 1000000;
    const milWord = mil === 1 ? 'مليون' : mil === 2 ? 'مليونان' : `${numberToArabicWords(mil)} ملايين`;
    return rem ? `${milWord} و ${numberToArabicWords(rem)}` : milWord;
  };

  // HTML escaping helper to prevent DOM XSS in contract preview
  const escapeHtml = (str: any): string => {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  // Safe string helper for replacing placeholders in clauses
  // Safe string helper for replacing placeholders in clauses with exact Word bold & underline styling
  const replacePlaceholders = (text: string, rich: boolean = true): string => {
    if (!text || !employee) return text || '';

    const rawEmpNameAr = employee.fullName || employee.full_name_ar || employee.name_ar || employee.name || '';
    const empNameAr = escapeHtml(rawEmpNameAr);
    const empNameEn = escapeHtml(employee.fullNameEn || employee.full_name_en || employee.name_en || rawEmpNameAr);
    const empId = escapeHtml(employee.employeeId || employee.employee_id || (employee.id ? `VTS-${employee.id}` : ''));
    const badgeNo = escapeHtml(employee.badgeNo || employee.badge_no || empId);
    const jobTitleAr = escapeHtml(employee.jobTitle || employee.position_ar || employee.position || '');
    const deptAr = escapeHtml(employee.department || employee.department_ar || '');
    const branchAr = escapeHtml(employee.branch || employee.location_ar || '');
    const city = escapeHtml(employee.city || employee.branch || employee.location_ar || 'بغداد');
    const rawPhone = employee.phone || employee.mobile || employee.phone_number || employee.phoneNumber || employee.mobileNo || employee.emergencyPhone || '';
    const phone = escapeHtml(formatIraqiPhoneNumber(rawPhone) || rawPhone || '');
    const email = escapeHtml(employee.personalEmail || employee.personal_email || employee.email || '');
    const birthDate = escapeHtml(employee.dob || employee.birthDate || employee.birth_date || '');

    const basicSalaryNum = Number(employee.basicSalary || employee.salary || 0);
    const basicSalaryPlain = basicSalaryNum > 0 ? `${basicSalaryNum.toLocaleString()}` : '0';
    
    // Check written salary from employee record first
    const rawWritten = employee.writtenBasicSalaryAr || employee.written_basic_salary_ar;
    const writtenSalaryPlain = (rawWritten && rawWritten !== 'N/A' && rawWritten.trim() !== '')
      ? rawWritten
      : (basicSalaryNum > 0 ? `${numberToArabicWords(basicSalaryNum)} دينار عراقي` : 'صفر دينار');

    const transAllowance = employee.transportationFixed ? `${Number(employee.transportationFixed).toLocaleString()} د.ع` : '0 د.ع';
    const phoneAllowance = employee.phoneAllowance ? `${Number(employee.phoneAllowance).toLocaleString()} د.ع` : '0 د.ع';

    const startDate = employee.contractStartDate && employee.contractStartDate !== 'N/A' ? employee.contractStartDate : (employee.originalStartDate || employee.joinDate || '');
    const endDate = employee.contractEndDate && employee.contractEndDate !== 'N/A' ? employee.contractEndDate : '';
    const term = currentContractType?.name_ar || employee.termOfContract || 'عقد محدد المدة';
    const grade = employee.grade || 'G-4';
    const nationalId = employee.nationalId || employee.national_id || employee.passportNo || '';
    const companyName = 'مؤسسة الإسكان التعاونية CHF';

    // Rich HTML formatted values (Bold + Underline where Word has them)
    const styledEmpName = rich ? `<u><strong class="font-bold underline text-slate-900">${empNameAr}</strong></u>` : empNameAr;
    const styledJobTitle = rich ? `<u><strong class="font-bold underline text-slate-900">${jobTitleAr}</strong></u>` : jobTitleAr;
    const styledBranch = rich ? `<u><strong class="font-bold underline text-slate-900">${branchAr}</strong></u>` : branchAr;
    const styledSalary = rich ? `<u><strong class="font-bold underline text-slate-900">${basicSalaryPlain}</strong></u>` : `${basicSalaryPlain} د.ع`;
    const styledWrittenSalary = rich ? `<u><strong class="font-bold underline text-slate-900">${writtenSalaryPlain}</strong></u>` : writtenSalaryPlain;
    const styledStartDate = rich ? `<strong class="font-bold text-slate-900">${startDate}</strong>` : startDate;
    const styledEndDate = rich ? `<strong class="font-bold text-slate-900">${endDate}</strong>` : endDate;

    // In العنوان الكامل and الطرف الثاني headers, address and name are plain text matching the Word document (no underline)
    let textToProcess = text;
    if (rich) {
      if (textToProcess.includes('العنوان الكامل:')) {
        textToProcess = textToProcess.replace(/العنوان الكامل:[^\n]+/g, (match) => {
          return match
            .replace(/{location_ar}/g, branchAr)
            .replace(/{branch_ar}/g, branchAr)
            .replace(/{city}/g, city)
            .replace(/{phone}/g, phone);
        });
      }
      if (textToProcess.includes('الطرف الثاني:')) {
        textToProcess = textToProcess.replace(/الطرف الثاني:[^\n]+/g, (match) => {
          return match.replace(/{employee_name_ar}/g, empNameAr);
        });
      }
    }

    let res = textToProcess
      .replace(/{employee_name_ar}/g, styledEmpName)
      .replace(/{employee_name_en}/g, empNameEn)
      .replace(/{employee_id}/g, empId)
      .replace(/{badge_no}/g, badgeNo)
      .replace(/{position_ar}/g, styledJobTitle)
      .replace(/{job_title_ar}/g, styledJobTitle)
      .replace(/{department_ar}/g, deptAr)
      .replace(/{location_ar}/g, styledBranch)
      .replace(/{branch_ar}/g, styledBranch)
      .replace(/{city}/g, city)
      .replace(/{phone}/g, phone)
      .replace(/{email}/g, email)
      .replace(/{birth_date}/g, birthDate)
      .replace(/{basic_salary}/g, styledSalary)
      .replace(/{written_basic_salary_ar}/g, styledWrittenSalary)
      .replace(/{transportation_fixed}/g, transAllowance)
      .replace(/{phone_allowance}/g, phoneAllowance)
      .replace(/{contract_start_date}/g, styledStartDate)
      .replace(/{contract_end_date}/g, styledEndDate)
      .replace(/{term_of_contract}/g, term)
      .replace(/{grade}/g, grade)
      .replace(/{national_id_no}/g, nationalId)
      .replace(/{institution_name}/g, companyName);

    if (rich) {
      // 1. اتفق الطرفان المتعاقدان على ما يلي: (Bold + Underline in Word)
      res = res.replace(/اتفق الطرفان المتعاقدان على ما يلي:/g, '<u><strong class="font-bold underline text-slate-900">اتفق الطرفان المتعاقدان على ما يلي:</strong></u>');

      // 2. Format salary amounts in parentheses if already hardcoded in text
      res = res.replace(/رقما\s*\(([^)]+)\)/g, (match, p1) => {
        if (p1.includes('<u')) return match;
        return `رقما (<u><strong class="font-bold underline text-slate-900">${p1}</strong></u>)`;
      });
      res = res.replace(/كتابة\s*\(([^)]+)\)/g, (match, p1) => {
        if (p1.includes('<u')) return match;
        return `كتابة (<u><strong class="font-bold underline text-slate-900">${p1}</strong></u>)`;
      });

      // 3. سادساً subheadings (Bold + Underline in Word)
      res = res.replace(/المعلومات السرية\s*:/g, '<u><strong class="font-bold underline text-slate-900">المعلومات السرية :</strong></u>');
      res = res.replace(/عدم المنافسة\s*:/g, '<u><strong class="font-bold underline text-slate-900">عدم المنافسة:</strong></u>');
      res = res.replace(/(?:3\.\s*)?الملكية الفكرية\s*:/g, '<u><strong class="font-bold underline text-slate-900">3. الملكية الفكرية :</strong></u>');

      // 4. Ensure any phone number displayed in clause text has leading 0
      res = res.replace(/(رقم الهاتف النقال\s*\()\s*([^\)]+)\)/g, (match, prefix, p1) => {
        const formatted = formatIraqiPhoneNumber(p1.trim());
        return `${prefix}${formatted || p1})`;
      });
      res = res.replace(/(رقم الموبايل:?\s*)([0-9\+\s\-]+)/g, (match, prefix, p1) => {
        const formatted = formatIraqiPhoneNumber(p1.trim());
        return `${prefix}${formatted || p1}`;
      });
    }

    return res;
  };

  // Helper to split clauses into exact 4 pages matching Word desktop documents
  const splitClause4 = (text: string) => {
    const idx = text.indexOf('6. ');
    if (idx !== -1) return [text.slice(0, idx).trim(), text.slice(idx).trim()];
    const lines = text.split('\n');
    if (lines.length > 5) return [lines.slice(0, 5).join('\n').trim(), lines.slice(5).join('\n').trim()];
    return [text, ''];
  };

  const splitClause5 = (text: string) => {
    const hasProbation = text.includes('فترة اختبار') || text.includes('90 يوما');
    if (hasProbation) {
      const idx = text.indexOf('12. ');
      if (idx !== -1) return [text.slice(0, idx).trim(), text.slice(idx).trim()];
    } else {
      const matchGov = text.match(/(?=13\.\s)|(?=يجوز للطرف الاول)/);
      if (matchGov && matchGov.index !== undefined) {
        return [text.slice(0, matchGov.index).trim(), text.slice(matchGov.index).trim()];
      }
    }
    const idx12 = text.indexOf('12. ');
    if (idx12 !== -1) return [text.slice(0, idx12).trim(), text.slice(idx12).trim()];
    return [text, ''];
  };

  const splitClause7 = (text: string) => {
    const match = text.match(/(?=(?:3\.\s*|3\.)?الملكية الفكرية)/);
    if (match && match.index !== undefined) {
      return [text.slice(0, match.index).trim(), text.slice(match.index).trim()];
    }
    return [text, ''];
  };

  // Helper to render preamble with bold labels and underlined data matching Word formatting
  const renderPreamble = (rawText: string) => {
    const text = replacePlaceholders(rawText, true);
    const lines = text.split('\n');

    return (
      <div className="preamble-container space-y-1 text-[12px] sm:text-[12.5px] leading-[1.42] mb-2">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="h-1"></div>;

          if (trimmed.startsWith('الطرف الاول:')) {
            const rest = trimmed.replace('الطرف الاول:', '').trim();
            return (
              <p key={idx} className="preamble-line m-0 text-justify">
                <span className="font-bold text-slate-900">الطرف الاول:</span>{' '}
                <span dangerouslySetInnerHTML={{ __html: rest }} />
              </p>
            );
          }

          if (trimmed.startsWith('الطرف الثاني:')) {
            const rest = trimmed.replace('الطرف الثاني:', '').trim();
            return (
              <p key={idx} className="preamble-line m-0 text-justify">
                <span className="font-bold text-slate-900">الطرف الثاني:</span>{' '}
                <span dangerouslySetInnerHTML={{ __html: rest }} />
              </p>
            );
          }

          if (trimmed.startsWith('العنوان الكامل:')) {
            const rest = trimmed.replace('العنوان الكامل:', '').trim();
            const formattedRest = rest.replace(/(رقم الهاتف النقال\s*\()\s*([^\)]+)\)/g, (match, prefix, p1) => {
              const formatted = formatIraqiPhoneNumber(p1.trim());
              return `${prefix}${formatted || p1})`;
            });
            return (
              <p key={idx} className="preamble-line m-0 text-justify">
                <span className="font-bold text-slate-900">العنوان الكامل:</span>{' '}
                <span dangerouslySetInnerHTML={{ __html: formattedRest }} />
              </p>
            );
          }

          if (trimmed.startsWith('البريد الالكتروني')) {
            const colonIdx = trimmed.indexOf(':');
            const label = colonIdx !== -1 ? trimmed.slice(0, colonIdx + 1) : 'البريد الالكتروني الشخصي المعتمد للمراسلات:';
            const val = colonIdx !== -1 ? trimmed.slice(colonIdx + 1).trim() : trimmed.replace(/البريد الالكتروني\s*(الشخصي)?\s*(المعتمد)?\s*(للمراسلات)?/g, '').trim();
            return (
              <p key={idx} className="preamble-line m-0">
                <span className="font-bold text-slate-900">{label}</span>{' '}
                <span dangerouslySetInnerHTML={{ __html: val }} />
              </p>
            );
          }

          if (trimmed.startsWith('رقم الموبايل:')) {
            const rest = trimmed.replace('رقم الموبايل:', '').trim();
            const formattedPhone = formatIraqiPhoneNumber(rest) || rest;
            return (
              <p key={idx} className="preamble-line m-0">
                <span className="font-bold text-slate-900">رقم الموبايل:</span>{' '}
                <span dangerouslySetInnerHTML={{ __html: formattedPhone }} />
              </p>
            );
          }

          if (trimmed.startsWith('تاريخ الميلاد:') || trimmed.startsWith('تاريخ الميلاد')) {
            const rest = trimmed.replace(/تاريخ الميلاد:?/g, '').trim();
            return (
              <p key={idx} className="preamble-line m-0">
                <span className="font-bold text-slate-900">تاريخ الميلاد:</span>{' '}
                <span dangerouslySetInnerHTML={{ __html: rest }} />
              </p>
            );
          }

          if (trimmed.startsWith('رقم البطاقة الوطنية:') || trimmed.startsWith('رقم البطاقة الوطنية')) {
            const rest = trimmed.replace(/رقم البطاقة الوطنية:?/g, '').trim();
            return (
              <p key={idx} className="preamble-line m-0">
                <span className="font-bold text-slate-900">رقم البطاقة الوطنية:</span>{' '}
                <span dangerouslySetInnerHTML={{ __html: rest }} />
              </p>
            );
          }

          if (trimmed === 'محل العقد:' || trimmed.startsWith('محل العقد:')) {
            const rest = trimmed.replace('محل العقد:', '').trim();
            return (
              <div key={idx} className="mt-2">
                <span className="font-bold text-slate-900 block mb-0.5">محل العقد:</span>
                {rest && (
                  <div 
                    className="clause-text text-justify m-0"
                    dangerouslySetInnerHTML={{ __html: rest }}
                  />
                )}
              </div>
            );
          }

          if (trimmed.includes('اتفق الطرفان المتعاقدان على ما يلي')) {
            return (
              <p key={idx} className="my-2.5">
                <u className="font-bold underline text-slate-900">
                  اتفق الطرفان المتعاقدان على ما يلي:
                </u>
              </p>
            );
          }

          return (
            <div 
              key={idx} 
              className="clause-text text-justify m-0"
              dangerouslySetInnerHTML={{ __html: trimmed }}
            />
          );
        })}
      </div>
    );
  };

  // Helper to render standard clause with HTML formatting (Bold & Underline)
  const renderClause = (clause: ContractClause) => {
    const hasTitle = Boolean(clause.title_ar && clause.title_ar.trim() !== '');
    const renderedTitle = hasTitle ? replacePlaceholders(clause.title_ar!.trim(), false) : '';
    const renderedText = replacePlaceholders(clause.text_ar || '', true);

    return (
      <div key={clause.id || clause.clause_number} className="clause-block mb-1.5">
        {hasTitle && (
          <h4 className="clause-title font-bold text-slate-900 text-[12.5px] sm:text-[13px] mb-0.5 leading-snug">
            {renderedTitle}
          </h4>
        )}
        <div 
          className="clause-text text-justify text-slate-800 m-0 leading-[1.42] whitespace-pre-line text-[12px] sm:text-[12.5px]"
          dangerouslySetInnerHTML={{ __html: renderedText }}
        />
      </div>
    );
  };

  // Helper to compute 4 structured pages matching Word docx
  const getContractPages = () => {
    if (clauses.length === 0) return [];

    // Map clauses by clause_number
    const c1 = clauses.find(c => c.clause_number === 1) || clauses[0];
    const c2 = clauses.find(c => c.clause_number === 2) || clauses[1];
    const c3 = clauses.find(c => c.clause_number === 3) || clauses[2];
    const c4 = clauses.find(c => c.clause_number === 4) || clauses[3];
    const c5 = clauses.find(c => c.clause_number === 5) || clauses[4];
    const c6 = clauses.find(c => c.clause_number === 6) || clauses[5];
    const c7 = clauses.find(c => c.clause_number === 7) || clauses[6];
    const c8 = clauses.find(c => c.clause_number === 8) || clauses[7];
    const c9 = clauses.find(c => c.clause_number === 9) || clauses[8];
    const c10 = clauses.find(c => c.clause_number === 10) || clauses[9];
    const c11 = clauses.find(c => c.clause_number === 11) || clauses[10];
    const c12 = clauses.find(c => c.clause_number === 12) || clauses[11];
    const c13 = clauses.find(c => c.clause_number === 13) || clauses[12];

    // Split Clause 4 (third clause) into Part 1 (items 1-5) and Part 2 (items 6-13)
    const [c4_part1, c4_part2] = splitClause4(c4?.text_ar || '');

    // Split Clause 5 (fourth clause) into Part 1 and Part 2
    const [c5_part1, c5_part2] = splitClause5(c5?.text_ar || '');

    // Split Clause 7 (sixth clause) into Part 1 (Confidentiality & Non-compete) and Part 2 (Intellectual Property)
    const [c7_part1, c7_part2] = splitClause7(c7?.text_ar || '');

    return [
      {
        pageNumber: 1,
        isFirstPage: true,
        isLastPage: false,
        hasStamp: true,
        hasSignatures: false,
        content: (
          <>
            {c1 && renderPreamble(c1.text_ar || '')}
            {c2 && renderClause(c2)}
            {c3 && renderClause(c3)}
            {c4 && (
              <div className="clause-block mb-1.5">
                <h4 className="clause-title font-bold text-slate-900 text-[12.5px] sm:text-[13px] mb-0.5">
                  {replacePlaceholders(c4.title_ar || 'ثالثا: - التزامات الطرف الثاني:', false)}
                </h4>
                <div 
                  className="clause-text text-justify text-slate-800 m-0 leading-[1.42] whitespace-pre-line text-[12px] sm:text-[12.5px]"
                  dangerouslySetInnerHTML={{ __html: replacePlaceholders(c4_part1, true) }}
                />
              </div>
            )}
          </>
        )
      },
      {
        pageNumber: 2,
        isFirstPage: false,
        isLastPage: false,
        hasStamp: true,
        hasSignatures: false,
        content: (
          <>
            {c4_part2 && (
              <div className="clause-block mb-1.5">
                <div 
                  className="clause-text text-justify text-slate-800 m-0 leading-[1.42] whitespace-pre-line text-[12px] sm:text-[12.5px]"
                  dangerouslySetInnerHTML={{ __html: replacePlaceholders(c4_part2, true) }}
                />
              </div>
            )}
            {c5 && (
              <div className="clause-block mb-1.5">
                <h4 className="clause-title font-bold text-slate-900 text-[12.5px] sm:text-[13px] mb-0.5">
                  {replacePlaceholders(c5.title_ar || 'رابعا: الاحكام العامة :', false)}
                </h4>
                <div 
                  className="clause-text text-justify text-slate-800 m-0 leading-[1.42] whitespace-pre-line text-[12px] sm:text-[12.5px]"
                  dangerouslySetInnerHTML={{ __html: replacePlaceholders(c5_part1, true) }}
                />
              </div>
            )}
          </>
        )
      },
      {
        pageNumber: 3,
        isFirstPage: false,
        isLastPage: false,
        hasStamp: true,
        hasSignatures: false,
        content: (
          <>
            {c5_part2 && (
              <div className="clause-block mb-1.5">
                <div 
                  className="clause-text text-justify text-slate-800 m-0 leading-[1.42] whitespace-pre-line text-[12px] sm:text-[12.5px]"
                  dangerouslySetInnerHTML={{ __html: replacePlaceholders(c5_part2, true) }}
                />
              </div>
            )}
            {c6 && renderClause(c6)}
            {c7 && (
              <div className="clause-block mb-1.5">
                <h4 className="clause-title font-bold text-slate-900 text-[12.5px] sm:text-[13px] mb-0.5">
                  {replacePlaceholders(c7.title_ar || 'سادسا: السرية وعدم المنافسة وحقوق الملكية الفكرية :', false)}
                </h4>
                <div 
                  className="clause-text text-justify text-slate-800 m-0 leading-[1.42] whitespace-pre-line text-[12px] sm:text-[12.5px]"
                  dangerouslySetInnerHTML={{ __html: replacePlaceholders(c7_part1, true) }}
                />
              </div>
            )}
          </>
        )
      },
      {
        pageNumber: 4,
        isFirstPage: false,
        isLastPage: true,
        hasStamp: false,
        hasSignatures: true,
        content: (
          <>
            {c7_part2 && (
              <div className="clause-block mb-1.5">
                <h4 className="clause-subtitle font-bold text-slate-900 text-[12.5px] sm:text-[13px] mb-0.5">
                  <u className="underline font-bold">3. الملكية الفكرية :</u>
                </h4>
                <div 
                  className="clause-text text-justify text-slate-800 m-0 leading-[1.42] whitespace-pre-line text-[12px] sm:text-[12.5px]"
                  dangerouslySetInnerHTML={{ __html: replacePlaceholders(c7_part2.replace(/^(?:3\.\s*|3\.)?الملكية الفكرية\s*:?\s*/, ''), true) }}
                />
              </div>
            )}
            {c8 && renderClause(c8)}
            {c9 && renderClause(c9)}
            {c10 && renderClause(c10)}
            {c11 && renderClause(c11)}
            {c12 && renderClause(c12)}
            {c13 && renderClause(c13)}
          </>
        )
      }
    ];
  };

  // Collect non-dark app CSS rules so Tailwind layout/grid/border classes work identically in Print/PDF windows
  const collectLightAppStyles = (): string => {
    try {
      const chunks: string[] = [];
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          if (sheet.href && /fonts\.googleapis\.com/i.test(sheet.href)) return;
          const rules = sheet.cssRules;
          if (!rules) return;
          Array.from(rules).forEach((rule) => {
            const txt = rule.cssText;
            if (!txt) return;
            // Skip Google font-face, dark-mode overrides, and global app @page/@media print rules (which enforce 10mm margin)
            if (
              txt.includes('.dark') ||
              txt.includes('@font-face') ||
              txt.includes('@page') ||
              /@media\s+print/i.test(txt) ||
              (typeof CSSRule !== 'undefined' && (rule.type === CSSRule.PAGE_RULE || (rule as any).conditionText === 'print'))
            ) {
              return;
            }
            chunks.push(txt);
          });
        } catch {
          // ignore cross-origin sheets
        }
      });
      return chunks.join('\n');
    } catch {
      return '';
    }
  };

  // Print function
  const buildContractDocumentHtml = (includeAutoPrint: boolean, docTitle: string = ''): string | null => {
    const printContent = document.getElementById('printableContractArea');
    if (!printContent) return null;

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const innerHtml = printContent.innerHTML.replace(/src="\/logos\//g, `src="${origin}/logos/`);
    const appStyles = collectLightAppStyles();
    const fontFamilyCss = selectedFontConfig.cssValue;
    const googleFontLink = selectedFontConfig.googleCssUrl
      ? `<link href="${selectedFontConfig.googleCssUrl}" rel="stylesheet" crossorigin="anonymous">`
      : '';

    return `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
        <head>
          <meta charset="utf-8" />
          <title>${docTitle}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          ${googleFontLink}
          <style>
            ${appStyles}
          </style>
          <style>
            @page {
              size: A4 portrait;
              margin: 0;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              color: #000000 !important;
              direction: rtl;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
              font-family: ${fontFamilyCss} !important;
            }
            .contract-page,
            .contract-page * {
              box-sizing: border-box !important;
              font-family: ${fontFamilyCss} !important;
            }
            u, .underline {
              text-decoration: underline !important;
              text-underline-offset: 2px;
            }
            strong, b, .font-bold {
              font-weight: 700 !important;
            }
            .font-semibold {
              font-weight: 600 !important;
            }
            .font-extrabold {
              font-weight: 800 !important;
            }
            .contract-page-wrapper {
              margin: 0 !important;
              padding: 0 !important;
            }
            .page-number-indicator, .no-print {
              display: none !important;
            }
            .contract-page {
              page-break-after: always !important;
              break-after: page !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              width: 210mm !important;
              height: 295.5mm !important;
              min-height: 295.5mm !important;
              max-height: 295.5mm !important;
              display: flex !important;
              flex-direction: column !important;
              justify-content: flex-start !important;
              box-sizing: border-box !important;
              padding: 9mm 14mm 8.5mm 14mm !important;
              margin: 0 auto !important;
              border: none !important;
              border-radius: 0 !important;
              box-shadow: none !important;
              background: #ffffff !important;
              overflow: hidden !important;
            }
            .contract-page-body {
              flex: 1 1 auto !important;
              font-size: 9.5pt !important;
              line-height: 1.46 !important;
              overflow: visible !important;
            }
            .contract-core-page .contract-page-body {
              flex: 0 1 auto !important;
            }
            .contract-page-wrapper:last-child .contract-page {
              page-break-after: avoid !important;
              break-after: auto !important;
            }
            .contract-page-header {
              text-align: center;
              margin-bottom: 4px !important;
              flex-shrink: 0 !important;
            }
            .contract-logos-row {
              display: flex !important;
              align-items: center !important;
              justify-content: space-between !important;
              width: 100% !important;
              direction: rtl;
              margin-bottom: 2px !important;
            }
            .contract-header-logo {
              display: inline-block;
              margin: 0 !important;
              height: 40px !important;
              max-width: 175px !important;
              object-fit: contain;
            }
            .contract-main-title {
              text-align: center;
              font-size: 14pt !important;
              font-weight: 800 !important;
              margin: 2px 0 5px 0 !important;
              color: #000000;
            }
            .clause-block {
              margin-bottom: 3.5px !important;
            }
            .clause-title {
              font-weight: 700 !important;
              font-size: 10pt !important;
              color: #000000;
              margin-top: 3px !important;
              margin-bottom: 1.5px !important;
              line-height: 1.35 !important;
            }
            .clause-subtitle {
              font-weight: 700 !important;
              font-size: 10pt !important;
              color: #000000;
              margin-top: 3px !important;
              margin-bottom: 1.5px !important;
            }
            .clause-text {
              text-align: justify;
              text-justify: inter-word;
              color: #000000;
              margin: 0 0 3px 0 !important;
              line-height: 1.46 !important;
              font-size: 9.5pt !important;
              white-space: pre-line;
            }
            .preamble-container {
              margin-bottom: 5px !important;
            }
            .preamble-line {
              margin-bottom: 2px !important;
              line-height: 1.46 !important;
              font-size: 9.5pt !important;
              text-align: justify;
              text-justify: inter-word;
            }
            .page-stamp-row {
              margin-top: 14px !important;
              padding-top: 5px !important;
              border-top: 1px dashed #64748b;
              display: flex !important;
              justify-content: space-between !important;
              align-items: flex-end !important;
              font-size: 9.8pt !important;
              line-height: 1.35 !important;
              flex-shrink: 0 !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            .page-stamp-row * {
              font-size: 9.8pt !important;
              line-height: 1.35 !important;
            }
            .stamp-box {
              border: 1.5px dashed #475569;
              border-radius: 6px;
              padding: 3px 12px;
              font-size: 9.8pt !important;
              font-weight: 700 !important;
              color: #334155;
              text-align: center;
            }
            .signatures-section {
              margin-top: 16px !important;
              padding-top: 5px !important;
              flex-shrink: 0 !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            .sig-title {
              text-align: center;
              font-weight: 700 !important;
              font-size: 10pt !important;
              margin-bottom: 2px !important;
            }
            .sig-divider {
              width: 100%;
              border-top: 1.5px solid #000000;
              margin-bottom: 4px !important;
            }
            .sig-table {
              width: 100%;
              border-collapse: collapse;
              font-size: 9.8pt !important;
            }
            .sig-table td {
              width: 50%;
              vertical-align: top;
              padding: 0 8px;
            }
            .sig-box {
              line-height: 1.4 !important;
              font-size: 9.8pt !important;
            }
            .sig-box p,
            .sig-box span {
              font-size: 9.8pt !important;
              margin: 0;
            }
            @media print {
              @page {
                size: A4 portrait;
                margin: 0;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              .no-print {
                display: none !important;
              }
            }
          </style>
        </head>
        <body>
          ${innerHtml}
          <script>
            function fitContractPagesToA4() {
              var pages = document.querySelectorAll('.contract-page');
              for (var i = 0; i < pages.length; i++) {
                var p = pages[i];
                var bodyEl = p.querySelector('.contract-page-body');
                if (!bodyEl) continue;
                var sizePt = 9.5;
                var lh = 1.46;
                var guard = 0;
                while (p.scrollHeight > p.clientHeight + 2 && guard < 18) {
                  sizePt = Math.max(7.6, sizePt - 0.15);
                  lh = Math.max(1.22, lh - 0.02);
                  bodyEl.style.setProperty('font-size', sizePt.toFixed(2) + 'pt', 'important');
                  bodyEl.style.setProperty('line-height', lh.toFixed(2), 'important');
                  var texts = bodyEl.querySelectorAll('.clause-text, .preamble-line');
                  for (var j = 0; j < texts.length; j++) {
                    texts[j].style.setProperty('font-size', sizePt.toFixed(2) + 'pt', 'important');
                    texts[j].style.setProperty('line-height', lh.toFixed(2), 'important');
                  }
                  guard++;
                }
              }
            }
            window.addEventListener('load', function() {
              ${includeAutoPrint ? `try { document.title = "${docTitle}"; } catch (e) {}` : ''}
              var run = function() {
                fitContractPagesToA4();
                ${includeAutoPrint ? `setTimeout(function() {
                  window.print();
                  setTimeout(function() { window.close(); }, 500);
                }, 180);` : ''}
              };
              if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(function() {
                  setTimeout(run, 100);
                });
              } else {
                setTimeout(run, 250);
              }
            });
          </script>
        </body>
      </html>
    `;
  };

  const handlePrint = () => {
    if (!allowPrint) {
      alert('سياسة الأمان والامتثال: الطباعة محظورة تماماً لهذه النسخة الإلكترونية المعتمدة.');
      return;
    }
    const htmlContent = buildContractDocumentHtml(true, '');
    if (!htmlContent) return;

    const printWindow = window.open('', '_blank', 'width=900,height=1100');
    if (!printWindow) {
      alert('يرجى السماح بالنوافذ المنبثقة للطباعة');
      return;
    }

    try {
      printWindow.document.title = "";
    } catch (e) {}

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleDownloadPdf = async () => {
    if (!allowPrint) {
      alert('سياسة الأمان والامتثال: التحميل والطباعة محظورة تماماً لهذه النسخة الإلكترونية المعتمدة.');
      return;
    }
    const container = document.getElementById('printableContractArea');
    if (!container) return;

    const pageNodes = Array.from(container.querySelectorAll('.contract-page')) as HTMLElement[];
    if (pageNodes.length === 0) {
      handlePrint();
      return;
    }

    setIsGeneratingPdf(true);
    try {
      // Ensure selected font is fully loaded in the browser and embedded inline for html-to-image
      if (document.fonts) {
        try {
          await document.fonts.load(`400 13px "${selectedFontId}"`);
          await document.fonts.load(`700 13px "${selectedFontId}"`);
          await document.fonts.ready;
        } catch {}
      }
      const embeddedFontCss = selectedFontConfig.googleCssUrl
        ? await buildEmbeddedFontCss(selectedFontConfig.googleCssUrl)
        : '';

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      for (let i = 0; i < pageNodes.length; i++) {
        const pageEl = pageNodes[i];

        // Temporarily enforce strict A4 box and auto-fit content so footer never clips or stretches
        const prevStyles = {
          width: pageEl.style.width,
          maxWidth: pageEl.style.maxWidth,
          height: pageEl.style.height,
          minHeight: pageEl.style.minHeight,
          maxHeight: pageEl.style.maxHeight,
          overflow: pageEl.style.overflow,
          borderRadius: pageEl.style.borderRadius,
          border: pageEl.style.border,
          boxShadow: pageEl.style.boxShadow,
          padding: pageEl.style.padding,
          fontFamily: pageEl.style.fontFamily,
        };
        const bodyEl = pageEl.querySelector('.contract-page-body') as HTMLElement | null;
        const prevBodyFontSize = bodyEl?.style.fontSize || '';
        const prevBodyLineHeight = bodyEl?.style.lineHeight || '';
        const textEls = bodyEl ? Array.from(bodyEl.querySelectorAll('.clause-text, .preamble-line')) as HTMLElement[] : [];
        const prevTextStyles = textEls.map(el => ({ fontSize: el.style.fontSize, lineHeight: el.style.lineHeight }));

        try {
          pageEl.style.width = '794px';
          pageEl.style.maxWidth = '794px';
          pageEl.style.height = '1122px';
          pageEl.style.minHeight = '1122px';
          pageEl.style.maxHeight = '1122px';
          pageEl.style.overflow = 'hidden';
          pageEl.style.borderRadius = '0';
          pageEl.style.border = 'none';
          pageEl.style.boxShadow = 'none';
          pageEl.style.padding = '9mm 14mm 8.5mm 14mm';
          pageEl.style.fontFamily = selectedFontConfig.cssValue;

          if (bodyEl) {
            let sizePx = 12.6;
            let lh = 1.46;
            let guard = 0;
            while (pageEl.scrollHeight > pageEl.clientHeight + 2 && guard < 18) {
              sizePx = Math.max(10.0, sizePx - 0.2);
              lh = Math.max(1.22, lh - 0.02);
              bodyEl.style.fontSize = `${sizePx.toFixed(2)}px`;
              bodyEl.style.lineHeight = lh.toFixed(2);
              textEls.forEach(el => {
                el.style.fontSize = `${sizePx.toFixed(2)}px`;
                el.style.lineHeight = lh.toFixed(2);
              });
              guard++;
            }
          }

          const toJpegOptions: any = {
            quality: 0.94,
            pixelRatio: 2,
            width: 794,
            height: 1122,
            backgroundColor: '#ffffff',
            cacheBust: false,
            filter: (node: HTMLElement) => {
              if (node instanceof HTMLElement && node.classList?.contains('no-print')) return false;
              return true;
            },
          };
          if (embeddedFontCss) {
            toJpegOptions.fontEmbedCSS = embeddedFontCss;
          } else if (!selectedFontConfig.googleCssUrl) {
            toJpegOptions.skipFonts = true;
          }

          const imgData = await toJpeg(pageEl, toJpegOptions);
          if (i > 0) pdf.addPage('a4', 'portrait');
          pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        } finally {
          pageEl.style.width = prevStyles.width;
          pageEl.style.maxWidth = prevStyles.maxWidth;
          pageEl.style.height = prevStyles.height;
          pageEl.style.minHeight = prevStyles.minHeight;
          pageEl.style.maxHeight = prevStyles.maxHeight;
          pageEl.style.overflow = prevStyles.overflow;
          pageEl.style.borderRadius = prevStyles.borderRadius;
          pageEl.style.border = prevStyles.border;
          pageEl.style.boxShadow = prevStyles.boxShadow;
          pageEl.style.padding = prevStyles.padding;
          pageEl.style.fontFamily = prevStyles.fontFamily;
          if (bodyEl) {
            bodyEl.style.fontSize = prevBodyFontSize;
            bodyEl.style.lineHeight = prevBodyLineHeight;
            textEls.forEach((el, idx) => {
              el.style.fontSize = prevTextStyles[idx].fontSize;
              el.style.lineHeight = prevTextStyles[idx].lineHeight;
            });
          }
        }
      }
      const safeFileName = `عقد_عمل_${empFullName.replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '_')}_${contractNumber}.pdf`;
      pdf.save(safeFileName);
    } catch (err) {
      console.error('PDF generation failed, falling back to print dialog:', err);
      handlePrint();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  if (!isOpen || !employee) return null;

  const empFullName = employee.fullName || employee.full_name_ar || employee.name_ar || employee.name || 'الموظف';
  const empJobTitle = employee.jobTitle || employee.position_ar || employee.position || '-';
  const empBranch = employee.branch || employee.location_ar || employee.department || '-';
  const empId = employee.employeeId || employee.employee_id || (employee.id ? `VTS-${employee.id}` : '-');
  const contractNumber = `CON-VTS-${employee.badgeNo || employee.badge_no || empId}-${new Date().getFullYear()}`;

  const contractPages = getContractPages();
  const annexPages = getAnnexPages(employee);
  const totalPagesCount = contractPages.length + annexPages.length; // 14 pages total

  const docTabs = [
    { id: 'all', label: `كافة المستندات (${totalPagesCount} صفحة)`, icon: 'auto_stories' },
    { id: 'contract', label: 'العقد الأساسي (4 صفحات)', icon: 'description' },
    { id: 'undertaking_1', label: 'التعهد 1', icon: 'verified_user' },
    { id: 'undertaking_2', label: 'التعهد 2', icon: 'lock' },
    { id: 'undertaking_3', label: 'التعهد 3', icon: 'policy' },
    { id: 'undertaking_full_time', label: 'تفرغ وظيفي', icon: 'schedule' },
    { id: 'undertaking_5', label: 'التعهد 5', icon: 'shield' },
    { id: 'medical_form', label: 'الاستمارة الطبية', icon: 'medical_services' },
    { id: 'insurance_beneficiaries', label: 'المستفيدين', icon: 'family_restroom' },
    { id: 'income_tax', label: 'Income Tax', icon: 'receipt_long' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white dark:bg-[#111827] w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Top Control Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-[#0a0c10]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-md shadow-teal-600/30">
              <span className="material-symbols-outlined text-lg">description</span>
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span>معاينة وثيقة عقد العمل والمستندات الملحقة</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-700 dark:text-teal-300">
                  {currentContractType?.name_ar || 'عقد عمل معتمد'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300">
                  {totalPagesCount} صفحة رسمية
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                الموظف: {empFullName} ({empId}) • {empJobTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Optional Summary Table Toggle (Admin only) */}
            {!isEmployeeReadOnly && (
              <button
                type="button"
                onClick={() => setShowMetaTable(!showMetaTable)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  showMetaTable
                    ? 'bg-blue-600 text-white border-blue-600 shadow'
                    : 'bg-white dark:bg-white/5 border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
                title="إظهار أو إخفاء جدول ملخص بيانات الموظف والراتب"
              >
                <span className="material-symbols-outlined text-sm">table_rows</span>
                <span>{showMetaTable ? 'إخفاء جدول البيانات' : 'إظهار جدول البيانات'}</span>
              </button>
            )}

            {/* Template & Font Selectors */}
            {!isEmployeeReadOnly && (
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-white/5 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/10">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  القالب:
                </span>
                <select
                  value={selectedTypeId || ''}
                  onChange={(e) => setSelectedTypeId(Number(e.target.value) || e.target.value)}
                  className="text-xs font-bold py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1a202c] text-slate-800 dark:text-slate-200 outline-none cursor-pointer shadow-2xs"
                >
                  {sortedContractTypes.map((ct: any) => {
                    const count = getCachedClauseCount(ct.id);
                    const isCurrent = (ct.id === Number(selectedTypeId) || ct.id === selectedTypeId);
                    const activeCount = isCurrent ? clauses.length : count;
                    const countLabel = activeCount > 0 ? ` (${activeCount} ${activeCount === 1 ? 'بند' : 'بنود'})` : '';
                    return (
                      <option key={ct.id} value={ct.id}>
                        {ct.name_ar || ct.name_en || ct.name}{countLabel}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* Contract Font Selector (Preserved 1-to-1 in Preview, Print & PDF) */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-white/5 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/10">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                الخط:
              </span>
              <select
                value={selectedFontId}
                onChange={(e) => setSelectedFontId(e.target.value)}
                title="اختر خط العقد المعتمد (يُطبق بنفس الشكل في المعاينة والطباعة وتصدير PDF)"
                className="text-xs font-bold py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1a202c] text-slate-800 dark:text-slate-200 outline-none cursor-pointer shadow-2xs"
              >
                {CONTRACT_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Print & Real PDF Download Buttons */}
            {allowPrint ? (
              <>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-teal-600/20 transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title="طباعة وثيقة العقد والمستندات الملحقة كاملة"
                >
                  <span className="material-symbols-outlined text-base">print</span>
                  <span>{isEmployeeReadOnly ? `طباعة (${totalPagesCount})` : `طباعة العقد والمستندات (${totalPagesCount} صفحة)`}</span>
                </button>
                <button
                  type="button"
                  disabled={isGeneratingPdf}
                  onClick={handleDownloadPdf}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title="تحميل ملف PDF حقيقي لكافة صفحات العقد"
                >
                  <span className="material-symbols-outlined text-base">{isGeneratingPdf ? 'hourglass_top' : 'download'}</span>
                  <span>{isGeneratingPdf ? 'جاري تجهيز PDF...' : 'تحميل PDF'}</span>
                </button>
              </>
            ) : (
              <div className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 border border-slate-700 text-xs font-bold flex items-center gap-1.5 select-none">
                <span className="material-symbols-outlined text-sm text-rose-400">lock</span>
                <span>الطباعة مقفلة (نسخة إلكترونية)</span>
              </div>
            )}

            {/* Document Routing & Delivery Button - Restricted for Branch Manager & Employee */}
            {!isBranchManager && !isEmployeeReadOnly && (
              <button
                type="button"
                onClick={() => {
                  const capturedHtml = buildContractDocumentHtml(false, `عقد عمل - ${empFullName}`);
                  openDocumentRouting({
                    documentType: 'employment_contract',
                    documentId: contractNumber,
                    documentTitle: `عقد عمل - ${empFullName}`,
                    sourceModule: 'contracts',
                    employeeId: String(employee.id || employee.employeeId || employee.employee_id || employee.badgeNo || employee.badge_no || ''),
                    employeeName: empFullName,
                    departmentId: String(employee.departmentId || employee.department_id || employee.department || ''),
                    branchId: String(employee.branchId || employee.branch_id || employee.branch || employee.location_ar || ''),
                    specificEmployeeIds: [
                      String(employee.id || ''),
                      String(employee.employeeId || employee.employee_id || ''),
                      String(employee.badgeNo || employee.badge_no || ''),
                      empFullName
                    ].filter(Boolean),
                    suggestedRecipient: 'specific_employee',
                    fileName: `${contractNumber}.pdf`,
                    fileType: 'application/pdf',
                    documentHtml: capturedHtml || undefined,
                    metadata: {
                      contractType: currentContractType?.name_ar,
                      salary: employee.basicSalary || employee.salary,
                      position: empJobTitle,
                      branch: empBranch,
                      badgeNo: employee.badgeNo || employee.badge_no
                    },
                    onSuccess: () => {
                      onClose();
                    }
                  });
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-600/20 transition-all cursor-pointer hover:scale-105 active:scale-95"
                title="إرسال وتوجيه العقد عبر البريد المؤسسي وتطبيق الموظف"
              >
                <span className="material-symbols-outlined text-base">forward_to_inbox</span>
                <span>توجيه العقد إلكترونياً</span>
              </button>
            )}

            {/* Direct Microsoft 365 Outlook Send Button - Restricted for Branch Manager & Employee */}
            {!isBranchManager && !isEmployeeReadOnly && (
              <button
                type="button"
                onClick={() => setIsM365DialogOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 hover:from-blue-600 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:scale-105 active:scale-95"
                title="إرسال العقد مباشرة إلى البريد المؤسسي للموظف عبر Microsoft 365"
              >
                <span className="material-symbols-outlined text-base">mark_email_read</span>
                <span>إرسال عبر Microsoft 365</span>
              </button>
            )}

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="إغلاق"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>

        {/* Document Quick Switcher Tabs */}
        <div className="px-4 py-2 border-b border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-slate-900 no-print">
          <div className={`flex items-center gap-2 ${isEmployeeReadOnly ? 'flex-nowrap overflow-x-auto pb-1 no-scrollbar' : 'flex-wrap'}`}>
            <span className="doc-tab-label text-xs font-black flex items-center gap-1 pl-1 shrink-0">
              <span className="material-symbols-outlined text-base text-teal-700">filter_list</span>
              <span>المستندات:</span>
            </span>
            {docTabs.map((tab) => {
              const isActive = activeDocFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveDocFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border shadow-2xs shrink-0 whitespace-nowrap ${
                    isActive ? 'doc-tab-selected ring-2 ring-teal-500/20' : 'doc-tab-unselected'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">
                    {tab.icon}
                  </span>
                  <span>
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Contract Preview Area (Scrollable Multi-Page Document) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-200/60 dark:bg-black/50 flex flex-col items-center">
          
          {/* Optional Metadata Table (Only if toggled ON by user) */}
          {showMetaTable && (
            <div className="w-full max-w-[800px] mb-6 bg-white dark:bg-[#1a202c] p-4 rounded-xl border border-slate-300 dark:border-white/10 shadow-md">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm text-teal-600">badge</span>
                <span>ملخص بيانات الموظف والراتب الأساسي</span>
              </h4>
              <table className="meta-summary-table w-full border-collapse text-[11px]">
                <tbody>
                  <tr>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 bg-slate-100 dark:bg-white/5 font-bold w-1/4">المسمى الوظيفي:</td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 text-slate-900 dark:text-slate-200 font-semibold w-1/4">{empJobTitle}</td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 bg-slate-100 dark:bg-white/5 font-bold w-1/4">موقع العمل والفرع:</td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 text-slate-900 dark:text-slate-200 font-semibold w-1/4">{empBranch}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 bg-slate-100 dark:bg-white/5 font-bold">الراتب الأساسي:</td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 text-emerald-600 font-bold font-mono">
                      {employee.basicSalary ? `${Number(employee.basicSalary).toLocaleString()} د.ع` : (employee.salary ? `${Number(employee.salary).toLocaleString()} د.ع` : '-')}
                    </td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 bg-slate-100 dark:bg-white/5 font-bold">الراتب كتابة:</td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 text-slate-900 dark:text-slate-200">
                      {employee.writtenBasicSalaryAr || `${numberToArabicWords(Number(employee.basicSalary || employee.salary || 0))} دينار`}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 bg-slate-100 dark:bg-white/5 font-bold">تاريخ بدء العقد:</td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 text-slate-900 dark:text-slate-200 font-mono">
                      {employee.contractStartDate || employee.originalStartDate || employee.joinDate || '-'}
                    </td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 bg-slate-100 dark:bg-white/5 font-bold">الدرجة الوظيفية:</td>
                    <td className="border border-slate-300 dark:border-slate-700 p-2 text-slate-900 dark:text-slate-200 font-semibold">{employee.grade || 'G-4'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {isLoading && clauses.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <span className="material-symbols-outlined text-3xl animate-spin">progress_activity</span>
              <p className="mt-2 text-sm font-semibold">جاري تحميل وثيقة العقد...</p>
            </div>
          ) : clauses.length === 0 ? (
            <div className="w-full max-w-[800px] py-12 px-6 text-center border-2 border-dashed border-slate-300 rounded-2xl bg-white shadow-sm my-6">
              <span className="material-symbols-outlined text-4xl text-slate-400">description</span>
              <p className="text-base font-bold text-slate-800 mt-2">لا توجد بنود مضافة لهذا القالب حتى الآن</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                لم يتم حفظ أي بنود لهذا القالب بعد. يمكنك كتابة بنود هذا العقد وتخصيصها من خلال:
                <br />
                <strong>شاشة الإعدادات ← تبويب القوالب (Templates)</strong>
              </p>
            </div>
          ) : (
            <div id="printableContractArea" className="w-full max-w-[800px]" dir="rtl">
              
              {/* 1. CONTRACT CORE PAGES (PAGES 1 to 4) */}
              {(activeDocFilter === 'all' || activeDocFilter === 'contract') && (
                contractPages.map((page) => (
                  <div key={`contract-page-${page.pageNumber}`} className="contract-page-wrapper mb-8">
                    {/* Visual Page Indicator Header in Preview */}
                    <div className="page-number-indicator flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 px-2 no-print">
                      <span className="bg-slate-200 dark:bg-white/10 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-2xs">
                        <span className="material-symbols-outlined text-sm">article</span>
                        <span>الصفحة {page.pageNumber} من {totalPagesCount}</span>
                      </span>
                      <span className="text-[11px] font-normal text-slate-400">
                        مؤسسة الإسكان التعاونية CHF • {currentContractType?.name_ar || 'عقد عمل'} (الصفحة {page.pageNumber} من 4)
                      </span>
                    </div>

                    {/* Single Contract Page Box */}
                    <div 
                      className={`contract-page contract-core-page bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 flex flex-col justify-start mx-auto ${page.isLastPage ? 'contract-page-last last-page' : ''}`}
                      style={{ width: '210mm', maxWidth: '100%', minHeight: '296.5mm', padding: '9mm 14mm 8.5mm 14mm', fontFamily: selectedFontConfig.cssValue }}
                    >
                      {/* Official VITAS & Global Communities Logos Header (Appears on EVERY page) */}
                      <div className="contract-page-header text-center mb-1.5">
                        <div className="contract-logos-row flex items-center justify-between px-1 mb-1" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                          <img 
                            src="/logos/exit_checklist_image1.jpeg" 
                            alt="VITAS Iraq Logo" 
                            className="contract-header-logo h-10 object-contain"
                            style={{ margin: 0, height: '40px' }}
                          />
                          <img 
                            src="/logos/exit_checklist_image2.jpeg" 
                            alt="Global Communities Iraq Logo" 
                            className="contract-header-logo h-10 object-contain"
                            style={{ margin: 0, height: '40px' }}
                          />
                        </div>
                        {page.isFirstPage && (
                          <h1 className="contract-main-title text-lg sm:text-xl font-bold text-slate-900 m-0 my-1">
                            عقد عمل
                          </h1>
                        )}
                      </div>

                      {/* Page Body Clauses */}
                      <div className="contract-page-body text-[12px] sm:text-[12.6px] leading-[1.46]">
                        {page.content}
                      </div>

                      {/* Bottom Stamp for Pages 1, 2, 3 (Compact spacing directly below last clause) */}
                      {page.hasStamp && (
                        <div className="page-stamp-row mt-3.5 pt-2 border-t border-dashed border-slate-400 flex justify-between items-end text-xs sm:text-[13px] text-slate-800">
                          <div className="space-y-0.5">
                            <div className="font-bold text-slate-900 text-xs sm:text-[13px]">الطرف الثاني</div>
                            <div className="font-bold text-slate-900 text-xs sm:text-[13px]">
                              الاسم: ................................................
                            </div>
                            <div className="font-bold text-slate-900 text-xs sm:text-[13px]">
                              التوقيع: ................................................
                            </div>
                          </div>
                          <div className="stamp-box border border-dashed border-slate-500 rounded-lg px-4 py-1.5 text-center text-xs sm:text-[13px] font-bold text-slate-600">
                            ختم المؤسسة
                          </div>
                        </div>
                      )}

                      {/* Official Signatures Section for Page 4 (Compact spacing directly below last clause) */}
                      {page.hasSignatures && (
                        <div className="signatures-section mt-4 pt-3 border-t-2 border-slate-900">
                          <div className="sig-title text-center font-bold text-xs sm:text-[14px] text-slate-900 mb-2">
                            نهاية العقد
                          </div>
                          <div className="sig-divider w-full border-t border-slate-400 mb-4"></div>

                          <table className="sig-table w-full text-xs sm:text-[14px]">
                            <tbody>
                              <tr>
                                {/* Right column: الطرف الأول */}
                                <td className="w-1/2 align-top pr-2 pl-4 text-right">
                                  <div className="sig-box space-y-2 text-xs sm:text-[14px]">
                                    <p className="font-bold text-slate-900 m-0 text-xs sm:text-[14px]">الطرف الأول: مؤسسة الإسكان التعاونية (CHF)</p>
                                    <p className="font-bold text-slate-800 m-0 text-xs sm:text-[14px]">عنها (إضافة لوظيفته) السيد: ثائر عذاب جاسم</p>
                                    <p className="font-bold text-slate-700 m-0 pt-2 text-xs sm:text-[14px]">التوقيع: ................................................</p>
                                    <div className="pt-2">
                                      <span className="inline-block border border-dashed border-slate-400 rounded-lg px-4 py-2 text-xs sm:text-[14px] text-slate-500 font-bold">
                                        ختم المؤسسة الرسمي
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                {/* Left column: الطرف الثاني */}
                                <td className="w-1/2 align-top pl-2 pr-4 text-right">
                                  <div className="sig-box space-y-2 text-xs sm:text-[14px]">
                                    <p className="font-bold text-slate-900 m-0 text-xs sm:text-[14px]">الطرف الثاني</p>
                                    <p className="font-bold text-slate-800 m-0 text-xs sm:text-[14px]">الاسم: ................................................</p>
                                    <p className="font-bold text-slate-700 m-0 pt-2 text-xs sm:text-[14px]">التوقيع: ................................................</p>
                                  </div>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}

                    </div>
                  </div>
                ))
              )}

              {/* 2. ATTACHED DOCUMENTS / ANNEXES (PAGES 5 to 14) - Appearing AFTER page 4 of the contract */}
              {annexPages.map((annex) => {
                const shouldShow =
                  activeDocFilter === 'all' ||
                  activeDocFilter === annex.documentKey ||
                  (activeDocFilter === 'undertaking_2' && annex.documentKey.startsWith('undertaking_2')) ||
                  (activeDocFilter === 'income_tax' && annex.documentKey.startsWith('income_tax'));

                if (!shouldShow) return null;

                return (
                  <div key={`annex-page-${annex.pageNumber}`} className="contract-page-wrapper mb-8">
                    {/* Visual Page Indicator Header in Preview */}
                    <div className="page-number-indicator flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 px-2 no-print">
                      <span className="bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-2xs">
                        <span className="material-symbols-outlined text-sm">verified</span>
                        <span>الصفحة {annex.pageNumber} من {totalPagesCount}</span>
                      </span>
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {annex.documentTitle}
                      </span>
                    </div>

                    {/* Single Annex Page Box matching Contract Page Styling & Selected Font */}
                    <div 
                      className="contract-page bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 flex flex-col justify-start mx-auto"
                      style={{ width: '210mm', maxWidth: '100%', minHeight: '296.5mm', padding: '9mm 14mm 8.5mm 14mm', fontFamily: selectedFontConfig.cssValue }}
                    >
                      {/* Official VITAS & Global Communities Logos Header (Appears on EVERY page) */}
                      <div className="contract-page-header text-center mb-1.5">
                        <div className="contract-logos-row flex items-center justify-between px-1 mb-1" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                          <img 
                            src="/logos/exit_checklist_image1.jpeg" 
                            alt="VITAS Iraq Logo" 
                            className="contract-header-logo h-10 object-contain"
                            style={{ margin: 0, height: '40px' }}
                          />
                          <img 
                            src="/logos/exit_checklist_image2.jpeg" 
                            alt="Global Communities Iraq Logo" 
                            className="contract-header-logo h-10 object-contain"
                            style={{ margin: 0, height: '40px' }}
                          />
                        </div>
                      </div>

                      {/* Annex Page Body */}
                      <div className="contract-page-body flex-1 flex flex-col text-xs sm:text-[12.5px] leading-relaxed">
                        {annex.content}
                      </div>
                    </div>
                  </div>
                );
              })}

            </div>
          )}

        </div>

      </div>

      {/* Microsoft 365 Send Dialog */}
      <SendDocumentDialog
        isOpen={isM365DialogOpen}
        onClose={() => setIsM365DialogOpen(false)}
        initialEmployeeId={String(employee?.id || employee?.employeeId || employee?.employee_id || '')}
        initialDocumentName={`عقد_عمل_${empFullName}_${contractNumber}.pdf`}
        sourceModule="contracts"
      />
    </div>
  );
};


