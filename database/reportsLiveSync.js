/**
 * database/reportsLiveSync.js
 * Builds a 100% compliant HrMasterDataset dynamically from live MySQL tables
 * for consumption by the Monthly Reports & Analytics Module.
 */

export async function buildLiveReportsDataset(queryFn) {
  // 1. Fetch all employees
  const rawEmployees = await queryFn(`
    SELECT * FROM employees 
    ORDER BY COALESCE(badge_no, employee_id, id) ASC
  `).catch(err => {
    console.error('Error fetching employees for reports:', err.message);
    return [];
  });

  // 2. Fetch status changes
  const rawStatusChanges = await queryFn(`
    SELECT * FROM employee_status_changes 
    ORDER BY created_at DESC 
    LIMIT 200
  `).catch(() => []);

  // 3. Fetch finalized payroll rows (if available)
  const rawPayrollRows = await queryFn(`
    SELECT * FROM payroll_finalized_rows 
    ORDER BY id DESC 
    LIMIT 1000
  `).catch(() => []);

  // 4. Fetch branches
  const rawBranches = await queryFn(`
    SELECT * FROM branches 
    WHERE status = 'Active' OR status IS NULL
  `).catch(() => []);

  // 4b. Fetch employee children for Marital Status & Children report
  const rawChildren = await queryFn(`
    SELECT * FROM employee_children
    ORDER BY employee_id ASC, dob ASC
  `).catch(() => []);

  const formatChildDob = (val) => {
    if (!val) return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toISOString().slice(0, 10);
    }
    const s = String(val).trim();
    const iso = s.match(/^(\d{4}-\d{2}-\d{2})/);
    return iso ? iso[1] : s;
  };

  const childrenByEmpKey = new Map();
  for (const ch of rawChildren) {
    const key = String(ch.employee_id || '').trim();
    if (!key) continue;
    if (!childrenByEmpKey.has(key)) childrenByEmpKey.set(key, []);
    childrenByEmpKey.get(key).push(ch);
  }

  // Canonicalize branch names so Reports match Payroll branch names (e.g. no "Babylon-Hashmiya" mismatch)
  const CANONICAL_BRANCH_MAP = {
    'babylon-hashmiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'babylon - hashmiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'babylon-hashimiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'babylon - hashimiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'hashmiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'hashimiya': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'hashimiyah': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'الهاشمية': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'بابل - الهاشمية': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'بابل_الهاشمية': { ar: 'الهاشمية', en: 'Hashimiyah' },
    'babylon-hilla': { ar: 'الحلة', en: 'Hilla' },
    'babylon - hilla': { ar: 'الحلة', en: 'Hilla' },
    'hilla': { ar: 'الحلة', en: 'Hilla' },
    'الحلة': { ar: 'الحلة', en: 'Hilla' },
    'بابل - الحلة': { ar: 'الحلة', en: 'Hilla' },
    'بابل_الحلة': { ar: 'الحلة', en: 'Hilla' },
    'basrah-mudayna': { ar: 'المدينة', en: 'Mudayna' },
    'basrah - mudayna': { ar: 'المدينة', en: 'Mudayna' },
    'basra-mudayna': { ar: 'المدينة', en: 'Mudayna' },
    'basra - mudayna': { ar: 'المدينة', en: 'Mudayna' },
    'mudayna': { ar: 'المدينة', en: 'Mudayna' },
    'mudaina': { ar: 'المدينة', en: 'Mudayna' },
    'المدينة': { ar: 'المدينة', en: 'Mudayna' },
    'البصرة - المدينة': { ar: 'المدينة', en: 'Mudayna' },
    'البصرة_المدينة': { ar: 'المدينة', en: 'Mudayna' }
  };

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const previousMonth = `${now.getFullYear()}-${String(now.getMonth()).padStart(2, '0')}`;

  // Helper: detect if branch is Head Office / Main Office
  const isHeadOffice = (branchName) => {
    if (!branchName) return false;
    const str = String(branchName).toLowerCase();
    return (
      str.includes('main') || 
      str.includes('hq') || 
      str.includes('head') || 
      str.includes('العامة') || 
      str.includes('الرئيسي') || 
      str.includes('بغداد - الإدارة')
    );
  };

  // Build branch & employee lookup maps for bilingual AR/EN resolution
  const branchLookup = new Map();
  for (const br of rawBranches) {
    const ar = String(br.name_ar || br.name || br.governorate_ar || '').trim();
    const en = String(br.name_en || br.name || br.governorate_en || '').trim();
    if (ar) branchLookup.set(ar.toLowerCase(), { ar, en: en || ar });
    if (en) branchLookup.set(en.toLowerCase(), { ar: ar || en, en });
    if (br.id) branchLookup.set(String(br.id), { ar: ar || en, en: en || ar });
  }

  const normName = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const supervisorNameSet = new Set();
  for (const e of rawEmployees) {
    const s1 = normName(e.supervisor_name || e.direct_supervisor_name);
    const s2 = normName(e.admin_supervisor_name);
    if (s1 && s1 !== '0' && s1 !== 'n/a' && s1 !== '-') supervisorNameSet.add(s1);
    if (s2 && s2 !== '0' && s2 !== 'n/a' && s2 !== '-') supervisorNameSet.add(s2);
  }

  const empNameLookup = new Map();
  for (const e of rawEmployees) {
    const ar = String(e.full_name_ar || e.full_name_en || '').trim();
    const en = String(e.full_name_en || e.full_name_ar || '').trim();
    if (e.id != null) empNameLookup.set(String(e.id), { ar, en });
    if (e.badge_no) empNameLookup.set(String(e.badge_no).trim(), { ar, en });
    if (e.employee_id) empNameLookup.set(String(e.employee_id).trim(), { ar, en });
    if (ar) empNameLookup.set(ar.toLowerCase(), { ar, en });
    if (en) empNameLookup.set(en.toLowerCase(), { ar, en });
  }

  // 5. Map Employees
  const employees = [];
  const hqReport = [];
  const rosterReport = [];
  const turnoverEvents = [];
  const validationIssues = [];
  const branchMap = new Map();

  let idx = 1;
  for (const emp of rawEmployees) {
    const empId = String(emp.id);
    const badge = emp.badge_no || emp.employee_id || `EMP-${emp.id}`;
    const nameAr = String(emp.full_name_ar || emp.full_name_en || `موظف ${emp.id}`).trim();
    const nameEn = String(emp.full_name_en || emp.full_name_ar || `Employee ${emp.id}`).trim();
    const name = nameEn;

    const rawOffice = String(emp.branch || emp.location_en || emp.location_ar || '').trim();
    const matchedBranch = branchLookup.get(rawOffice.toLowerCase()) ||
      branchLookup.get(String(emp.location_ar || '').trim().toLowerCase()) ||
      branchLookup.get(String(emp.location_en || '').trim().toLowerCase());
    const canonicalBranch =
      CANONICAL_BRANCH_MAP[String(emp.location_en || '').trim().toLowerCase()] ||
      CANONICAL_BRANCH_MAP[rawOffice.toLowerCase()] ||
      CANONICAL_BRANCH_MAP[String(emp.location_ar || '').trim().toLowerCase()];
    const officeAr = String(canonicalBranch?.ar || emp.branch || matchedBranch?.ar || emp.location_ar || 'الإدارة العامة').trim();
    const officeEn = String(canonicalBranch?.en || matchedBranch?.en || emp.branch_en || emp.location_en || emp.branch || 'Head Office').trim();
    const office = officeEn;

    const departmentAr = String(emp.department_ar || emp.department || 'العمليات وإدارة الفروع').trim();
    const departmentEn = String(emp.department_en || emp.department || 'Operations & Branch Management').trim();
    const department = departmentEn;

    const positionAr = String(emp.position_ar || emp.position || emp.position_en || 'موظف').trim();
    const positionEn = String(emp.position_en || emp.position || emp.position_ar || 'Employee').trim();
    const position = positionEn;

    // Resolve supervisor bilingual name
    const rawSup = String(emp.supervisor_name || emp.direct_supervisor_name || '').trim();
    const matchedSup = (emp.direct_supervisor_id ? empNameLookup.get(String(emp.direct_supervisor_id)) : null) ||
      (rawSup ? empNameLookup.get(rawSup.toLowerCase()) : null);
    const supervisorAr = matchedSup?.ar || rawSup || 'غير محدد';
    const supervisorEn = matchedSup?.en || rawSup || 'N/A';

    // Citizenship bilingual
    const rawNat = String(emp.nationality || '').trim();
    const isIraqi = !rawNat || rawNat.toLowerCase().includes('iraq') || rawNat.includes('عراق');
    const citizenshipAr = isIraqi ? 'عراقي' : rawNat;
    const citizenshipEn = isIraqi ? 'Iraqi' : rawNat;
    
    // Work Scope / Category: Office Job vs Field Job
    const scope = String(emp.work_scope || '').toLowerCase();
    const isField = scope.includes('field') || scope.includes('ميداني');
    const category = isField ? 'Field Job' : 'Office Job';
    const categoryAr = isField ? 'عمل ميداني' : 'عمل مكتبي';

    // Tier: General Managers -> Senior Management, Supervisors (have subordinates) -> Middle Management, else Non Management
    const posCombined = normName(`${emp.position || ''} ${emp.position_en || ''} ${emp.position_ar || ''}`);
    const isGM =
      posCombined.includes('مدير عام') ||
      posCombined.includes('المدير العام') ||
      posCombined.includes('general manager') ||
      posCombined.includes('general mangar') ||
      posCombined.includes('co-general') ||
      posCombined.includes('ceo') ||
      posCombined.includes('managing director');
    const hasSubordinates =
      (nameEn && supervisorNameSet.has(normName(nameEn))) ||
      (nameAr && supervisorNameSet.has(normName(nameAr)));

    const tier = emp.management_tier || (
      isGM ? 'Senior Management' :
      hasSubordinates ? 'Middle Management' :
      'Non Management'
    );
    const tierAr = tier === 'Senior Management' ? 'الإدارة العليا'
      : tier === 'Middle Management' ? 'الإدارة الوسطى'
      : 'غير إداري';

    // Branch vs MO
    const branchVsMO = emp.branch_vs_mo || (isHeadOffice(officeEn) || isHeadOffice(officeAr) ? 'Main Office' : 'Branch');
    const branchVsMOAr = branchVsMO === 'Main Office' ? 'الإدارة العامة' : 'فرع';

    // Gender
    const genderRaw = String(emp.gender || '').toLowerCase();
    const gender = (genderRaw.includes('أنثى') || genderRaw.includes('female') || genderRaw === 'f') ? 'Female' : 'Male';
    const genderAr = gender === 'Female' ? 'أنثى' : 'ذكر';

    // Dates
    const formatDateStr = (d) => {
      if (!d) return null;
      if (d instanceof Date) return d.toISOString().split('T')[0];
      return String(d).split('T')[0];
    };
    const hireDate = formatDateStr(emp.hire_date || emp.contract_start_date || emp.original_start_date);
    const contractEnds = formatDateStr(emp.contract_end_date);
    const exitDate = formatDateStr(emp.exit_date);

    // Financials
    const basicSalary = Number(emp.basic_salary || emp.salary || 0);
    const phoneAllow = Number(emp.phone_allowance || 0);
    const transAllow = Number(emp.transportation_fixed || 0);
    const certAllow = Number(emp.certificate_allowance || 0);
    const bonus = Number(emp.fixed_bonus || 0);
    const familyAllow = Number(emp.family_allowance || 0);
    const totalAllowances = phoneAllow + transAllow + certAllow + familyAllow;

    // Performance rating
    const perfRating = emp.perf_rating ? Number(emp.perf_rating) : 80;

    // Is New Hire (hired within last 90 days)
    let isNewHire = false;
    if (hireDate) {
      const hDate = new Date(hireDate);
      const diffDays = (now.getTime() - hDate.getTime()) / (1000 * 3600 * 24);
      if (diffDays >= 0 && diffDays <= 90) isNewHire = true;
    }

    // Is Terminated (strictly by status, so Active employees with a future contract end/exit date aren't miscounted)
    const statusLower = String(emp.status || '').trim().toLowerCase();
    const isTerminated = statusLower === 'terminated' || statusLower === 'inactive' || statusLower === 'resigned';

    // Marital Status & Children (for Marital Status & Children Report)
    const rawMarital = String(emp.marital_status || '').trim().toLowerCase();
    const maritalStatusAr =
      rawMarital === 'married' || rawMarital === 'متأهل' || rawMarital === 'متزوج' ? 'متأهل' :
      rawMarital === 'single' || rawMarital === 'أعزب' ? 'أعزب' :
      rawMarital === 'divorced' || rawMarital === 'مطلق' ? 'مطلق' :
      rawMarital === 'widow' || rawMarital === 'widowed' || rawMarital === 'أرمل' ? 'أرمل' : 'غير محدد';
    const maritalStatusEn =
      maritalStatusAr === 'متأهل' ? 'Married' :
      maritalStatusAr === 'أعزب' ? 'Single' :
      maritalStatusAr === 'مطلق' ? 'Divorced' :
      maritalStatusAr === 'أرمل' ? 'Widowed' : 'N/A';

    let jsonChildren = [];
    try {
      const rawJson = emp.children_details || emp.children_json || emp.children;
      if (Array.isArray(rawJson)) jsonChildren = rawJson;
      else if (typeof rawJson === 'string' && rawJson.trim()) jsonChildren = JSON.parse(rawJson);
      if (!Array.isArray(jsonChildren)) jsonChildren = [];
    } catch (e) {
      jsonChildren = [];
    }

    const tableChildren =
      childrenByEmpKey.get(String(emp.id)) ||
      childrenByEmpKey.get(String(emp.employee_id || '')) ||
      childrenByEmpKey.get(String(emp.badge_no || '')) ||
      [];

    // Merge JSON children + employee_children table without duplicates
    const empChildren = [];
    const seenChildKeys = new Set();
    for (const c of [...jsonChildren, ...tableChildren]) {
      const dob = formatChildDob(c?.dob || c?.dateOfBirth || c?.birth_date);
      const cname = String(c?.name || '').trim();
      const key = `${cname.toLowerCase()}|${dob}`;
      if (!dob && !cname) continue;
      if (seenChildKeys.has(key)) continue;
      seenChildKeys.add(key);
      empChildren.push({ ...c, dob });
    }

    const childrenDobsList = empChildren.map(c => c.dob).filter(Boolean);
    const child1Dob = childrenDobsList[0] || '—';
    const child2Dob = childrenDobsList[1] || '—';
    const child3Dob = childrenDobsList[2] || '—';
    const child4Dob = childrenDobsList[3] || '—';
    const child5Dob = childrenDobsList[4] || '—';
    const child6Dob = childrenDobsList[5] || '—';
    const childrenDobs = childrenDobsList.length > 0 ? childrenDobsList.join(' , ') : '—';

    // Standardized Employee Object
    const empObj = {
      id: empId,
      badgeNo: badge,
      num: idx,
      name: nameEn,
      nameEn: nameEn,
      nameAr: nameAr,
      position: positionEn,
      positionEn: positionEn,
      positionAr: positionAr,
      positionLevel1: emp.position_level_1 || positionEn,
      positionLevel2: emp.position_level_2 || '',
      microfinPosition: emp.microfin_position || positionEn,
      microfinPositionEn: emp.microfin_position || positionEn,
      microfinPositionAr: positionAr,
      branchVsMO: branchVsMO,
      branchVsMOEn: branchVsMO,
      branchVsMOAr: branchVsMOAr,
      hireDate: hireDate,
      contractEnds: contractEnds,
      isNewHire: isNewHire,
      isTerminated: isTerminated,
      office: officeEn,
      officeEn: officeEn,
      officeAr: officeAr,
      department: departmentEn,
      departmentEn: departmentEn,
      departmentAr: departmentAr,
      category: category,
      categoryEn: category,
      categoryAr: categoryAr,
      adminLine: emp.admin_line || supervisorEn || 'Direct Line',
      gender: gender,
      genderEn: gender,
      genderAr: genderAr,
      tier: tier,
      tierEn: tier,
      tierAr: tierAr,
      cellular: emp.phone || emp.mobile || '07700000000',
      email: emp.email || 'employee@vitasiraq.local',
      dateOfBirth: emp.dob || null,
      supervisor: supervisorEn,
      supervisorEn: supervisorEn,
      supervisorAr: supervisorAr,
      perfRating: perfRating,
      annualBasicSalary: basicSalary * 12,
      monthlyBasicSalary: basicSalary,
      annualAllowances: totalAllowances * 12,
      monthlyAllowances: totalAllowances,
      maritalStatus: maritalStatusEn,
      maritalStatusEn,
      maritalStatusAr,
      childrenCount: empChildren.length,
      childrenDobs,
      child1Dob,
      child2Dob,
      child3Dob,
      child4Dob,
      child5Dob,
      child6Dob,
      citizenship: citizenshipEn,
      citizenshipEn: citizenshipEn,
      citizenshipAr: citizenshipAr
    };
    employees.push(empObj);

    // HQ Report row
    hqReport.push({
      id: `HQ-${empId}`,
      num: idx,
      name: nameEn,
      nameEn: nameEn,
      nameAr: nameAr,
      cellular: emp.phone || emp.mobile || '',
      dateOfBirth: emp.dob || '',
      email: emp.email || '',
      position: positionEn,
      positionEn: positionEn,
      positionAr: positionAr,
      citizenship: citizenshipEn,
      citizenshipEn: citizenshipEn,
      citizenshipAr: citizenshipAr,
      secondCitizenship: emp.second_citizenship || 'N/A',
      supervisor: supervisorEn,
      supervisorEn: supervisorEn,
      supervisorAr: supervisorAr,
      perfRating: `${perfRating}%`,
      perfRatingNum: perfRating,
      periodInPosition: Number(emp.years_in_position || 1),
      office: officeEn,
      officeEn: officeEn,
      officeAr: officeAr,
      type: isField ? 'Field' : 'Line',
      typeEn: isField ? 'Field' : 'Line',
      typeAr: isField ? 'ميداني' : 'إداري',
      gender: gender,
      genderEn: gender,
      genderAr: genderAr,
      hireDate: hireDate || '',
      releaseDate: exitDate || contractEnds || '',
      salary: basicSalary * 12,
      monthlySalary: basicSalary,
      earnings2: transAllow + phoneAllow,
      adjust1: 0,
      adjust2: 0
    });

    // Roster Report row
    rosterReport.push({
      id: `RST-${empId}`,
      num: idx,
      name: nameEn,
      nameEn: nameEn,
      nameAr: nameAr,
      position1: emp.position_level_1 || positionEn,
      position1En: emp.position_level_1 || positionEn,
      position1Ar: positionAr,
      position2: emp.position_level_2 || '',
      microfinHeadcount: emp.microfin_position || positionEn,
      microfinHeadcountEn: emp.microfin_position || positionEn,
      microfinHeadcountAr: positionAr,
      branchVsMO: branchVsMO,
      branchVsMOEn: branchVsMO,
      branchVsMOAr: branchVsMOAr,
      hireDate: hireDate || '',
      contractEnds: contractEnds || '',
      newHire: isNewHire ? 'Yes' : 'No',
      terminated: isTerminated ? 'Yes' : 'No',
      office: officeEn,
      officeEn: officeEn,
      officeAr: officeAr,
      department: departmentEn,
      departmentEn: departmentEn,
      departmentAr: departmentAr,
      category: category,
      categoryEn: category,
      categoryAr: categoryAr,
      adminLine: emp.admin_line || supervisorEn || 'Management Line',
      gender: gender,
      genderEn: gender,
      genderAr: genderAr,
      tier: tier,
      tierEn: tier,
      tierAr: tierAr
    });

    // Turnover Events
    if (isTerminated || isNewHire) {
      const effectiveEndDate = exitDate || contractEnds;
      let computedTenure = emp.years_of_employment ? Number(emp.years_of_employment) : 0;
      if (!computedTenure && hireDate && effectiveEndDate) {
        const msDiff = new Date(effectiveEndDate).getTime() - new Date(hireDate).getTime();
        if (!isNaN(msDiff) && msDiff > 0) {
          computedTenure = Number((msDiff / (1000 * 3600 * 24 * 365.25)).toFixed(2));
        }
      }
      const inProbation = computedTenure > 0 && computedTenure < 0.25;

      turnoverEvents.push({
        id: `TO-${empId}`,
        name: nameEn,
        nameEn: nameEn,
        nameAr: nameAr,
        position: positionEn,
        positionEn: positionEn,
        positionAr: positionAr,
        startDate: hireDate,
        endDate: effectiveEndDate,
        tenureYears: computedTenure,
        probPeriod: inProbation,
        month: (isTerminated && effectiveEndDate ? String(effectiveEndDate).slice(0, 7) : null) || currentMonth,
        isNewHire: isNewHire,
        isTerminated: isTerminated,
        office: officeEn,
        officeEn: officeEn,
        officeAr: officeAr,
        gender: gender,
        genderEn: gender,
        genderAr: genderAr,
        category: category,
        categoryEn: category,
        categoryAr: categoryAr,
        tier: tier,
        tierEn: tier,
        tierAr: tierAr,
        reason: emp.termination_reason || (isTerminated ? 'Contract End / Resignation' : 'New Hire'),
        reasonEn: emp.termination_reason || (isTerminated ? 'Contract End / Resignation' : 'New Hire'),
        reasonAr: emp.termination_reason || (isTerminated ? 'انتهاء العقد / استقالة' : 'تعيين جديد')
      });
    }

    // Data Quality & Validation Audit
    if (!emp.dob) {
      validationIssues.push({
        type: 'MISSING_DOB',
        severity: 'WARNING',
        field: 'dateOfBirth',
        description: `الموظف [${name}] (باج: ${badge}) لا يمتلك تاريخ ميلاد مسجل.`
      });
    }
    if (!emp.phone && !emp.mobile) {
      validationIssues.push({
        type: 'MISSING_PHONE',
        severity: 'WARNING',
        field: 'cellular',
        description: `الموظف [${name}] لا يمتلك رقم هاتف مسجل.`
      });
    }
    if (!contractEnds && !emp.is_permanent) {
      validationIssues.push({
        type: 'MISSING_CONTRACT_END',
        severity: 'INFO',
        field: 'contractEnds',
        description: `الموظف [${name}] لا يمتلك تاريخ انتهاء عقد محدد.`
      });
    }
    if (!emp.supervisor_name) {
      validationIssues.push({
        type: 'MISSING_SUPERVISOR',
        severity: 'INFO',
        field: 'supervisor',
        description: `الموظف [${name}] لم يتم تعيين مشرف مباشر له.`
      });
    }

    // Branch Aggregation Stats
    if (!branchMap.has(office)) {
      branchMap.set(office, {
        office: officeEn,
        officeEn: officeEn,
        officeAr: officeAr,
        maleOffice: 0,
        femaleOffice: 0,
        totalOffice: 0,
        maleField: 0,
        femaleField: 0,
        totalField: 0,
        securityGuards: 0,
        maleLoanOfficers: 0,
        femaleLoanOfficers: 0,
        totalLoanOfficers: 0,
        collectionOfficers: 0,
        totalFemaleStaff: 0,
        totalMaleStaff: 0,
        staffHired: 0,
        staffLeft: 0,
        totalStaff: 0
      });
    }

    const bStat = branchMap.get(office);
    if (!isTerminated) {
      bStat.totalStaff++;
      if (gender === 'Female') bStat.totalFemaleStaff++;
      else bStat.totalMaleStaff++;

      if (category === 'Field Job') {
        bStat.totalField++;
        if (gender === 'Female') bStat.femaleField++;
        else bStat.maleField++;
      } else {
        bStat.totalOffice++;
        if (gender === 'Female') bStat.femaleOffice++;
        else bStat.maleOffice++;
      }

      const posLower = position.toLowerCase();
      if (posLower.includes('حارس') || posLower.includes('security')) {
        bStat.securityGuards++;
      }
      if (posLower.includes('loan') || posLower.includes('قروض') || posLower.includes('lo')) {
        bStat.totalLoanOfficers++;
        if (gender === 'Female') bStat.femaleLoanOfficers++;
        else bStat.maleLoanOfficers++;
      }
      if (posLower.includes('collection') || posLower.includes('تحصيل') || posLower.includes('co')) {
        bStat.collectionOfficers++;
      }
      if (isNewHire) bStat.staffHired++;
    } else {
      bStat.staffLeft++;
    }

    idx++;
  }

  // 6. Global Snapshots
  const globalSnapshots = [];
  const globalWorkbookRows = [];
  for (const [offName, s] of branchMap.entries()) {
    globalSnapshots.push({
      id: `GS-${offName}`,
      month: currentMonth,
      office: offName,
      fullOfficeName: offName,
      ...s
    });

    globalWorkbookRows.push({
      id: `GWR-${offName}`,
      month: currentMonth,
      office: s.officeEn || offName,
      officeEn: s.officeEn || offName,
      officeAr: s.officeAr || offName,
      maleOffice: s.maleOffice,
      femaleOffice: s.femaleOffice,
      totalOffice: s.totalOffice,
      maleField: s.maleField,
      femaleField: s.femaleField,
      totalLineField: s.totalField,
      totalField: s.totalField,
      securityGuards: s.securityGuards,
      maleLoanOfficers: s.maleLoanOfficers,
      femaleLoanOfficers: s.femaleLoanOfficers,
      totalLoanOfficers: s.totalLoanOfficers,
      collectionOfficers: s.collectionOfficers,
      femaleCollectionOfficers: 0,
      totalFemaleStaff: s.totalFemaleStaff,
      totalCollectionStaff: s.collectionOfficers,
      staffHired: s.staffHired,
      staffLeft: s.staffLeft,
      movedFromOtherBranch: 0,
      movedToOtherBranch: 0,
      totalStaff: s.totalStaff,
      differenceCheck: 0
    });
  }

  // 7. Payroll Records
  const payrollRecords = [];
  const microfinWorkbookRows = [];

  for (const emp of employees) {
    if (emp.isTerminated) continue;

    const basicSalary = emp.monthlyBasicSalary;
    const phoneAllowance = Number(emp.monthlyAllowances > 0 ? emp.monthlyAllowances * 0.3 : 0);
    const transportation = Number(emp.monthlyAllowances > 0 ? emp.monthlyAllowances * 0.4 : 0);
    const certAllowance = Number(emp.monthlyAllowances > 0 ? emp.monthlyAllowances * 0.3 : 0);
    const bonus = 0;
    const incentives = 0;
    const familyAllowance = 0;
    const overtime = 0;
    const totalAllowances = phoneAllowance + transportation + certAllowance + familyAllowance;
    const socialSecurity12 = Math.round(basicSalary * 0.12);
    const grossSalary = basicSalary + totalAllowances + bonus + incentives + overtime;

    payrollRecords.push({
      id: `PAY-${emp.id}`,
      month: currentMonth,
      employeeName: emp.nameEn || emp.name,
      employeeNameEn: emp.nameEn || emp.name,
      employeeNameAr: emp.nameAr || emp.name,
      office: emp.officeEn || emp.office,
      officeEn: emp.officeEn || emp.office,
      officeAr: emp.officeAr || emp.office,
      department: emp.departmentEn || emp.department,
      departmentEn: emp.departmentEn || emp.department,
      departmentAr: emp.departmentAr || emp.department,
      position: emp.positionEn || emp.position,
      positionEn: emp.positionEn || emp.position,
      positionAr: emp.positionAr || emp.position,
      basicSalary: basicSalary,
      phoneAllowance: Math.round(phoneAllowance),
      incentives: incentives,
      transportation: Math.round(transportation),
      bonus: bonus,
      familyAllowance: familyAllowance,
      certificateAllowance: Math.round(certAllowance),
      overtime: overtime,
      socialSecurity12: socialSecurity12,
      totalAllowances: Math.round(totalAllowances),
      totalIncentives: incentives,
      totalBonuses: bonus,
      grossSalary: Math.round(grossSalary)
    });

    microfinWorkbookRows.push({
      id: `MF-${emp.id}`,
      month: currentMonth,
      name: emp.nameEn || emp.name,
      nameEn: emp.nameEn || emp.name,
      nameAr: emp.nameAr || emp.name,
      microfinPosition: emp.microfinPositionEn || emp.microfinPosition,
      microfinPositionEn: emp.microfinPositionEn || emp.microfinPosition,
      microfinPositionAr: emp.microfinPositionAr || emp.positionAr || emp.microfinPosition,
      branchVsMO: emp.branchVsMOEn || emp.branchVsMO,
      branchVsMOEn: emp.branchVsMOEn || emp.branchVsMO,
      branchVsMOAr: emp.branchVsMOAr || emp.branchVsMO,
      department: emp.departmentEn || emp.department,
      departmentEn: emp.departmentEn || emp.department,
      departmentAr: emp.departmentAr || emp.department,
      office: emp.officeEn || emp.office,
      officeEn: emp.officeEn || emp.office,
      officeAr: emp.officeAr || emp.office,
      startDate: emp.hireDate || '',
      basicSalary: basicSalary,
      phoneAllowance: Math.round(phoneAllowance),
      incentives: incentives,
      transportation: Math.round(transportation),
      bonus: bonus,
      familyAllowance: familyAllowance,
      certificateAllowance: Math.round(certAllowance),
      overtime: overtime,
      socialSecurity12: socialSecurity12,
      grossSalary: Math.round(grossSalary)
    });
  }

  // 8. Status Changes
  const statusChanges = rawStatusChanges.map((sc, i) => ({
    id: String(sc.id || i + 1),
    office: sc.branch || 'الادارة العامة',
    name: sc.employee_name || sc.name_ar || sc.name_en || 'الموظف',
    oldPosition: sc.old_position || 'المسمى السابق',
    changeDate: sc.change_date || new Date().toISOString().split('T')[0],
    newPosition: sc.new_position || 'المسمى الجديد'
  }));

  // Master Dataset assembly
  const masterDataset = {
    metadata: {
      generatedAt: now.toISOString(),
      organization: 'VITAS Iraq',
      isLiveDatabase: true,
      sourceWorkbooks: [
        { filename: 'Live Database: employees table', records: employees.length, type: 'live_db' },
        { filename: 'Live Database: branches table', records: globalSnapshots.length, type: 'live_db' },
        { filename: 'Live Database: payroll & compensation engine', records: payrollRecords.length, type: 'live_db' }
      ],
      reportingPeriods: {
        payrollMonths: [currentMonth, previousMonth],
        latestMonth: currentMonth,
        activeHeadcount: employees.filter(e => !e.isTerminated).length,
        currency: 'IQD'
      }
    },
    employees,
    statusChanges,
    turnoverEvents,
    payrollRecords,
    globalSnapshots,
    validationIssues,
    exactWorkbooks: {
      hqReport,
      rosterReport,
      globalReportByMonth: {
        [currentMonth]: globalWorkbookRows
      },
      microfinReportByMonth: {
        [currentMonth]: microfinWorkbookRows
      }
    }
  };

  return masterDataset;
}
