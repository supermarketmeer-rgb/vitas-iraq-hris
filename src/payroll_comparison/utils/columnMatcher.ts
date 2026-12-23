import type {
  ColumnInfo,
  ColumnMappingEntry,
  FieldDataType,
  MappingConfig,
  ParsedSheet,
} from '../types/payroll';
import { normalizeHeaderName } from './normalizers';

interface CanonicalDefinition {
  key: string;
  labelEn: string;
  labelAr: string;
  defaultType: FieldDataType;
  aliases: string[];
  /** Higher matchPriority is claimed first so specific fields never collide with generic ones. */
  matchPriority?: number;
  /** Disallow substring containment if another modifier word could cause false positives. */
  exactOnly?: boolean;
}

/** Primary matching/display keys (always detected for employee identification). */
const KEY_FIELDS: CanonicalDefinition[] = [
  {
    key: 'employee_id',
    labelEn: 'Employee ID',
    labelAr: 'رقم الموظف',
    defaultType: 'text',
    aliases: [
      'employee id', 'emp id', 'emp no', 'emp num', 'emp number', 'emp code',
      'employee no', 'employee number', 'employee code', 'staff id', 'staff no',
      'badge no', 'badge id', 'badge', 'payroll id', 'worker id', 'id no', 'id',
      'رقم الموظف', 'الرقم الوظيفي', 'كود الموظف', 'رقم وظيفي', 'معرف الموظف',
      'رمز الموظف', 'الرقم', 'رقم العامل', 'رقم',
    ],
  },
  {
    key: 'employee_name',
    labelEn: 'Employee Name',
    labelAr: 'اسم الموظف',
    defaultType: 'text',
    aliases: [
      'employee name', 'emp name', 'full name', 'staff name', 'worker name', 'name',
      'اسم الموظف', 'الاسم الكامل', 'اسم كامل', 'الاسم الرباعي', 'الاسم', 'اسم العامل',
    ],
  },
];

/** Exact 16 payroll columns to compare (in requested order). */
export const ALLOWED_COMPARISON_FIELDS: CanonicalDefinition[] = [
  {
    key: 'basic_salary',
    labelEn: 'Basic Salary',
    labelAr: 'Basic Salary',
    defaultType: 'number',
    matchPriority: 10,
    aliases: [
      'basic salary', 'basic pay', 'base salary', 'base pay', 'basic',
      'salary basic', 'base',
      'الراتب الاساسي', 'الراتب الأساسي', 'راتب اساسي', 'راتب أساسي',
      'الاساسي', 'الأساسي', 'اساسي الراتب', 'أساسي الراتب',
    ],
  },
  {
    key: 'basic_salary_this_month',
    labelEn: 'Basic salary for this month',
    labelAr: 'Basic salary for this month',
    defaultType: 'number',
    matchPriority: 30,
    aliases: [
      'basic salary for this month', 'basic salary this month',
      'basic for this month', 'basic this month', 'current month basic',
      'current basic salary', 'this month basic salary', 'this month basic',
      'monthly basic salary', 'actual basic salary', 'basic salary month',
      'الراتب الاساسي لهذا الشهر', 'الراتب الأساسي لهذا الشهر',
      'الاساسي لهذا الشهر', 'الأساسي لهذا الشهر',
      'اساسي هذا الشهر', 'أساسي هذا الشهر',
    ],
  },
  {
    key: 'phone_allowance',
    labelEn: 'phone allowance',
    labelAr: 'phone allowance',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'phone allowance', 'mobile allowance', 'telephone allowance',
      'telecom allowance', 'cell phone allowance', 'cell allowance',
      'phone allow', 'mobile allow', 'phone', 'mobile', 'telephone',
      'بدل الهاتف', 'بدل هاتف', 'بدل الجوال', 'بدل جوال',
      'بدل الموبايل', 'بدل موبايل', 'بدل اتصال', 'مخصص هاتف', 'هاتف',
    ],
  },
  {
    key: 'fixed_incentive',
    labelEn: 'Fixed incentive',
    labelAr: 'Fixed incentive',
    defaultType: 'number',
    matchPriority: 30,
    aliases: [
      'fixed incentive', 'fixed incentives', 'fixed inc', 'static incentive',
      'الحافز الثابت', 'الحوافز الثابتة', 'حافز ثابت', 'حوافز ثابتة',
    ],
  },
  {
    key: 'incentive',
    labelEn: 'incentive',
    labelAr: 'incentive',
    defaultType: 'number',
    matchPriority: 10,
    aliases: [
      'incentive', 'incentives', 'variable incentive', 'monthly incentive',
      'الحافز', 'الحوافز', 'حافز', 'حوافز',
    ],
  },
  {
    key: 'fixed_transportation',
    labelEn: 'Fixed transportation',
    labelAr: 'Fixed transportation',
    defaultType: 'number',
    matchPriority: 30,
    aliases: [
      'fixed transportation', 'fixed transport', 'fixed transportation allowance',
      'fixed transport allowance', 'fixed trans', 'fixed trans allowance',
      'بدل النقل الثابت', 'النقل الثابت', 'نقل ثابت',
      'المواصلات الثابتة', 'بدل المواصلات الثابت', 'مواصلات ثابتة',
    ],
  },
  {
    key: 'transportation',
    labelEn: 'transportation',
    labelAr: 'transportation',
    defaultType: 'number',
    matchPriority: 10,
    aliases: [
      'transportation', 'transport', 'transport allowance',
      'transportation allowance', 'trans allowance', 'trans',
      'بدل النقل', 'بدل نقل', 'النقل', 'بدل المواصلات', 'بدل مواصلات',
      'المواصلات', 'مواصلات', 'نقل',
    ],
  },
  {
    key: 'fixed_bonus',
    labelEn: 'Fixed Bonus',
    labelAr: 'Fixed Bonus',
    defaultType: 'number',
    matchPriority: 30,
    aliases: [
      'fixed bonus', 'fixed bonuses', 'static bonus',
      'المكافأة الثابتة', 'المكافات الثابتة', 'المكافآت الثابتة',
      'مكافأة ثابتة', 'مكافات ثابتة', 'مكافآت ثابتة', 'بونص ثابت',
    ],
  },
  {
    key: 'bonus',
    labelEn: 'Bonus',
    labelAr: 'Bonus',
    defaultType: 'number',
    matchPriority: 10,
    aliases: [
      'bonus', 'bonuses', 'performance bonus', 'variable bonus', 'monthly bonus',
      'المكافأة', 'المكافآت', 'المكافات', 'مكافأة', 'مكافآت', 'مكافات', 'بونص',
    ],
  },
  {
    key: 'family_allowance',
    labelEn: 'Family Allowance',
    labelAr: 'Family Allowance',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'family allowance', 'family allowances', 'family allow',
      'spouse allowance', 'children allowance', 'child allowance', 'marital allowance',
      'بدل العائلة', 'بدل عائلة', 'المخصصات العائلية', 'مخصصات عائلية',
      'مخصص عائلي', 'علاوة عائلية', 'بدل اسري', 'بدل أسري', 'الزوجية', 'عائلية',
    ],
  },
  {
    key: 'certificate_allowance',
    labelEn: 'Certificate Allowance',
    labelAr: 'Certificate Allowance',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'certificate allowance', 'certificate allowances', 'cert allowance',
      'degree allowance', 'education allowance', 'academic allowance',
      'qualification allowance', 'certificates allowance',
      'بدل الشهادة', 'بدل شهادة', 'مخصصات الشهادة', 'مخصص الشهادة',
      'مخصص شهادة', 'علاوة الشهادة', 'علاوة شهادة', 'بدل المؤهل', 'شهادة',
    ],
  },
  {
    key: 'other_addition',
    labelEn: 'Other Addition',
    labelAr: 'Other Addition',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'other addition', 'other additions', 'others addition', 'other add',
      'additional addition', 'misc addition', 'other earning', 'other earnings',
      'addition other', 'other income',
      'اضافات اخرى', 'إضافات أخرى', 'اضافة اخرى', 'إضافة أخرى',
      'استحقاقات اخرى', 'استحقاقات أخرى', 'اضافات', 'إضافات',
    ],
  },
  {
    key: 'social_security',
    labelEn: 'Social Security',
    labelAr: 'Social Security',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'social security', 'social security contribution', 'social security deduction',
      'social insurance', 'gosi', 'pension', 'ssc', 'ss',
      'الضمان الاجتماعي', 'ضمان اجتماعي', 'استقطاع الضمان',
      'التأمينات الاجتماعية', 'التامينات الاجتماعية', 'التأمينات', 'التامينات', 'تقاعد',
    ],
  },
  {
    key: 'income_tax',
    labelEn: 'Income Tax',
    labelAr: 'Income Tax',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'income tax', 'withholding tax', 'salary tax', 'payroll tax', 'tax', 'taxes',
      'ضريبة الدخل', 'ضريبه الدخل', 'الضريبة', 'ضريبة', 'ضريبه', 'الضرائب',
    ],
  },
  {
    key: 'loan_payment',
    labelEn: 'Loan Payment',
    labelAr: 'Loan Payment',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'loan payment', 'loan payments', 'loan repayment', 'loan installment',
      'loan deduction', 'loans', 'loan', 'advance payment', 'salary advance',
      'سداد قرض', 'قسط قرض', 'قسط القرض', 'استقطاع قرض',
      'قسط سلفة', 'سداد سلفة', 'استقطاع سلفة',
      'السلف والقروض', 'السلف', 'سلفة', 'سلف', 'القروض', 'قرض', 'قروض',
    ],
  },
  {
    key: 'other_deductions',
    labelEn: 'Other Deductions',
    labelAr: 'Other Deductions',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'other deductions', 'other deduction', 'others deduction', 'other ded',
      'misc deduction', 'misc deductions', 'other cuts',
      'استقطاعات اخرى', 'استقطاعات أخرى', 'استقطاع اخر', 'استقطاع آخر',
      'خصومات اخرى', 'خصومات أخرى', 'خصم اخر', 'خصم آخر',
      'حسومات اخرى', 'حسومات أخرى', 'حسم اخر', 'حسم آخر',
    ],
  },
  {
    key: 'absence_days',
    labelEn: 'Absence Days',
    labelAr: 'Absence Days',
    defaultType: 'number',
    matchPriority: 20,
    aliases: [
      'absence days', 'absence (days)', 'absence day', 'absence',
      'absent days', 'days absent', 'no of absence days',
      'ايام الغياب', 'أيام الغياب', 'عدد ايام الغياب', 'الغياب', 'غياب',
    ],
  },
];

export const CANONICAL_FIELDS: CanonicalDefinition[] = [
  ...KEY_FIELDS,
  ...ALLOWED_COMPARISON_FIELDS,
];

function stripArabicDefinite(s: string): string {
  return s
    .split(' ')
    .map((tok) => (tok.length > 3 && tok.startsWith('ال') ? tok.slice(2) : tok))
    .join(' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

const GUARDED_GENERIC_KEYS = new Map<string, string[]>([
  ['basic_salary', ['this month', 'current month', 'هذا الشهر', 'لهذا الشهر']],
  ['incentive', ['fixed', 'ثابت', 'ثابتة', 'ثابته']],
  ['transportation', ['fixed', 'ثابت', 'ثابتة', 'ثابته']],
  ['bonus', ['fixed', 'ثابت', 'ثابتة', 'ثابته']],
]);

function findCanonicalKey(
  header: string,
  defs: CanonicalDefinition[],
): { key: string; confidence: number } | null {
  const norm = normalizeHeaderName(header);
  const normSimple = stripArabicDefinite(norm);

  // Pass 1: Strict exact alias match across all definitions
  for (const def of defs) {
    for (const alias of def.aliases) {
      const a = normalizeHeaderName(alias);
      const aSimple = stripArabicDefinite(a);
      if (norm === a || normSimple === aSimple) {
        return { key: def.key, confidence: 1.0 };
      }
    }
  }

  // Pass 2: Token boundary containment prioritizing longest/most specific alias
  let best: { key: string; confidence: number; specScore: number } | null = null;
  const paddedNorm = ` ${normSimple} `;

  for (const def of defs) {
    if (def.exactOnly) continue;

    // Prevent generic keys from swallowing headers containing specific qualifier words
    const forbidden = GUARDED_GENERIC_KEYS.get(def.key);
    if (forbidden && forbidden.some((w) => normSimple.includes(stripArabicDefinite(w)))) {
      continue;
    }

    for (const alias of def.aliases) {
      const a = normalizeHeaderName(alias);
      const aSimple = stripArabicDefinite(a);
      if (aSimple.length < 3) continue;

      const paddedAlias = ` ${aSimple} `;
      if (!paddedNorm.includes(paddedAlias)) continue;

      const wordCount = aSimple.split(' ').filter(Boolean).length;
      const coverage = aSimple.length / Math.max(normSimple.length, 1);
      const specScore = wordCount * 10 + (def.matchPriority ?? 10) * 0.1 + coverage;
      const confidence = Math.min(0.95, 0.7 + coverage * 0.25);

      if (!best || specScore > best.specScore) {
        best = { key: def.key, confidence, specScore };
      }
    }
  }

  return best ? { key: best.key, confidence: best.confidence } : null;
}

/**
 * Auto-match columns between Manual Payroll and HR System Payroll sheets.
 * Compares strictly the 16 specified payroll columns (plus ID & Name for matching/display).
 */
export function autoMatchColumns(
  manualSheet: ParsedSheet,
  hrSheet: ParsedSheet,
  _language: 'ar' | 'en' = 'ar',
): MappingConfig {
  const manualUsed = new Set<number>();
  const hrUsed = new Set<number>();

  // 1. Identify Employee ID & Name keys first
  const manualKeys = manualSheet.columns.map((col) => ({
    col,
    match: findCanonicalKey(col.header, KEY_FIELDS),
  }));
  const hrKeys = hrSheet.columns.map((col) => ({
    col,
    match: findCanonicalKey(col.header, KEY_FIELDS),
  }));

  const pickBestForKey = (
    list: { col: ColumnInfo; match: { key: string; confidence: number } | null }[],
    used: Set<number>,
    key: string,
  ): { col: ColumnInfo; confidence: number } | null => {
    const candidates = list
      .filter((item) => !used.has(item.col.index) && item.match?.key === key)
      .sort((a, b) => (b.match?.confidence ?? 0) - (a.match?.confidence ?? 0));
    if (candidates.length === 0) return null;
    return { col: candidates[0].col, confidence: candidates[0].match!.confidence };
  };

  const manualId = pickBestForKey(manualKeys, manualUsed, 'employee_id');
  const hrId = pickBestForKey(hrKeys, hrUsed, 'employee_id');
  if (manualId) manualUsed.add(manualId.col.index);
  if (hrId) hrUsed.add(hrId.col.index);

  const manualName = pickBestForKey(manualKeys, manualUsed, 'employee_name');
  const hrName = pickBestForKey(hrKeys, hrUsed, 'employee_name');
  if (manualName) manualUsed.add(manualName.col.index);
  if (hrName) hrUsed.add(hrName.col.index);

  // 2. Match remaining columns ONLY against the 16 allowed comparison fields
  const manualCanonical = manualSheet.columns
    .filter((col) => !manualUsed.has(col.index))
    .map((col) => ({
      col,
      match: findCanonicalKey(col.header, ALLOWED_COMPARISON_FIELDS),
    }));
  const hrCanonical = hrSheet.columns
    .filter((col) => !hrUsed.has(col.index))
    .map((col) => ({
      col,
      match: findCanonicalKey(col.header, ALLOWED_COMPARISON_FIELDS),
    }));

  // Claim higher-specificity definitions first so e.g. Fixed incentive never collides with incentive
  const matchOrder = [...ALLOWED_COMPARISON_FIELDS].sort(
    (a, b) => (b.matchPriority ?? 10) - (a.matchPriority ?? 10),
  );

  const matchedByKey = new Map<string, ColumnMappingEntry>();
  let rowSeq = 1;

  for (const def of matchOrder) {
    const mMatch = pickBestForKey(manualCanonical, manualUsed, def.key);
    const hMatch = pickBestForKey(hrCanonical, hrUsed, def.key);

    if (mMatch && hMatch) {
      manualUsed.add(mMatch.col.index);
      hrUsed.add(hMatch.col.index);

      matchedByKey.set(def.key, {
        id: `col_${rowSeq++}`,
        label: def.labelEn,
        manualColIndex: mMatch.col.index,
        hrColIndex: hMatch.col.index,
        manualHeader: mMatch.col.header,
        hrHeader: hMatch.col.header,
        dataType: 'number',
        enabled: true,
        autoMatched: true,
        confidence: Math.min(mMatch.confidence, hMatch.confidence),
        canonicalKey: def.key,
      });
    }
  }

  // Output strictly in the exact user-requested order of the 16 columns
  const mappings: ColumnMappingEntry[] = [];
  for (const def of ALLOWED_COMPARISON_FIELDS) {
    const entry = matchedByKey.get(def.key);
    if (entry) mappings.push(entry);
  }

  return {
    manualIdColIndex: manualId?.col.index ?? null,
    hrIdColIndex: hrId?.col.index ?? null,
    manualNameColIndex: manualName?.col.index ?? null,
    hrNameColIndex: hrName?.col.index ?? null,
    normalizeLeadingZeros: true,
    ignoreDecimals: true,
    numericTolerance: 0.001,
    columns: mappings,
  };
}
