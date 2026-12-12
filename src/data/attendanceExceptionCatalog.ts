export type ExceptionEffectMode =
  | 'full_exempt'
  | 'diff_as_outside_office'
  | 'morning_punch_only'
  | 'specific_days'
  | 'reduced_hours'
  | 'maternity_leave'
  | 'shift_24_48'
  | 'part_time_days'
  | 'no_deduction_month';

export type ExceptionDurationType = 'permanent' | 'partial' | 'temporary';

export interface ExceptionCatalogItem {
  code: string;
  categoryAr: string;
  categoryEn: string;
  titleAr: string;
  titleEn: string;
  scopeAr: string;
  defaultRuleAr: string;
  defaultDurationType: ExceptionDurationType;
  defaultEffectMode: ExceptionEffectMode;
  defaultReductionHours?: number;
  requiresDateRange?: boolean;
  requiresWeekDays?: boolean;
  notesAr?: string;
}

export const EXCEPTION_WEEKDAYS = [
  { key: 'الأحد', labelAr: 'الأحد', labelEn: 'Sun' },
  { key: 'الاثنين', labelAr: 'الاثنين', labelEn: 'Mon' },
  { key: 'الثلاثاء', labelAr: 'الثلاثاء', labelEn: 'Tue' },
  { key: 'الأربعاء', labelAr: 'الأربعاء', labelEn: 'Wed' },
  { key: 'الخميس', labelAr: 'الخميس', labelEn: 'Thu' },
] as const;

export const EFFECT_MODE_LABELS: Record<
  ExceptionEffectMode,
  { ar: string; en: string; color: string }
> = {
  full_exempt: {
    ar: 'إعفاء كامل — دوام كامل تلقائياً (0 غياب)',
    en: 'Full Exemption — Full Attendance (0 Absence)',
    color: 'purple',
  },
  diff_as_outside_office: {
    ar: 'احتساب الفرق غير المبرر كعمل خارج المكتب',
    en: 'Unjustified Gap Credited as Outside Office',
    color: 'teal',
  },
  morning_punch_only: {
    ar: 'بصمة الدخول الصباحي فقط (تُحتسب دوام كامل)',
    en: 'Morning Check-In Punch Only',
    color: 'blue',
  },
  specific_days: {
    ar: 'أيام حضور محددة أسبوعياً (وباقي الأيام عمل خارج المكتب)',
    en: 'Specific Weekly Attendance Days',
    color: 'indigo',
  },
  reduced_hours: {
    ar: 'ساعات مخفضة / ساعة رضاعة يومياً (تُحتسب إجازة أخرى)',
    en: 'Reduced Hours / Daily Nursing Hour (Other Leave)',
    color: 'amber',
  },
  maternity_leave: {
    ar: 'إجازة أمومة رسمية ضمن فترة محددة',
    en: 'Official Maternity Leave Period',
    color: 'pink',
  },
  shift_24_48: {
    ar: 'نظام مناوبة 24 ساعة واستراحة يومين (24/48)',
    en: '24h Shift / 48h Rest Rotation',
    color: 'cyan',
  },
  part_time_days: {
    ar: 'دوام جزئي / عقد TSA (أيام محددة شهرياً)',
    en: 'Part-Time / TSA Contract Schedule',
    color: 'slate',
  },
  no_deduction_month: {
    ar: 'عدم اعتماد خصومات للفترة المحددة فقط',
    en: 'No Deductions Waiver (Specified Period Only)',
    color: 'emerald',
  },
};

export const EXCEPTION_CATEGORIES = [
  { ar: 'موقع العمل', en: 'Work Location' },
  { ar: 'جدول الدوام', en: 'Work Schedule' },
  { ar: 'ساعات العمل المخفضة', en: 'Reduced Working Hours' },
  { ar: 'الإجازات', en: 'Leaves' },
  { ar: 'طبيعة التعاقد', en: 'Contract Nature' },
  { ar: 'الفئات ذات النماذج الخاصة', en: 'Special Form Categories' },
  { ar: 'نظام المناوبات', en: 'Shift System' },
  { ar: 'احتساب الخصومات', en: 'Deductions Waiver' },
  { ar: 'ظروف خاصة', en: 'Special Circumstances' },
  { ar: 'آلية احتساب الوقت', en: 'Time Calculation Rule' },
] as const;

// Official Unified Attendance & Timesheet Exceptions Catalog (EX-01 to EX-23)
export const ATTENDANCE_EXCEPTION_CATALOG: ExceptionCatalogItem[] = [
  {
    code: 'EX-01',
    categoryAr: 'موقع العمل',
    categoryEn: 'Work Location',
    titleAr: 'عمل ميداني / خارج المكتب',
    titleEn: 'Field / Outside Office Work',
    scopeAr: 'تنفيذ مهام العمل خارج مقر المكتب خلال ساعات الدوام',
    defaultRuleAr: 'احتساب الساعات المعتمدة كعمل خارج المكتب بناءً على جدول أو اعتماد المسؤول',
    defaultDurationType: 'partial',
    defaultEffectMode: 'diff_as_outside_office',
    notesAr: 'يتطلب تحديد أيام/ساعات العمل خارج المكتب',
  },
  {
    code: 'EX-02',
    categoryAr: 'موقع العمل',
    categoryEn: 'Work Location',
    titleAr: 'عمل عن بُعد',
    titleEn: 'Remote Work',
    scopeAr: 'أداء العمل من المنزل أو موقع آخر دون الحضور للمكتب',
    defaultRuleAr: 'اعتماد ساعات العمل عن بُعد وفق الجدول أو موافقة المسؤول',
    defaultDurationType: 'partial',
    defaultEffectMode: 'full_exempt',
  },
  {
    code: 'EX-03',
    categoryAr: 'موقع العمل',
    categoryEn: 'Work Location',
    titleAr: 'عدم توفر جهاز بصمة في الفرع',
    titleEn: 'No Biometric Device in Branch',
    scopeAr: 'الفروع التي لا يوجد فيها جهاز بصمة (مثل أربيل والسليمانية)',
    defaultRuleAr: 'اعتماد سجل دوام بديل أو استمارة يدوية — دوام كامل خارج المكتب',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'full_exempt',
    notesAr: 'مثل أربيل والسليمانية',
  },
  {
    code: 'EX-04',
    categoryAr: 'موقع العمل',
    categoryEn: 'Work Location',
    titleAr: 'عدم توفر نظام بصمة في المكتب الفرعي (Satellite Office)',
    titleEn: 'Satellite Office Without Biometric System',
    scopeAr: 'مكتب فرعي لا يرتبط بنظام البصمة',
    defaultRuleAr: 'اعتماد استمارة دوام يدوية',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'full_exempt',
  },
  {
    code: 'EX-05',
    categoryAr: 'موقع العمل',
    categoryEn: 'Work Location',
    titleAr: 'عدم وجود بصمة للموظف / عدم اكتمال إعداد البصمة',
    titleEn: 'New Hire / Pending Biometric Enrollment',
    scopeAr: 'الموظف الجديد خلال الشهر الأول أو لحين إنشاء ملفه على جهاز البصمة',
    defaultRuleAr: 'اعتماد الدوام يدوياً مؤقتاً ثم تفعيل البصمة',
    defaultDurationType: 'temporary',
    defaultEffectMode: 'full_exempt',
    requiresDateRange: true,
    notesAr: 'تاريخ التعيين وموعد التفعيل مطلوبان',
  },
  {
    code: 'EX-06',
    categoryAr: 'جدول الدوام',
    categoryEn: 'Work Schedule',
    titleAr: 'بُعد السكن عن مقر العمل',
    titleEn: 'Distance of Residence from Office',
    scopeAr: 'السكن بعيد عن المكتب أو الفرع',
    defaultRuleAr: 'يحسب وقت الحضور مع الإجازات ويُعتبر الفرق غير المبرر عمل خارج المكتب وفق الجدول المعتمد',
    defaultDurationType: 'partial',
    defaultEffectMode: 'specific_days',
    requiresWeekDays: true,
    notesAr: 'لا يُحوّل تلقائياً إلى عمل خارج المكتب إلا إذا تم اعتماد ذلك',
  },
  {
    code: 'EX-07',
    categoryAr: 'جدول الدوام',
    categoryEn: 'Work Schedule',
    titleAr: 'السكن خارج المدينة / مسافة طويلة عن الفرع (35–55 كم)',
    titleEn: 'Residence Outside City (35–55 km+)',
    scopeAr: 'السكن في قضاء أو منطقة تبعد تقريباً 35–55 كم أو أكثر',
    defaultRuleAr: 'اعتماد أيام حضور محددة أسبوعياً أو بصمة صباحية فقط حسب الموافقة مع احتساب الفرق كعمل خارج المكتب',
    defaultDurationType: 'partial',
    defaultEffectMode: 'specific_days',
    requiresWeekDays: true,
  },
  {
    code: 'EX-08',
    categoryAr: 'جدول الدوام',
    categoryEn: 'Work Schedule',
    titleAr: 'أيام حضور محددة أسبوعياً',
    titleEn: 'Specific Weekly Attendance Days',
    scopeAr: 'الحضور الكامل في أيام محددة فقط (مثل الأحد والأربعاء أو الاثنين والخميس أو الأربعاء فقط)',
    defaultRuleAr: 'جدول دوام استثنائي بأيام حضور محددة أسبوعياً واحتساب الفرق كعمل خارج المكتب',
    defaultDurationType: 'partial',
    defaultEffectMode: 'specific_days',
    requiresWeekDays: true,
  },
  {
    code: 'EX-09',
    categoryAr: 'جدول الدوام',
    categoryEn: 'Work Schedule',
    titleAr: 'دوام صباحي فقط / بصمة دخول صباحية فقط',
    titleEn: 'Morning Check-In Punch Only',
    scopeAr: 'تسجيل الدخول صباحاً دون تطبيق نمط البصمة الاعتيادي',
    defaultRuleAr: 'اعتماد بصمة الدخول الصباحي فقط واحتساب الفرق غير المبرر كعمل خارج المكتب',
    defaultDurationType: 'partial',
    defaultEffectMode: 'morning_punch_only',
  },
  {
    code: 'EX-10',
    categoryAr: 'جدول الدوام',
    categoryEn: 'Work Schedule',
    titleAr: 'بصمة في بعض الأيام فقط',
    titleEn: 'Biometric Punch on Selected Days Only',
    scopeAr: 'الحضور بالبصمة في أيام محددة دون بقية الأيام',
    defaultRuleAr: 'اعتماد البصمة في الأيام المحددة وسجل بديل / عمل خارج المكتب لبقية الأيام',
    defaultDurationType: 'partial',
    defaultEffectMode: 'diff_as_outside_office',
    requiresWeekDays: true,
  },
  {
    code: 'EX-11',
    categoryAr: 'جدول الدوام',
    categoryEn: 'Work Schedule',
    titleAr: 'دوام كامل خارج المكتب',
    titleEn: 'Full-Time Outside Office Duty',
    scopeAr: 'موظف يؤدي كامل ساعات العمل خارج مقر الفرع',
    defaultRuleAr: 'اعتماد ساعات العمل خارج المكتب وعدم طلب بصمة الفرع',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'full_exempt',
  },
  {
    code: 'EX-12',
    categoryAr: 'ساعات العمل المخفضة',
    categoryEn: 'Reduced Working Hours',
    titleAr: 'ساعة رضاعة يومياً',
    titleEn: 'Daily Nursing / Lactation Hour',
    scopeAr: 'ساعة رضاعة ضمن فترة استحقاق محددة (سنة واحدة عادةً)',
    defaultRuleAr: 'النظام العادي مع احتساب ساعة يومياً كإجازات أخرى دون تسجيل نقص دوام',
    defaultDurationType: 'temporary',
    defaultEffectMode: 'reduced_hours',
    defaultReductionHours: 1,
    requiresDateRange: true,
    notesAr: 'تحديد تاريخ بداية ونهاية الاستحقاق إلزامي',
  },
  {
    code: 'EX-13',
    categoryAr: 'ساعات العمل المخفضة',
    categoryEn: 'Reduced Working Hours',
    titleAr: 'ساعات عمل مخفضة لأسباب عائلية أو صحية',
    titleEn: 'Reduced Hours (Family / Health Reasons)',
    scopeAr: 'تقليل ساعات العمل اليومية بموافقة الإدارة لفترة محددة',
    defaultRuleAr: 'النظام العادي مع احتساب ساعات التخفيض كإجازات أخرى وفق الأيام والفترة المعتمدة',
    defaultDurationType: 'temporary',
    defaultEffectMode: 'reduced_hours',
    defaultReductionHours: 1,
    requiresDateRange: true,
    requiresWeekDays: true,
  },
  {
    code: 'EX-14',
    categoryAr: 'الإجازات',
    categoryEn: 'Leaves',
    titleAr: 'إجازة أمومة',
    titleEn: 'Maternity Leave',
    scopeAr: 'إجازة أمومة خلال فترة محددة',
    defaultRuleAr: 'تسجيلها كإجازة أمومة رسمية ضمن فترة البداية والنهاية المعتمدة',
    defaultDurationType: 'temporary',
    defaultEffectMode: 'maternity_leave',
    requiresDateRange: true,
  },
  {
    code: 'EX-15',
    categoryAr: 'طبيعة التعاقد',
    categoryEn: 'Contract Nature',
    titleAr: 'موظف بعقد TSA / دوام جزئي (15 يوماً شهرياً)',
    titleEn: 'TSA Contract / Part-Time (15 Days/Month)',
    scopeAr: 'العمل 15 يوماً خلال الشهر وفق العقد',
    defaultRuleAr: 'جدول دوام شهري خاص وفق عقد TSA (بدون احتساب أيام الراحة غياباً)',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'part_time_days',
  },
  {
    code: 'EX-16',
    categoryAr: 'طبيعة التعاقد',
    categoryEn: 'Contract Nature',
    titleAr: 'عقد مقاولة / فني صيانة',
    titleEn: 'Contractor / Maintenance Technician',
    scopeAr: 'تقديم نموذج ساعات العمل والزيارات المعتمد من المشتريات',
    defaultRuleAr: 'اعتماد نموذج ساعات العمل والزيارات بدلاً من بصمة الموظفين',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'full_exempt',
  },
  {
    code: 'EX-17',
    categoryAr: 'الفئات ذات النماذج الخاصة',
    categoryEn: 'Special Form Categories',
    titleAr: 'المستشارون',
    titleEn: 'Consultants',
    scopeAr: 'تطبيق نموذج دوام خاص بحسب صفة المستشار',
    defaultRuleAr: 'اعتماد تقرير المنجزات أو نموذج أوقات عمل المستشارين حسب القاعدة المعتمدة',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'full_exempt',
  },
  {
    code: 'EX-18',
    categoryAr: 'الفئات ذات النماذج الخاصة',
    categoryEn: 'Special Form Categories',
    titleAr: 'المستشارون اللبنانيون',
    titleEn: 'Lebanese Consultants',
    scopeAr: 'استخدام استمارة أوقات عمل المستشارين',
    defaultRuleAr: 'اعتماد استمارة أوقات عمل المستشارين الخاصة',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'full_exempt',
  },
  {
    code: 'EX-19',
    categoryAr: 'الفئات ذات النماذج الخاصة',
    categoryEn: 'Special Form Categories',
    titleAr: 'مدير مفوض / حرس / وظائف ذات طبيعة خاصة',
    titleEn: 'Managing Director / Guards / Special Roles',
    scopeAr: 'تحديد آلية الدوام لكل وظيفة بقرار إداري',
    defaultRuleAr: 'إعفاء أو نظام دوام خاص وفق قرار الإدارة العليا',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'full_exempt',
  },
  {
    code: 'EX-20',
    categoryAr: 'نظام المناوبات',
    categoryEn: 'Shift System',
    titleAr: 'حارس بنظام 24 ساعة واستراحة يومين (24/48)',
    titleEn: 'Guard 24h Shift / 48h Rest',
    scopeAr: 'مناوبة 24 ساعة يعقبها يومان استراحة',
    defaultRuleAr: 'دورة مناوبات 24/48 — لا تُحتسب أيام الاستراحة كغياب',
    defaultDurationType: 'permanent',
    defaultEffectMode: 'shift_24_48',
  },
  {
    code: 'EX-21',
    categoryAr: 'احتساب الخصومات',
    categoryEn: 'Deductions Waiver',
    titleAr: 'عدم اعتماد خصومات لهذا الشهر',
    titleEn: 'Monthly Deductions Waiver',
    scopeAr: 'استثناء شهري من الخصومات لبعض الموظفين بموافقة الإدارة',
    defaultRuleAr: 'إيقاف احتساب خصومات الغياب والتأخير للفترة المحددة فقط مع حفظ الموافقة',
    defaultDurationType: 'temporary',
    defaultEffectMode: 'no_deduction_month',
    requiresDateRange: true,
    notesAr: 'ليس إعفاءً دائماً من تسجيل الحضور',
  },
  {
    code: 'EX-22',
    categoryAr: 'ظروف خاصة',
    categoryEn: 'Special Circumstances',
    titleAr: 'مرافقة / متابعة علاج أحد أفراد العائلة',
    titleEn: 'Family Medical Care / Therapy Accompaniment',
    scopeAr: 'الخروج أو التأخر بسبب مرافقة أحد أفراد العائلة للعلاج الطبيعي أو الرعاية الصحية',
    defaultRuleAr: 'يحسب وقت الحضور مع الإجازات ويُعتبر الفرق المعتمد كعمل خارج المكتب / إذن معتمد',
    defaultDurationType: 'temporary',
    defaultEffectMode: 'diff_as_outside_office',
    requiresDateRange: true,
    requiresWeekDays: true,
  },
  {
    code: 'EX-23',
    categoryAr: 'آلية احتساب الوقت',
    categoryEn: 'Time Calculation Rule',
    titleAr: 'احتساب الفرق غير المبرر كعمل خارج المكتب',
    titleEn: 'Unjustified Difference as Outside Office',
    scopeAr: 'تطبيقها فقط على الحالات المعتمدة صراحةً بعد مراجعة الموارد البشرية',
    defaultRuleAr: 'يحسب وقت الحضور مع الإجازات ويعتبر الفرق غير المبرر كله كعمل خارج المكتب',
    defaultDurationType: 'partial',
    defaultEffectMode: 'diff_as_outside_office',
  },
];

export const getExceptionCatalogByCode = (code?: string): ExceptionCatalogItem | undefined => {
  if (!code) return undefined;
  return ATTENDANCE_EXCEPTION_CATALOG.find((c) => c.code.toUpperCase() === code.trim().toUpperCase());
};
