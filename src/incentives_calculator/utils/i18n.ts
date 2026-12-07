export type AppLang = 'ar' | 'en';
export type AppTheme = 'light' | 'dark';

export interface Translations {
  appTitle: string;
  nav: {
    upload: string;
    table: string;
    report: string;
    payments: string;
    settings: string;
  };
  actions: {
    exportExcel: string;
    switchLangLabel: string;
    switchLangTooltip: string;
    switchToDark: string;
    switchToLight: string;
  };
  upload: {
    title: string;
    subtitlePrefix: string;
    subtitleMiddle: string;
    subtitleReportName: string;
    subtitleSuffix: string;
    reviewTable: string;
    viewReport: string;
    dropzoneTag: string;
    dropzoneTitle: string;
    dropzoneDescPrefix: string;
    dropzoneDescMiddle: string;
    dropzoneDescSuffix: string;
    importedCount: (count: number) => string;
    monthlySyncSummary: (matched: number, added: number) => string;
    excludedDriversSlcSummary: (excluded: number) => string;
    detectedRate: (rate: string) => string;
    activeRate: (rate: string) => string;
    roles: {
      lo: string;
      los: string;
      co: string;
      support: string;
    };
    dropPlaceholder: string;
    updateBtn: string;
    uploadBtn: string;
    rulesTitle: string;
    rule1Title: string;
    rule1Desc: string;
    rule2Title: string;
    rule2Desc: string;
    rule3Title: string;
    rule3Desc: string;
  };
  table: {
    emptyTitle: string;
    emptyDesc: string;
    uploadBtn: string;
    addManualBtn: string;
    searchPlaceholder: string;
    allRoles: (n: number) => string;
    allBranches: string;
    deleteSelected: (n: number) => string;
    addRow: string;
    generateReport: string;
    tip: string;
    displayedCount: (shown: number, total: number) => string;
    colCategory: string;
    colActions: string;
    clickToEdit: string;
    editFullRow: string;
    deleteRow: string;
    employeesCount: (n: number) => string;
    modalAddTitle: string;
    modalEditTitle: string;
    employeeNameLabel: string;
    employeeNamePlaceholder: string;
    roleLabel: string;
    segmentLabel: string;
    cancel: string;
    addToTable: string;
    saveChanges: string;
    assignBadgesBtn: string;
    missingBadgesBanner: (count: number) => string;
    addBadgeCell: string;
  };
  report: {
    emptyTitle: string;
    emptyDesc: string;
    backToTable: string;
    title: string;
    subtitle: string;
    editTable: string;
    printPdf: string;
    exportExcelBtn: string;
    kpiIncentives: string;
    kpiTransportation: string;
    kpiBonus: string;
    kpiGrandTotal: string;
    kpiStaffCount: string;
    staffUnit: string;
    sec1Title: string;
    sec1JobCategory: string;
    sec1Count: string;
    sec1Incentives: string;
    sec1Transport: string;
    sec1Bonus: string;
    sec1Total: string;
    sec1Share: string;
    sec1GrandTotal: string;
    sec2Title: string;
    sec2Branch: string;
    sec2Count: string;
    sec2Incentives: string;
    sec2Transport: string;
    sec2Bonus: string;
    sec2Total: string;
    sec2Share: string;
    sec2GrandTotal: string;
    sec3Title: string;
    sec3Rule: string;
    sec3Office: string;
    sec3LoCount: string;
    sec3Threshold: string;
    sec3IncAchievers: string;
    sec3BonusAchievers: string;
    sec3Status: string;
    sec3Pct: string;
    sec3Achieved: string;
    sec3NotAchieved: string;
    sec3GrandTotal: string;
    sec3Summary: (achieved: number, total: number) => string;
    sec4Title: string;
    sec4FilterPlaceholder: string;
    sec4Total: (n: number) => string;
    sec5Title: string;
    sec5Total: string;
    sec5GrandTotalNoSupport: string;
    sec6Title: string;
    sec6Total: string;
    sec6GrandTotalAll: string;
  };
  settings: {
    title: string;
    subtitle: string;
    resetDefault: string;
    reapplyBtn: string;
    rateLabel: string;
    rateHint: string;
    metricLabel: string;
    metricBonusOption: string;
    metricIncentiveOption: string;
    metricHint: string;
  };
  payments: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allModes: (n: number) => string;
    deleteSelected: (n: number) => string;
    addRow: string;
    importBtn: string;
    importingBtn: string;
    resetDefault: string;
    exportFormatted: string;
    importSuccessSummary: (fileName: string, total: number, matched: number, added: number) => string;
    tip: string;
    displayedCount: (shown: number, total: number) => string;
    summaryTotalAllocated: string;
    summaryTotalPrincipal: string;
    summaryTotalInterest: string;
    summaryRecords: string;
    colActions: string;
    clickToEdit: string;
    editFullRow: string;
    deleteRow: string;
    modalAddTitle: string;
    modalEditTitle: string;
    cancel: string;
    addToTable: string;
    saveChanges: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyResetBtn: string;
    emptyAddBtn: string;
    assignBadgesBtn: string;
    missingBadgesBanner: (count: number) => string;
    addBadgeCell: string;
  };
  badgeModal: {
    title: string;
    subtitle: (source: string) => string;
    countFilled: (filled: number, total: number) => string;
    countMissing: (missing: number) => string;
    allCompleted: string;
    duplicateWarning: (count: number) => string;
    searchPlaceholder: string;
    filterMissing: (count: number) => string;
    filterAll: (count: number) => string;
    pasteTip: string;
    noRowsMatch: string;
    colName: string;
    colDetails: string;
    colStatus: string;
    badgePlaceholder: string;
    statusMissing: string;
    statusDuplicate: string;
    statusMatched: string;
    statusNew: string;
    footerNote: string;
    closeLater: string;
    saveBtn: string;
  };
}

export const TRANSLATIONS: Record<AppLang, Translations> = {
  ar: {
    appTitle: 'Incentive&Loan Payments',
    nav: {
      upload: 'رفع الملفات',
      table: 'جدول الحوافز',
      report: 'تقرير Incentive',
      payments: 'دفعات السلف',
      settings: 'الإعدادات',
    },
    actions: {
      exportExcel: 'تصدير Excel',
      switchLangLabel: 'EN',
      switchLangTooltip: 'التحويل إلى اللغة الإنكليزية (LTR)',
      switchToDark: 'تفعيل الوضع الليلي',
      switchToLight: 'تفعيل الوضع النهاري',
    },
    upload: {
      title: 'استيراد شيت الحوافز النهائي (Final Incentive)',
      subtitlePrefix: 'يعتمد التطبيق على ورقة العمل المسماة',
      subtitleMiddle:
        'داخل ملف الإكسل فقط لاستخراج بيانات الموظفين، الفروع، الحوافز، بدل النقل، والعلاوات، وتوليد جداول صفحة',
      subtitleReportName: 'تقرير Incentive',
      subtitleSuffix: 'تلقائياً.',
      reviewTable: 'مراجعة وتعديل الجدول',
      viewReport: 'عرض تقرير Incentive',
      dropzoneTag: 'مصدر البيانات المعتمد · Final Incentive Sheet Only',
      dropzoneTitle: 'رفع ملف الإكسل المحتوي على شيت "Final Incentive"',
      dropzoneDescPrefix: 'يقرأ النظام أعمدة',
      dropzoneDescMiddle: 'من ورقة',
      dropzoneDescSuffix:
        'فقط ويتم التطابق والمقارنة على أساس رقم البادج (Badge No) وليس بالاسم مع استثناء صفوف Drivers و SLC تلقائياً.',
      importedCount: (count) => `تم استيراد ${count} موظف بنجاح`,
      monthlySyncSummary: (matched, added) =>
        `تمت مطابقة ${matched} موظف حالي برقم البادج (بدون تغيير الأسماء) · أضيف ${added} موظف جديد`,
      excludedDriversSlcSummary: (excluded) =>
        `تم استثناء ${excluded} قيد من فئة (Drivers / SLC) ورفع الموظفين فقط`,
      detectedRate: (rate) => `سعر الصرف المكتشف: ${rate} IQD`,
      activeRate: (rate) => `سعر الصرف المعتمد: ${rate} IQD`,
      roles: {
        lo: 'مسؤولو القروض (LO)',
        los: 'المشرفون (LOS)',
        co: 'منسقو الائتمان (CO)',
        support: 'التحصيل والمساندة',
      },
      dropPlaceholder:
        'اسحب ملف الإكسل (.xlsx / .xls / .xlsm) المحتوي على ورقة Final Incentive وأفلته هنا، أو اختره من جهازك',
      updateBtn: 'تحديث ملف Final Incentive',
      uploadBtn: 'رفع ملف Final Incentive',
      rulesTitle: 'آلية إنشاء الجداول وتقييم تحقيق التاركت من شيت Final Incentive',
      rule1Title: '1. القراءة المباشرة والتطابق برقم البادج من Final Incentive',
      rule1Desc:
        'تُقرأ القيم النهائية بالدولار وبالدينار العراقي مباشرة من ورقة Final Incentive، وتتم المقارنة والتطابق على أساس رقم البادج (Badge No) وليس بالاسم مع رفع الموظفين فقط واستثناء Drivers و SLC.',
      rule2Title: '2. شرط تحقيق المكاتب للتاركت (Branch Target)',
      rule2Desc:
        'يُحسب الحد المطلوب لكل مكتب من مسؤولي القروض (LO) فقط: نصف العدد للزوجي، أو (العدد - 1) / 2 للفردي، مع دمج المواقع الفرعية (مثل Hilla-Musayab) ضمن المكتب الرئيسي.',
      rule3Title: '3. التعديل اليدوي والتحديث الفوري',
      rule3Desc:
        'يمكن إضافة أو تعديل أو حذف أي صف في جدول الحوافز يدوياً، وتنعكس التعديلات فوراً في كافة جداول صفحة تقرير Incentive وفي ملف التصدير.',
    },
    table: {
      emptyTitle: 'جدول الحوافز فارغ حالياً',
      emptyDesc:
        'قم برفع ملف الإكسل المحتوي على شيت "Final Incentive" لملء الجدول تلقائياً، أو ابدأ بإضافة موظف يدوياً.',
      uploadBtn: 'رفع شيت Final Incentive',
      addManualBtn: 'إضافة موظف يدوياً',
      searchPlaceholder: 'بحث بالاسم، البادج، الفرع...',
      allRoles: (n) => `الكل (${n})`,
      allBranches: 'كافة الفروع',
      deleteSelected: (n) => `حذف المحدد (${n})`,
      addRow: 'إضافة صف',
      generateReport: 'إنشاء صفحة Incentive',
      tip: 'انقر على أي خلية في الجدول للتعديل الفوري، أو استخدم زر التعديل لتغيير الفئة الوظيفية. تعديل القيم بالدولار يحدث القيم بالدينار تلقائياً.',
      displayedCount: (shown, total) => `المعروض: ${shown} من ${total}`,
      colCategory: 'الفئة',
      colActions: 'إجراءات',
      clickToEdit: 'انقر للتعديل',
      editFullRow: 'تعديل الصف بالكامل',
      deleteRow: 'حذف الصف',
      employeesCount: (n) => `${n} موظف`,
      modalAddTitle: 'إضافة موظف جديد للجدول',
      modalEditTitle: 'تعديل بيانات الموظف',
      employeeNameLabel: 'LO-Remove Space (اسم الموظف)',
      employeeNamePlaceholder: 'مثال: Ahmad Hatrosh Muhammad',
      roleLabel: 'الفئة الوظيفية (Role)',
      segmentLabel: 'القطاع (Segment)',
      cancel: 'إلغاء',
      addToTable: 'إضافة للجدول',
      saveChanges: 'حفظ التعديلات',
      assignBadgesBtn: 'إضافة / حفظ البادج',
      missingBadgesBanner: (count) =>
        `توجد ${count} صفوف مستوردة بدون رقم بادج — يرجى إضافة أرقام البادج وحفظها لتفعيل المقارنة بالبادج.`,
      addBadgeCell: 'أضف البادج',
    },
    report: {
      emptyTitle: 'لا توجد بيانات لإنشاء تقرير Incentive',
      emptyDesc:
        'أكمل البيانات عبر رفع ملف الإكسل المحتوي على شيت "Final Incentive" أو الإدخال اليدوي في الجدول.',
      backToTable: 'العودة إلى جدول الحوافز',
      title: 'خلاصة الحوافز وبدل النقل والمكافآت وتتبع التاركت (LO - LOS - CO)',
      subtitle:
        'تحديث ديناميكي وتلقائي مرتبط بكافة بيانات الجدول · Dynamic HRIS Incentives & Target Tracking Dashboard',
      editTable: 'تعديل الجدول',
      printPdf: 'طباعة / PDF',
      exportExcelBtn: 'تصدير Excel (Incentive)',
      kpiIncentives: 'إجمالي الحوافز (Incentives)',
      kpiTransportation: 'إجمالي بدل النقل (Transportation)',
      kpiBonus: 'إجمالي العلاوات (Bonus)',
      kpiGrandTotal: 'المجموع الكلي للمستحقات (Grand Total)',
      kpiStaffCount: 'إجمالي المستفيدين (Staff Count)',
      staffUnit: 'موظف',
      sec1Title: 'أولاً: ملخص المستحقات حسب الفئة الوظيفية (Role Breakdown)',
      sec1JobCategory: 'الفئة الوظيفية (Job Category)',
      sec1Count: 'عدد الكادر',
      sec1Incentives: 'إجمالي الحوافز (IQD)',
      sec1Transport: 'إجمالي بدل النقل (IQD)',
      sec1Bonus: 'إجمالي العلاوات (IQD)',
      sec1Total: 'المجموع الكلي (IQD)',
      sec1Share: 'النسبة من الإجمالي',
      sec1GrandTotal: 'الإجمالي الكلي العام (Grand Total)',
      sec2Title: 'ثانياً: تفصيل المستحقات حسب الفروع الجغرافية (Branch Distribution)',
      sec2Branch: 'الفرع (Branch)',
      sec2Count: 'عدد المستفيدين',
      sec2Incentives: 'حوافز الفرع (IQD)',
      sec2Transport: 'بدل نقل الفرع (IQD)',
      sec2Bonus: 'علاوات الفرع (IQD)',
      sec2Total: 'إجمالي مستحقات الفرع',
      sec2Share: 'النسبة من الإجمالي',
      sec2GrandTotal: 'إجمالي كافة الفروع (Total All Branches)',
      sec3Title:
        'ثالثاً: تقييم تحقيق مكاتب الفروع للتاركت (Branch Target Achievement Status)',
      sec3Rule:
        'معيار التحقيق: نصف عدد مسؤولي القروض فأكثر للزوجي، و (العدد - 1) / 2 فأكثر للفردي · تُدمج مواقع العمل الفرعية (مثل Hilla-Musayab) مع المكتب الرئيسي',
      sec3Office: 'المكتب / الفرع (Office / Branch)',
      sec3LoCount: 'عدد مسؤولي القروض الفعلي (N)',
      sec3Threshold: 'الحد المطلوب للتاركت (Threshold)',
      sec3IncAchievers: 'المحققين للحوافز (Incentive>0)',
      sec3BonusAchievers: 'المحققين للبونص (Bonus>0)',
      sec3Status: 'حالة تحقيق التاركت (Target Status)',
      sec3Pct: 'نسبة الإنجاز (Achievement %)',
      sec3Achieved: 'حققت التاركت',
      sec3NotAchieved: 'لم تحقق',
      sec3GrandTotal: 'الإجمالي العام للمكاتب',
      sec3Summary: (achieved, total) => `${achieved} من ${total} مكاتب حققت التاركت`,
      sec4Title:
        'رابعاً: كشف تفصيلي بمسؤولي القروض الفعالين (Detailed Active Loan Officers: LO)',
      sec4FilterPlaceholder: 'تصفية مسؤولي القروض...',
      sec4Total: (n) => `إجمالي مسؤولي القروض (Total Active LOs: ${n})`,
      sec5Title:
        'خامساً: كشف تفصيلي بمشرفي مسؤولي القروض (Detailed Senior / Loan Officer Supervisors: LOS)',
      sec5Total: 'إجمالي كادر مشرفي مسؤولي القروض (Total Senior / LOS)',
      sec5GrandTotalNoSupport:
        'الإجمالي العام لمسؤولي ومشرفي القروض (Grand Total LOs & Supervisors)',
      sec6Title:
        'سادساً: كشف منسقي الائتمان وكادر التحصيل والمساندة (CO & Collection / Support Staff)',
      sec6Total: 'إجمالي منسقي الائتمان والكادر المساند (Total CO & Support)',
      sec6GrandTotalAll: 'الإجمالي العام لكافة الكوادر (Grand Total All Staff)',
    },
    settings: {
      title: 'إعدادات التحويل ومعيار تحقيق التاركت',
      subtitle:
        'ضبط سعر الصرف المستخدم عند التعديل اليدوي، وتحديد معيار تقييم جدول Branch Target Achievement Status.',
      resetDefault: 'استعادة الافتراضي',
      reapplyBtn: 'إعادة احتساب الدينار على الجدول',
      rateLabel: 'سعر صرف الحوافز والنقل عند التعديل اليدوي (IQD / $)',
      rateHint:
        'يُقرأ تلقائياً من ورقة Final Incentive (افتراضياً 1520)، ويُستخدم عند تعديل القيم بالدولار في الجدول.',
      metricLabel:
        'معيار احتساب المحققين للتاركت في جدول Branch Target Achievement Status',
      metricBonusOption: 'المحققون للبونص (Bonus > 0) — مطابق لشيت Incentive',
      metricIncentiveOption: 'المحققون للحافز المقترح (Proposal Incentive > 0)',
      metricHint:
        'الشرط المعتمد لتحقيق المكتب: نصف عدد مسؤولي القروض فأكثر للزوجي، أو (العدد - 1) / 2 فأكثر للفردي.',
    },
    payments: {
      title: 'كشف دفعات الموظفين من السلف (List Of Payments)',
      subtitle:
        'استقطاع السلف الشهرية للموظفين · متطابق مع أعمدة الكشف المرفق ومربوط بأرقام البادج (Badge No) مع دعم CRUD الكامل',
      searchPlaceholder: 'بحث بالاسم، البادج، رقم القرض، الإيصال...',
      allModes: (n) => `الكل (${n})`,
      deleteSelected: (n) => `حذف المحدد (${n})`,
      addRow: 'إضافة دفعة',
      importBtn: 'Import · استيراد Excel / PDF',
      importingBtn: 'جاري الاستيراد...',
      resetDefault: 'استعادة بيانات PDF',
      exportFormatted: 'تصدير Excel (Formated Table)',
      importSuccessSummary: (fileName, total, matched, added) =>
        `تم استيراد ${total} قيد من "${fileName}" (تمت مطابقة ${matched} قيد برقم البادج · أضيف ${added} قيد جديد)`,
      tip: 'انقر على أي خلية للتعديل الفوري، أو استخدم زر التعديل لفتح كامل الحقول. تتم المقارنة عند الاستيراد والربط برقم البادج (Badge No).',
      displayedCount: (shown, total) => `المعروض: ${shown} من ${total}`,
      summaryTotalAllocated: 'إجمالي المستقطع (Allocated Payment)',
      summaryTotalPrincipal: 'إجمالي أصل السلفة (Principal)',
      summaryTotalInterest: 'إجمالي الفوائد (Interest)',
      summaryRecords: 'عدد القيود',
      colActions: 'إجراءات',
      clickToEdit: 'انقر للتعديل',
      editFullRow: 'تعديل الصف بالكامل',
      deleteRow: 'حذف الصف',
      modalAddTitle: 'إضافة دفعة سلفة جديدة',
      modalEditTitle: 'تعديل بيانات دفعة السلفة',
      cancel: 'إلغاء',
      addToTable: 'إضافة للجدول',
      saveChanges: 'حفظ التعديلات',
      emptyTitle: 'جدول دفعات السلف فارغ حالياً',
      emptyDesc: 'يمكنك استيراد ملف Excel أو PDF لجدول الدفعات، أو استعادة جميع قيود الملف المرفق، أو إضافة قيد دفعة جديد يدوياً.',
      emptyResetBtn: 'استعادة قيود الملف (142)',
      emptyAddBtn: 'إضافة دفعة يدوياً',
      assignBadgesBtn: 'إضافة / حفظ البادج',
      missingBadgesBanner: (count) =>
        `توجد ${count} قيود دفعات بدون رقم بادج — يرجى إضافة أرقام البادج وحفظها لتفعيل المقارنة بالبادج.`,
      addBadgeCell: 'أضف البادج',
    },
    badgeModal: {
      title: 'إضافة وحفظ أرقام البادج (Badge No)',
      subtitle: (source) =>
        `المصدر: ${source} — أدخل أرقام البادج للصفوف المستوردة ثم اضغط حفظ لتثبيت البيانات والمقارنة برقم البادج.`,
      countFilled: (filled, total) => `مكتمل: ${filled} / ${total}`,
      countMissing: (missing) => `بدون بادج: ${missing}`,
      allCompleted: 'جميع الصفوف تحتوي على بادج',
      duplicateWarning: (count) => `تكرار في ${count} رقم بادج`,
      searchPlaceholder: 'بحث بالاسم أو التفاصيل...',
      filterMissing: (count) => `بدون بادج (${count})`,
      filterAll: (count) => `الكل (${count})`,
      pasteTip:
        'تلميح: يمكنك الضغط على Enter للانتقال السريع للصف التالي، أو نسخ عمود أرقام البادج من Excel ولصقه مباشرة داخل أول حقل.',
      noRowsMatch: 'لا توجد صفوف مطابقة للتصفية الحالية.',
      colName: 'اسم الموظف',
      colDetails: 'التفاصيل',
      colStatus: 'حالة المطابقة',
      badgePlaceholder: 'مثال: v101',
      statusMissing: 'بانتظار الإدخال',
      statusDuplicate: 'مكرر',
      statusMatched: 'مطابق بالبادج',
      statusNew: 'بادج جديد',
      footerNote: 'تُحفظ أرقام البادج فوراً وتُستخدم مستقبلاً في المطابقة والمقارنة.',
      closeLater: 'إغلاق / لاحقاً',
      saveBtn: 'حفظ أرقام البادج',
    },
  },
  en: {
    appTitle: 'Incentive&Loan Payments',
    nav: {
      upload: 'Upload File',
      table: 'Master Table',
      report: 'Incentive Report',
      payments: 'Loan Payments',
      settings: 'Settings',
    },
    actions: {
      exportExcel: 'Export Excel',
      switchLangLabel: 'عربي',
      switchLangTooltip: 'Switch to Arabic (RTL)',
      switchToDark: 'Switch to Dark Theme',
      switchToLight: 'Switch to Light Theme',
    },
    upload: {
      title: 'Import Final Incentive Sheet',
      subtitlePrefix: 'The app reads exclusively from the worksheet named',
      subtitleMiddle:
        'inside the Excel workbook to extract employees, branches, incentives, transportation, bonuses, and generate the',
      subtitleReportName: 'Incentive Report',
      subtitleSuffix: 'automatically.',
      reviewTable: 'Review & Edit Table',
      viewReport: 'View Incentive Report',
      dropzoneTag: 'Authorized Source · Final Incentive Sheet Only',
      dropzoneTitle: 'Upload Excel Workbook with "Final Incentive" Sheet',
      dropzoneDescPrefix: 'The parser reads columns',
      dropzoneDescMiddle: 'from the',
      dropzoneDescSuffix:
        'sheet only, matching employees strictly by Badge No (not by name) while automatically excluding Drivers and SLC.',
      importedCount: (count) => `Successfully imported ${count} employees`,
      monthlySyncSummary: (matched, added) =>
        `Matched ${matched} existing employees by Badge No (names preserved) · Added ${added} new employees`,
      excludedDriversSlcSummary: (excluded) =>
        `Excluded ${excluded} Drivers / SLC entries (employees only imported)`,
      detectedRate: (rate) => `Detected Exchange Rate: ${rate} IQD`,
      activeRate: (rate) => `Active Exchange Rate: ${rate} IQD`,
      roles: {
        lo: 'Loan Officers (LO)',
        los: 'Supervisors (LOS)',
        co: 'Credit Coordinators (CO)',
        support: 'Collection & Support',
      },
      dropPlaceholder:
        'Drag & drop an Excel file (.xlsx / .xls / .xlsm) containing the Final Incentive sheet here, or browse from your device',
      updateBtn: 'Replace Final Incentive File',
      uploadBtn: 'Upload Final Incentive File',
      rulesTitle: 'Report Aggregation & Branch Target Rules',
      rule1Title: '1. Direct Read & Badge-No Matching',
      rule1Desc:
        'Exact USD and IQD figures are read directly from Final Incentive, matching staff strictly by Badge No (not by name) and importing employees only while excluding Drivers and SLC.',
      rule2Title: '2. Branch Target Achievement Rule',
      rule2Desc:
        'Threshold uses Loan Officers (LO) only: N / 2 for even counts, or (N - 1) / 2 for odd counts. Work sub-locations (e.g. Hilla-Musayab) are merged into the parent office.',
      rule3Title: '3. Manual Edits & Live Sync',
      rule3Desc:
        'Add, edit, or delete any row manually in the Master Table; all changes immediately update the Incentive Report and Excel export.',
    },
    table: {
      emptyTitle: 'Master Incentive Table is Empty',
      emptyDesc:
        'Upload an Excel file containing the "Final Incentive" sheet to populate the table automatically, or add an employee manually.',
      uploadBtn: 'Upload Final Incentive Sheet',
      addManualBtn: 'Add Employee Manually',
      searchPlaceholder: 'Search by name, badge, branch...',
      allRoles: (n) => `All (${n})`,
      allBranches: 'All Branches',
      deleteSelected: (n) => `Delete Selected (${n})`,
      addRow: 'Add Row',
      generateReport: 'Open Incentive Report',
      tip: 'Click any cell to edit inline, or click Edit to change role/segment. Editing USD values automatically updates IQD values.',
      displayedCount: (shown, total) => `Showing ${shown} of ${total}`,
      colCategory: 'Role',
      colActions: 'Actions',
      clickToEdit: 'Click to edit',
      editFullRow: 'Edit full row',
      deleteRow: 'Delete row',
      employeesCount: (n) => `${n} Employees`,
      modalAddTitle: 'Add New Employee Row',
      modalEditTitle: 'Edit Employee Details',
      employeeNameLabel: 'LO-Remove Space (Employee Name)',
      employeeNamePlaceholder: 'e.g. Ahmad Hatrosh Muhammad',
      roleLabel: 'Job Role',
      segmentLabel: 'Segment',
      cancel: 'Cancel',
      addToTable: 'Add Row',
      saveChanges: 'Save Changes',
      assignBadgesBtn: 'Add / Save Badges',
      missingBadgesBanner: (count) =>
        `${count} imported rows are missing a Badge No — please enter and save Badge Numbers for badge-based matching.`,
      addBadgeCell: 'Add Badge',
    },
    report: {
      emptyTitle: 'No Data for Incentive Report',
      emptyDesc:
        'Upload an Excel workbook with the "Final Incentive" sheet or add rows manually in the Master Table.',
      backToTable: 'Back to Master Table',
      title: 'Incentives, Transportation, Bonus & Target Tracking Summary (LO - LOS - CO)',
      subtitle: 'Dynamic HRIS Incentives & Target Tracking Dashboard · Live Table Sync',
      editTable: 'Edit Table',
      printPdf: 'Print / PDF',
      exportExcelBtn: 'Export Excel (Incentive)',
      kpiIncentives: 'Total Incentives',
      kpiTransportation: 'Total Transportation',
      kpiBonus: 'Total Bonus',
      kpiGrandTotal: 'Grand Total Payout',
      kpiStaffCount: 'Staff Count',
      staffUnit: 'Staff',
      sec1Title: '1. Payout Summary by Job Category (Role Breakdown)',
      sec1JobCategory: 'Job Category',
      sec1Count: 'Staff Count',
      sec1Incentives: 'Total Incentives (IQD)',
      sec1Transport: 'Total Transportation (IQD)',
      sec1Bonus: 'Total Bonus (IQD)',
      sec1Total: 'Total Amount (IQD)',
      sec1Share: 'Share %',
      sec1GrandTotal: 'Grand Total',
      sec2Title: '2. Geographic Branch Distribution',
      sec2Branch: 'Branch',
      sec2Count: 'Staff Count',
      sec2Incentives: 'Branch Incentives (IQD)',
      sec2Transport: 'Branch Transportation (IQD)',
      sec2Bonus: 'Branch Bonus (IQD)',
      sec2Total: 'Branch Total (IQD)',
      sec2Share: 'Share %',
      sec2GrandTotal: 'Total All Branches',
      sec3Title: '3. Branch Target Achievement Status',
      sec3Rule:
        'Rule: >= N / 2 for even LO count, >= (N - 1) / 2 for odd LO count · Sub-locations (e.g. Hilla-Musayab) merge into the parent office',
      sec3Office: 'Office / Branch',
      sec3LoCount: 'Active LOs (N)',
      sec3Threshold: 'Target Threshold',
      sec3IncAchievers: 'Incentive > 0',
      sec3BonusAchievers: 'Bonus > 0',
      sec3Status: 'Target Status',
      sec3Pct: 'Achievement %',
      sec3Achieved: 'Achieved',
      sec3NotAchieved: 'Not Achieved',
      sec3GrandTotal: 'Total Offices',
      sec3Summary: (achieved, total) => `${achieved} of ${total} Offices Achieved Target`,
      sec4Title: '4. Detailed Active Loan Officers (LO)',
      sec4FilterPlaceholder: 'Filter loan officers...',
      sec4Total: (n) => `Total Active LOs: ${n}`,
      sec5Title: '5. Detailed Senior / Loan Officer Supervisors (LOS)',
      sec5Total: 'Total Senior / LOS Supervisors',
      sec5GrandTotalNoSupport: 'Grand Total (LOs & Supervisors)',
      sec6Title: '6. Credit Coordinators (CO) & Collection / Support Staff',
      sec6Total: 'Total CO & Collection / Support',
      sec6GrandTotalAll: 'Grand Total (All Staff)',
    },
    settings: {
      title: 'Conversion & Target Achievement Settings',
      subtitle:
        'Configure the IQD exchange rate for manual edits and select the Branch Target Achievement Status metric.',
      resetDefault: 'Reset Defaults',
      reapplyBtn: 'Recalculate IQD Across Table',
      rateLabel: 'Manual Edit Exchange Rate (IQD / $)',
      rateHint:
        'Automatically detected from Final Incentive (default 1520), applied when editing USD values manually.',
      metricLabel: 'Target Achiever Metric for Branch Target Achievement Status',
      metricBonusOption: 'Bonus Achievers (Bonus > 0) — Matches Incentive Sheet',
      metricIncentiveOption: 'Proposal Incentive Achievers (Proposal Incentive > 0)',
      metricHint:
        'Target rule: >= N / 2 for even LO count, or >= (N - 1) / 2 for odd LO count.',
    },
    payments: {
      title: 'Employee Loan Repayments (List Of Payments)',
      subtitle:
        'Monthly staff advance deductions matching all PDF columns with Badge No registry & full CRUD',
      searchPlaceholder: 'Search by name, badge, loan #, receipt...',
      allModes: (n) => `All (${n})`,
      deleteSelected: (n) => `Delete Selected (${n})`,
      addRow: 'Add Payment',
      importBtn: 'Import Excel / PDF',
      importingBtn: 'Importing...',
      resetDefault: 'Restore PDF Data',
      exportFormatted: 'Export Excel (Formated Table)',
      importSuccessSummary: (fileName, total, matched, added) =>
        `Imported ${total} payment rows from "${fileName}" (${matched} matched by Badge No · ${added} new)`,
      tip: 'Click any cell for inline editing, or click Edit for all fields. Matching compares strictly by Badge No rather than name.',
      displayedCount: (shown, total) => `Showing ${shown} of ${total}`,
      summaryTotalAllocated: 'Total Allocated Payment',
      summaryTotalPrincipal: 'Total Principal',
      summaryTotalInterest: 'Total Interest',
      summaryRecords: 'Records Count',
      colActions: 'Actions',
      clickToEdit: 'Click to edit',
      editFullRow: 'Edit full row',
      deleteRow: 'Delete row',
      modalAddTitle: 'Add New Loan Payment',
      modalEditTitle: 'Edit Loan Payment Row',
      cancel: 'Cancel',
      addToTable: 'Add Row',
      saveChanges: 'Save Changes',
      emptyTitle: 'Loan Payments Table is Empty',
      emptyDesc: 'Import a Loan Payments Excel, CSV, or PDF file, restore all 142 rows, or add a payment manually.',
      emptyResetBtn: 'Restore PDF Rows (142)',
      emptyAddBtn: 'Add Payment Manually',
      assignBadgesBtn: 'Add / Save Badges',
      missingBadgesBanner: (count) =>
        `${count} imported payment rows are missing a Badge No — please enter and save Badge Numbers for badge-based matching.`,
      addBadgeCell: 'Add Badge',
    },
    badgeModal: {
      title: 'Add & Save Badge Numbers (Badge No)',
      subtitle: (source) =>
        `Source: ${source} — enter Badge Numbers for the imported rows and click Save to persist and match by Badge No.`,
      countFilled: (filled, total) => `Assigned: ${filled} / ${total}`,
      countMissing: (missing) => `Missing: ${missing}`,
      allCompleted: 'All rows have a Badge No',
      duplicateWarning: (count) => `${count} duplicate Badge No(s)`,
      searchPlaceholder: 'Search by name or details...',
      filterMissing: (count) => `Missing (${count})`,
      filterAll: (count) => `All (${count})`,
      pasteTip:
        'Tip: Press Enter to jump to the next row, or copy a column of Badge Numbers from Excel and paste it into any input.',
      noRowsMatch: 'No rows match the current filter.',
      colName: 'Employee Name',
      colDetails: 'Details',
      colStatus: 'Match Status',
      badgePlaceholder: 'e.g. v101',
      statusMissing: 'Missing',
      statusDuplicate: 'Duplicate',
      statusMatched: 'Matched Badge',
      statusNew: 'New Badge',
      footerNote: 'Saved Badge Numbers persist immediately and drive all future badge matching.',
      closeLater: 'Close / Later',
      saveBtn: 'Save Badge Numbers',
    },
  },
};
