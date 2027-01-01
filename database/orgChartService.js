import { normalizeJobTitle } from './normalization.js';

export async function buildOrgChart(queryFn, statusFilter = 'active') {
  // 1. Fetch raw data from MySQL database
  const departments = await queryFn("SELECT * FROM departments ORDER BY sort_order ASC, name_ar ASC, id ASC").catch(() => []);
  const branches = await queryFn("SELECT * FROM branches ORDER BY sort_order ASC, name_ar ASC, id ASC").catch(() => []);
  const positions = await queryFn("SELECT * FROM positions ORDER BY sort_order ASC, name_ar ASC, id ASC").catch(() => []);
  const normalizationRules = await queryFn("SELECT * FROM normalization_rules WHERE is_active = 1").catch(() => []);
  const generalManagers = await queryFn("SELECT * FROM general_managers ORDER BY id ASC").catch(() => []);
  const departmentHeads = await queryFn("SELECT * FROM department_heads ORDER BY id ASC").catch(() => []);

  let empQuery = 'SELECT * FROM employees';
  const params = [];
  if (statusFilter === 'active') {
    empQuery += " WHERE LOWER(status) = 'active'";
  } else if (statusFilter === 'exclude_terminated') {
    empQuery += " WHERE LOWER(status) != 'terminated' AND LOWER(status) != 'مفصول'";
  }
  const iraqEmployees = await queryFn(empQuery, params).catch(() => []);
  const lebanonEmployees = await queryFn("SELECT *, 1 as is_lebanon, 'Lebanon' as country, 'abroad' as manager_location_status FROM lebanon_employees WHERE LOWER(status) = 'active'").catch(() => []);
  const employees = [...iraqEmployees, ...lebanonEmployees];

  const issues = [];

  // Helper matching functions
  const cleanDeptName = (s) => String(s || '').trim().replace(/^(قسم|دائرة|إدارة)\s+/, '').trim().toLowerCase();

  const isEmployeeInDept = (emp, dept) => {
    const deptName = String(dept.name || '').trim();
    const deptNameAr = String(dept.name_ar || '').trim();
    const deptNameEn = String(dept.name_en || '').trim();
    const empDept = String(emp.department || '').trim();
    if (!empDept || empDept === 'غير محدد') return false;

    return (
      empDept === deptName ||
      empDept === deptNameAr ||
      empDept === deptNameEn ||
      empDept.toLowerCase() === deptNameEn.toLowerCase() ||
      empDept === String(dept.id) ||
      cleanDeptName(empDept) === cleanDeptName(deptNameAr) ||
      cleanDeptName(empDept) === cleanDeptName(deptName) ||
      cleanDeptName(empDept) === cleanDeptName(deptNameEn)
    );
  };

  const isEmployeeInBranch = (emp, br) => {
    const brName = String(br.name || '').trim();
    const brNameAr = String(br.name_ar || '').trim();
    const brNameEn = String(br.name_en || '').trim();
    const empBr = String(emp.branch || emp.location_ar || emp.branch_en || '').trim();
    if (!empBr || empBr === 'غير محدد') return false;

    return (
      empBr === brName ||
      empBr === brNameAr ||
      empBr === brNameEn ||
      empBr.toLowerCase() === brNameEn.toLowerCase() ||
      empBr === String(br.id)
    );
  };

  const isEmployeeInPosition = (emp, pos) => {
    const pTitle = String(pos.title || pos.name || '').trim();
    const pTitleAr = String(pos.title_ar || pos.name_ar || '').trim();
    const pTitleEn = String(pos.name_en || '').trim();
    const empPos = String(emp.job_title || emp.jobTitle || emp.position || emp.position_ar || emp.position_en || '').trim();
    if (!empPos || empPos === 'غير محدد') return false;

    return (
      empPos === pTitle ||
      empPos === pTitleAr ||
      empPos === pTitleEn ||
      empPos.toLowerCase() === pTitleEn.toLowerCase() ||
      empPos === String(pos.id)
    );
  };

  // Group positions and normalize titles
  const normalizedPositions = positions.map(pos => {
    const raw = String(pos.title || pos.name || pos.name_ar || 'Position').trim();
    const { normalizedTitle } = normalizeJobTitle(raw, normalizationRules);
    return {
      id: pos.id,
      department_id: pos.department_id || null,
      department: pos.department || null,
      supervisor_position_id: pos.supervisor_position_id || null,
      rawTitle: raw,
      normalizedTitle: normalizedTitle || raw,
      title_ar: pos.title_ar || pos.name_ar || raw,
      title_en: pos.name_en || raw,
      code: pos.code || `POS-${pos.id}`
    };
  });

  const posMap = new Map();
  normalizedPositions.forEach(p => posMap.set(p.id, p));

  // Cycle detection across positions
  const circularPositions = new Set();
  for (const pos of normalizedPositions) {
    const visited = new Set();
    let curr = pos;
    while (curr && curr.supervisor_position_id) {
      if (visited.has(curr.id)) {
        circularPositions.add(pos.id);
        issues.push({
          type: 'circular_loop',
          severity: 'error',
          message: `Circular supervisor relationship detected involving position "${pos.rawTitle}" (ID: ${pos.id}).`,
          message_ar: `تم اكتشاف علاقة إشراف دائرية تشمل المنصب "${pos.title_ar || pos.rawTitle}" (المعرف: ${pos.id}).`,
          entity_type: 'job_position',
          entity_id: pos.id,
          details: { positionId: pos.id, supervisorId: pos.supervisor_position_id }
        });
        break;
      }
      visited.add(curr.id);
      curr = posMap.get(curr.supervisor_position_id);
    }
  }

  // Check for unassigned employees
  for (const emp of employees) {
    const hasDept = departments.some(d => isEmployeeInDept(emp, d));
    if (!hasDept) {
      issues.push({
        type: 'unassigned_employee',
        severity: 'warning',
        message: `Employee "${emp.full_name_ar || emp.full_name_en || emp.fullName}" (${emp.employee_id || emp.employeeId}) is not assigned to any valid Department.`,
        message_ar: `الموظف "${emp.full_name_ar || emp.full_name_en || emp.fullName}" (${emp.employee_id || emp.employeeId}) غير مرتبط بقسم رسمي.`,
        entity_type: 'employee',
        entity_id: emp.id
      });
    }
  }

  // Helper function to check if a department is the Credit Department
  const isCreditDept = (dept) => {
    const name = String(dept.name || '').toLowerCase();
    const nameAr = String(dept.name_ar || '').toLowerCase();
    const nameEn = String(dept.name_en || '').toLowerCase();
    return (
      name.includes('ائتمان') || name.includes('credit') ||
      nameAr.includes('ائتمان') || nameAr.includes('credit') ||
      nameEn.includes('ائتمان') || nameEn.includes('credit')
    );
  };

  // Helper to create a standardized position node
  const makePositionNode = (id, titleEn, titleAr, emps, children = []) => {
    const mgrLocation = deptManagerLocation;
    return {
      id,
      type: 'position',
      title: titleEn,
      title_ar: titleAr,
      subtitle: `${emps.length} Employee${emps.length > 1 ? 's' : ''}`,
      employee_count: emps.length,
      manager_location_status: mgrLocation,
      metadata: {
        employees: emps.map(e => ({
          id: e.id,
          employee_number: e.employee_id || e.employeeId || `EMP-${e.id}`,
          name: e.full_name_en || e.fullNameEn || e.full_name_ar || e.fullName || 'Employee',
          name_ar: e.full_name_ar || e.fullName || e.full_name_en || e.fullNameEn,
          raw_title: e.position_ar || titleAr,
          position: e.position_ar || titleAr,
          office_name: e.branch || e.location_ar || e.branch_en || 'HQ',
          status: e.status || 'active',
          supervisor: e.supervisor_name
        })),
        manager_location_status: mgrLocation,
        has_circular_reference: false,
        missing_supervisor: false
      },
      children
    };
  };

  // Deduplicate departments by clean department name so no department repeats
  const seenDepts = new Set();
  const uniqueDepts = [];
  for (const dept of departments) {
    const key = cleanDeptName(dept.name_ar || dept.name_en || dept.name);
    if (!key || seenDepts.has(key)) continue;
    seenDepts.add(key);
    uniqueDepts.push(dept);
  }

  const departmentNodes = [];
  let deptManagerLocation = 'in_country';

  // Helper: Normalize department tokens for robust GM <-> Department and HOD <-> Department matching
  const normDeptToken = (s) => String(s || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/^(قسم|دائرة|إدارة|ادارة)\s+/i, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, ' ')
    .trim();

  const getDeptAliases = (dept) => {
    const raw = [dept.name, dept.name_ar, dept.name_en].map(normDeptToken).filter(Boolean);
    const set = new Set(raw);
    const combined = raw.join(' ');
    if (combined.includes('procurement') || combined.includes('مشتريات')) { set.add('procurement and facilities'); set.add('procurement'); set.add('المشتريات والتسهيلات'); }
    if (combined.includes('security') || combined.includes('امن')) { set.add('security'); set.add('الامن'); }
    if (combined.includes('credit') || combined.includes('ائتمان')) { set.add('credit'); set.add('الائتمان'); }
    if (combined.includes('marketing') || combined.includes('تسويق')) { set.add('marketing'); set.add('التسويق'); }
    if (combined === 'pr' || combined.includes('public relations') || combined.includes('علاقات عامه')) { set.add('pr'); set.add('public relations'); set.add('العلاقات العامه'); }
    if (combined.includes('accounting') || combined.includes('حسابات') || combined.includes('حسبابات')) { set.add('accounting'); set.add('الحسابات'); }
    if (combined.includes('treasury') || combined.includes('خزينه')) { set.add('treasury'); set.add('الخزينه'); }
    if (combined.includes('compliance') || combined.includes('امتثال')) { set.add('compliance'); set.add('regulatory compliance'); set.add('legal and regulatory'); set.add('الامتثال'); }
    if (combined.includes('regulatory') || combined.includes('legal') || combined.includes('قانون') || combined.includes('تنظيم')) { set.add('legal and regulatory'); set.add('regulatory'); set.add('regulatory compliance'); }
    if (combined.includes('hr') || combined.includes('human resources') || combined.includes('موارد بشريه')) { set.add('hr'); set.add('human resources'); set.add('الموارد البشريه'); }
    if (combined.includes('audit') || combined.includes('تدقيق')) { set.add('internal audit'); set.add('التدقيق الداخلي'); }
    if (combined.includes('mis') || /\bit\b/.test(combined) || combined.includes('تكنولوجيا') || combined.includes('معلومات')) { set.add('mis'); set.add('mis and it'); set.add('it'); set.add('information technology'); }
    if (combined.includes('risk') || combined.includes('مخاطر')) { set.add('risk management'); set.add('اداره المخاطر'); }
    if (combined.includes('partnership') || combined.includes('شراكات')) { set.add('partnership'); set.add('الشراكات'); }
    if (combined.includes('operation') || combined.includes('عمليات')) { set.add('operations and branch management'); set.add('operations'); }
    if (combined.includes('collection') || combined.includes('استحصال') || combined.includes('تحصيل')) { set.add('collection and recovery'); set.add('collection'); }
    return set;
  };

  // Parse general_managers records & their assigned department sets
  const parsedMgs = (generalManagers || []).map((mg, idx) => {
    let deptsArr = [];
    try {
      if (Array.isArray(mg.departments)) deptsArr = mg.departments;
      else if (mg.departments_json) deptsArr = JSON.parse(mg.departments_json);
    } catch (e) {}
    const normDepts = new Set(deptsArr.map(normDeptToken).filter(Boolean));
    const mgBadge = String(mg.badge_no || '').trim().toLowerCase();
    const empMatch = employees.find(e =>
      String(e.badge_no || '').trim().toLowerCase() === mgBadge ||
      String(e.employee_id || '').trim().toLowerCase() === mgBadge
    );
    return {
      id: `gm-${mg.id || (idx + 1)}`,
      rawId: mg.id || (idx + 1),
      badge_no: mg.badge_no || '',
      mg_name_en: empMatch?.full_name_en || mg.mg_name || 'General Manager',
      mg_name_ar: empMatch?.full_name_ar || mg.mg_name || 'المدير العام',
      mg_position_en: empMatch?.position_en || 'Co-General Manager',
      mg_position_ar: mg.mg_position || empMatch?.position_ar || 'مدير عام',
      normDepts,
      rawDepts: deptsArr
    };
  });

  // Track GM badge numbers so Co-GMs are never matched as regular Department HODs
  const gmBadgesSet = new Set(
    parsedMgs.map(m => String(m.badge_no || '').trim().toLowerCase()).filter(Boolean)
  );

  // Track used HOD rows so each official HOD in `department_heads` maps cleanly 1-to-1 to their own department
  const usedHodKeys = new Set();

  // Helper: Find official HOD from `department_heads` table for a given department
  const findOfficialHodForDept = (dept, deptEmps) => {
    if (!departmentHeads || departmentHeads.length === 0) return null;
    const deptAliases = getDeptAliases(dept);

    const isGmHod = (hod) => {
      const b = String(hod.badge_no || '').trim().toLowerCase();
      if (b && gmBadgesSet.has(b)) return true;
      const p = normDeptToken(hod.hod_position);
      return (
        p === 'مدير عام' ||
        p === 'المدير العام' ||
        p.includes('general manager') ||
        p.includes('general mangar') ||
        p === 'ceo'
      );
    };

    const resolveEmpForHod = (hod) => {
      const hBadge = String(hod.badge_no || '').trim().toLowerCase();
      const isHodOfficeLebanon = Boolean(
        hod.office_name && (hod.office_name.includes('لبنان') || hod.office_name.includes('بيروت') || hod.office_name.toLowerCase().includes('lebanon') || hod.office_name.toLowerCase().includes('beirut'))
      );
      const searchPool = isHodOfficeLebanon ? [...lebanonEmployees, ...iraqEmployees] : employees;
      return searchPool.find(e =>
        (hBadge && String(e.badge_no || '').trim().toLowerCase() === hBadge) ||
        (hBadge && String(e.employee_id || '').trim().toLowerCase() === hBadge)
      ) || (isHodOfficeLebanon ? lebanonEmployees.find(e => String(e.id || '').trim().toLowerCase() === hBadge) : null);
    };

    const nonGmHods = departmentHeads.filter(h => {
      if (isGmHod(h)) return false;
      const key = String(h.badge_no || h.id || '').trim().toLowerCase();
      return !usedHodKeys.has(key);
    });

    // Pass 1: Direct employee department match (strictly matches HOD's own department in `employees`)
    for (const hod of nonGmHods) {
      const empRec = resolveEmpForHod(hod);
      if (empRec) {
        if (deptEmps.some(e => String(e.id) === String(empRec.id))) {
          usedHodKeys.add(String(hod.badge_no || hod.id || '').trim().toLowerCase());
          return { hod, empRec };
        }
        const empDeptTokens = [empRec.department, empRec.department_en].map(normDeptToken).filter(Boolean);
        if (empDeptTokens.some(t => deptAliases.has(t))) {
          usedHodKeys.add(String(hod.badge_no || hod.id || '').trim().toLowerCase());
          return { hod, empRec };
        }
      }
    }

    // Pass 2: Word-boundary position keyword match (handles Lebanon HODs like HR Manager not in Iraq employees)
    for (const hod of nonGmHods) {
      const empRec = resolveEmpForHod(hod);
      const hPos = normDeptToken(hod.hod_position);
      const hasWord = (w) => new RegExp(`(^|\\s)${w}(\\s|$)`, 'i').test(hPos);
      let matched = false;
      if ((hPos.includes('موارد بشريه') || hasWord('hr') || hPos.includes('human resources')) && (deptAliases.has('hr') || deptAliases.has('human resources'))) matched = true;
      else if ((hPos.includes('مشتريات') || hPos.includes('procurement')) && deptAliases.has('procurement and facilities')) matched = true;
      else if ((hPos.includes('امن') || hPos.includes('security')) && deptAliases.has('security')) matched = true;
      else if ((hPos.includes('تدقيق') || hPos.includes('audit')) && deptAliases.has('internal audit')) matched = true;
      else if ((hPos.includes('ائتمان') || hPos.includes('credit')) && deptAliases.has('credit')) matched = true;
      else if ((hPos.includes('خزينه') || hPos.includes('treasury')) && deptAliases.has('treasury')) matched = true;
      else if ((hPos.includes('علاقات عامه') || hasWord('pr') || hPos.includes('public relations')) && deptAliases.has('pr')) matched = true;
      else if ((hPos.includes('حسابات') || hPos.includes('accountant') || hPos.includes('accounting')) && deptAliases.has('accounting')) matched = true;
      else if ((hPos.includes('مفوض') || hPos.includes('authorized') || hPos.includes('compliance') || hPos.includes('امتثال')) && (deptAliases.has('compliance') || deptAliases.has('regulatory compliance'))) matched = true;
      else if ((hPos.includes('تسويق') || hPos.includes('marketing')) && deptAliases.has('marketing')) matched = true;
      else if ((hPos.includes('مخاطر') || hPos.includes('risk')) && deptAliases.has('risk management')) matched = true;
      else if ((hPos.includes('شراكات') || hPos.includes('partnership')) && deptAliases.has('partnership')) matched = true;
      else if ((hPos.includes('معلومات') || hasWord('mis') || hasWord('it') || hPos.includes('information technology')) && (deptAliases.has('mis and it') || deptAliases.has('mis') || deptAliases.has('it'))) matched = true;

      if (matched) {
        usedHodKeys.add(String(hod.badge_no || hod.id || '').trim().toLowerCase());
        return { hod, empRec };
      }
    }
    return null;
  };

  // Helper: Find responsible General Manager from `general_managers` table for a given department
  const findResponsibleMgForDept = (dept) => {
    if (!parsedMgs.length) return null;
    const deptAliases = getDeptAliases(dept);
    // Pass 1: Exact match across ALL General Managers first
    for (const mg of parsedMgs) {
      for (const alias of deptAliases) {
        if (mg.normDepts.has(alias)) return mg;
      }
    }
    // Pass 2: Partial token fallback across ALL General Managers
    for (const mg of parsedMgs) {
      for (const mgDept of mg.normDepts) {
        for (const alias of deptAliases) {
          if (mgDept.length >= 4 && alias.length >= 4 && (mgDept.includes(alias) || alias.includes(mgDept))) {
            return mg;
          }
        }
      }
    }
    return parsedMgs[0];
  };

  for (const dept of uniqueDepts) {
    // Merge MIS and IT employees together when department is MIS / IT / MIS and IT (overseen by MIS & IT Manager)
    const isMisOrItDept = (d) => {
      const n = `${d.name || ''} ${d.name_ar || ''} ${d.name_en || ''}`.toLowerCase();
      return /\bmis\b/.test(n) || /\bit\b/.test(n) || n.includes('تكنولوجيا المعلومات');
    };
    const isEmpMisOrIt = (e) => {
      const d = String(e.department || '').toLowerCase();
      return /\bmis\b/.test(d) || /\bit\b/.test(d) || d.includes('تكنولوجيا المعلومات');
    };

    // All employees belonging to this department (across all branches)
    const deptEmps = employees.filter(e =>
      isMisOrItDept(dept) ? isEmpMisOrIt(e) : isEmployeeInDept(e, dept)
    );
    deptManagerLocation = dept.manager_location_status === 'abroad' ? 'abroad' : 'in_country';

    // Branches where this department has staff
    const deptBranches = branches.filter(br => {
      if (dept.branch_id && String(dept.branch_id) === String(br.id)) return true;
      return deptEmps.some(e => isEmployeeInBranch(e, br));
    });

    const isCredit = isCreditDept(dept);

    // Identify HOD: strictly align Org Chart departments with official `department_heads` table when populated
    const officialHodMatch = findOfficialHodForDept(dept, deptEmps);
    if (departmentHeads && departmentHeads.length > 0 && !officialHodMatch) {
      continue;
    }
    const hodEmp = officialHodMatch?.empRec || deptEmps.find(e => {
      const pos = String(e.position_ar || '').toLowerCase();
      return pos.includes('مدير') && (pos.includes(dept.name_ar) || pos.includes('الموارد') || pos.includes('الامتثال') || pos.includes('الائتمان') || pos.includes('الحسابات') || pos.includes('الخزينة'));
    }) || deptEmps.find(e => e.supervisor_name && e.supervisor_name.includes('مصطفى')) || deptEmps[0];

    const isHodAbroad = Boolean(
      officialHodMatch?.hod?.office_name &&
      (officialHodMatch.hod.office_name.includes('لبنان') || officialHodMatch.hod.office_name.includes('بيروت') || officialHodMatch.hod.office_name.toLowerCase().includes('lebanon') || officialHodMatch.hod.office_name.toLowerCase().includes('beirut'))
    ) || Boolean(hodEmp?.is_lebanon);
    const mgrLocation = isHodAbroad ? 'abroad' : deptManagerLocation;

    const hodNameAr = officialHodMatch?.hod?.hod_name || (hodEmp ? (hodEmp.full_name_ar || hodEmp.name || hodEmp.full_name_en) : (dept.manager_name || 'HOD'));
    const hodNameEn = (hodEmp && (hodEmp.full_name_en || hodEmp.name_en)) || officialHodMatch?.hod?.hod_name || dept.manager_name || 'HOD';
    const hodName = hodNameAr;
    const hodTitle = officialHodMatch?.hod?.hod_position || (hodEmp ? (hodEmp.position_ar || hodEmp.position_en) : (dept.name_ar ? `مدير ${dept.name_ar}` : 'Head of Department'));
    const hodBadge = officialHodMatch?.hod?.badge_no || hodEmp?.badge_no || '';

    // Identify responsible General Manager from `general_managers` table
    const responsibleMg = findResponsibleMgForDept(dept);

    if (!isCredit) {
      // ----------------------------------------------------
      // Non-Credit Departments:
      // "تحت الاقسام موظفين الاقسام"
      // Employees appear directly under the Department according to supervisor hierarchy
      // ----------------------------------------------------
      // Subordinates under any HOD (including Lebanon HODs) must strictly be Iraq employees from the `employees` table
      const staffEmps = deptEmps.filter(e => e.id !== hodEmp?.id && !e.is_lebanon);

      // Group staff by distinct position / normalized title
      const posGroups = new Map();
      for (const emp of staffEmps) {
        const rawTitle = String(emp.job_title || emp.position_ar || emp.position || emp.position_en || 'Staff').trim();
        const { normalizedTitle } = normalizeJobTitle(rawTitle, normalizationRules);
        const normKey = (normalizedTitle || rawTitle).toLowerCase().trim();

        if (!posGroups.has(normKey)) {
          posGroups.set(normKey, {
            normKey,
            titleAr: emp.position_ar || rawTitle,
            titleEn: emp.position_en || normalizedTitle || rawTitle,
            supervisorName: emp.supervisor_name,
            emps: []
          });
        }
        posGroups.get(normKey).emps.push(emp);
      }

      // Build position nodes
      const posNodes = [];
      for (const [normKey, grp] of posGroups.entries()) {
        posNodes.push(makePositionNode(
          `pos-dept-${dept.id}-${grp.emps[0].id}`,
          grp.titleEn,
          grp.titleAr,
          grp.emps
        ));
      }

      departmentNodes.push({
        id: `dept-${dept.id}`,
        type: 'department',
        title: dept.name_en || dept.name,
        title_ar: dept.name_ar || dept.name,
        subtitle: `HOD: ${hodName} (${hodTitle})`,
        department_id: dept.id,
        department_name: dept.name_en || dept.name,
        manager_location_status: mgrLocation,
        employee_count: deptEmps.filter(e => !e.is_lebanon).length,
        metadata: {
          code: dept.code || `DEPT-${dept.id}`,
          manager_name: hodNameAr,
          manager_name_en: hodNameEn,
          hod_name: hodNameAr,
          hod_name_en: hodNameEn,
          hod_title: hodTitle,
          hod_badge: hodBadge,
          mg_id: responsibleMg?.id || 'gm-1',
          mg_name: responsibleMg?.mg_name_en || '',
          mg_name_ar: responsibleMg?.mg_name_ar || '',
          mg_badge: responsibleMg?.badge_no || '',
          manager_location_status: mgrLocation,
          offices_count: deptBranches.length,
          employees: staffEmps.map(e => ({
            id: e.id,
            name: e.full_name_ar || e.name || e.full_name_en || 'Employee',
            name_ar: e.full_name_ar || e.name || '',
            name_en: e.full_name_en || e.name_en || '',
            badge_no: e.badge_no || '',
            position: e.position_ar || e.position_en || e.job_title || '',
            branch: e.branch || e.location_ar || ''
          }))
        },
        children: posNodes
      });

    } else {
      // ----------------------------------------------------
      // Credit Department (قسم الائتمان):
      // 1. Direct HQ Credit Employees (موظفين القسم بالمركز الرئيسي)
      // 2. Exactly ONE Office node: "مكتب واحد (بدون اسم المكتب) يتبع لقسم الكردت"
      // Inside Office:
      // - Branch Manager (مدير المكتب)
      //   - Administrative Staff (الاداريين: مساعد ائتمان، موظف استقبال، الخ)
      //   - Credit Coordinator (منسق الائتمان) or Deputy Credit Coordinator (معاون منسق الائتمان)
      //     - Field Staff (الميدانيين: مشرف مسؤولي القروض -> مسؤولي القروض)
      // ----------------------------------------------------
      const isBranchManager = (e) => String(e.position_ar || '').includes('مدير المكتب') || String(e.position_en || '').toLowerCase().includes('branch manager') || String(e.position_en || '').toLowerCase().includes('office manager');
      const isCreditCoord = (e) => String(e.position_ar || '').includes('منسق الائتمان') && !String(e.position_ar || '').includes('معاون') && !String(e.position_ar || '').includes('نائب');
      const isDeputyCreditCoord = (e) => String(e.position_ar || '').includes('معاون منسق') || String(e.position_ar || '').includes('نائب منسق') || String(e.position_en || '').toLowerCase().includes('deputy credit coordinator');
      const isLoanOfficerSupervisor = (e) => String(e.position_ar || '').includes('مشرف مسؤولي القروض') || String(e.position_en || '').toLowerCase().includes('supervisor');
      const isLoanOfficer = (e) => String(e.position_ar || '').includes('مسؤول قروض') || String(e.position_en || '').toLowerCase().includes('loan officer');

      // 1. HQ Direct Department Staff (e.g. مسؤول ائتمان، محلل ائتمان، مسؤول توثيق)
      const hqStaff = deptEmps.filter(e => {
        if (e.id === hodEmp?.id) return false;
        if (isBranchManager(e)) return false;
        const br = String(e.branch || '').trim();
        const pos = String(e.position_ar || '').trim();
        return br.includes('الرئيسي') || br.toLowerCase().includes('hq') || pos.includes('توثيق') || (pos.includes('محلل') && !isLoanOfficer(e)) || (pos.includes('مسؤول ائتمان') && !isLoanOfficer(e));
      });

      const hqPosMap = new Map();
      for (const emp of hqStaff) {
        const titleAr = emp.position_ar || 'موظف ائتمان';
        const titleEn = emp.position_en || emp.position || titleAr;
        if (!hqPosMap.has(titleAr)) hqPosMap.set(titleAr, { titleAr, titleEn, emps: [] });
        hqPosMap.get(titleAr).emps.push(emp);
      }
      const hqPositionNodes = [];
      for (const [titleAr, grp] of hqPosMap.entries()) {
        hqPositionNodes.push(makePositionNode(`pos-hq-${grp.emps[0].id}`, grp.titleEn, grp.titleAr, grp.emps));
      }

      // 2. Office Employees
      const branchManagers = deptEmps.filter(isBranchManager);
      const creditCoords = deptEmps.filter(isCreditCoord);
      const deputyCoords = deptEmps.filter(isDeputyCreditCoord);
      const effectiveCoordinators = creditCoords.length > 0 ? creditCoords : deputyCoords;
      const coordinatorTitleAr = creditCoords.length > 0 ? 'منسق الائتمان' : (deputyCoords.length > 0 ? 'معاون منسق الائتمان' : 'منسق الائتمان');
      const coordinatorTitleEn = creditCoords.length > 0 ? 'Credit Coordinator' : (deputyCoords.length > 0 ? 'Deputy Credit Coordinator' : 'Credit Coordinator');

      const loSupervisors = deptEmps.filter(isLoanOfficerSupervisor);
      const loanOfficers = deptEmps.filter(isLoanOfficer);

      // Admin staff in office (reporting to Branch Manager: مساعد ائتمان، موظف استقبال، etc.)
      const adminStaff = deptEmps.filter(e => {
        if (e.id === hodEmp?.id) return false;
        if (hqStaff.some(h => h.id === e.id)) return false;
        if (isBranchManager(e)) return false;
        if (isCreditCoord(e) || isDeputyCreditCoord(e)) return false;
        if (isLoanOfficerSupervisor(e) || isLoanOfficer(e)) return false;
        return true;
      });

      const adminPosMap = new Map();
      for (const emp of adminStaff) {
        const titleAr = emp.position_ar || 'إداري';
        const titleEn = emp.position_en || emp.position || titleAr;
        if (!adminPosMap.has(titleAr)) adminPosMap.set(titleAr, { titleAr, titleEn, emps: [] });
        adminPosMap.get(titleAr).emps.push(emp);
      }
      const adminPositionNodes = [];
      for (const [titleAr, grp] of adminPosMap.entries()) {
        adminPositionNodes.push(makePositionNode(`pos-admin-${grp.emps[0].id}`, grp.titleEn, grp.titleAr, grp.emps));
      }

      // Field Staff hierarchy under Credit Coordinator:
      // Credit Coordinator -> Loan Officers Supervisor (مشرف مسؤولي القروض) -> Loan Officer (مسؤول قروض)
      let fieldChildren = [];
      if (loanOfficers.length > 0) {
        const loNode = makePositionNode('pos-loan-officer', 'Loan Officer', 'مسؤول قروض', loanOfficers);
        if (loSupervisors.length > 0) {
          const loSupNode = makePositionNode('pos-lo-supervisor', 'Loan Officers Supervisor', 'مشرف مسؤولي القروض', loSupervisors, [loNode]);
          fieldChildren = [loSupNode];
        } else {
          fieldChildren = [loNode];
        }
      } else if (loSupervisors.length > 0) {
        fieldChildren = [makePositionNode('pos-lo-supervisor', 'Loan Officers Supervisor', 'مشرف مسؤولي القروض', loSupervisors)];
      }

      // Credit Coordinator Node (or Deputy Credit Coordinator)
      // "منسق الائتمان ومن يتبعه يبقى داخل المكتب ولكن يتصل مباشرة بقسم الائتمان"
      const coordNode = makePositionNode(
        'pos-credit-coordinator',
        coordinatorTitleEn,
        coordinatorTitleAr,
        effectiveCoordinators,
        fieldChildren
      );
      coordNode.subtitle = `${effectiveCoordinators.length} Employee${effectiveCoordinators.length > 1 ? 's' : ''} · يتبع لقسم الائتمان مباشرة`;
      coordNode.metadata.reports_to = 'Credit Department';
      coordNode.metadata.reports_to_ar = 'يتبع لقسم الائتمان مباشرة';
      coordNode.metadata.location_context = 'داخل المكتب';

      // Branch Manager Node (مدير المكتب)
      // Children: Administrative Staff ONLY (الاداريين: مساعد ائتمان، موظف استقبال، الخ)
      const bmNode = makePositionNode(
        'pos-branch-manager',
        'Branch Manager',
        'مدير المكتب',
        branchManagers,
        adminPositionNodes
      );
      bmNode.subtitle = `${branchManagers.length} Employee${branchManagers.length > 1 ? 's' : ''} · شؤون المكتب الإدارية`;
      bmNode.metadata.reports_to = 'Office Administration';
      bmNode.metadata.reports_to_ar = 'إدارة شؤون المكتب';

      // Consolidated Office Node: "مكتب واحد (بدون اسم المكتب) يتبع لقسم الكردت"
      // Contains both Branch Manager (Admin) and Credit Coordinator (Credit/Field) inside the Office
      const totalOfficeEmps = branchManagers.length + adminStaff.length + effectiveCoordinators.length + loSupervisors.length + loanOfficers.length;
      const singleOfficeNode = {
        id: 'credit-single-office',
        type: 'offices',
        title: 'Office',
        title_ar: 'مكتب',
        subtitle: `${deptBranches.length || branches.length} Branches / فروع`,
        department_id: dept.id,
        department_name: dept.name_en || dept.name,
        manager_location_status: mgrLocation,
        employee_count: totalOfficeEmps,
        metadata: {
          offices_count: deptBranches.length || branches.length,
          manager_location_status: mgrLocation
        },
        children: [bmNode, coordNode]
      };

      departmentNodes.push({
        id: `dept-${dept.id}`,
        type: 'department',
        title: dept.name_en || dept.name,
        title_ar: dept.name_ar || dept.name,
        subtitle: `HOD: ${hodName} (${hodTitle})`,
        department_id: dept.id,
        department_name: dept.name_en || dept.name,
        manager_location_status: mgrLocation,
        employee_count: deptEmps.filter(e => !e.is_lebanon).length,
        metadata: {
          code: dept.code || `DEPT-${dept.id}`,
          manager_name: hodNameAr,
          manager_name_en: hodNameEn,
          hod_name: hodNameAr,
          hod_name_en: hodNameEn,
          hod_title: hodTitle,
          hod_badge: hodBadge,
          mg_id: responsibleMg?.id || 'gm-1',
          mg_name: responsibleMg?.mg_name_en || '',
          mg_name_ar: responsibleMg?.mg_name_ar || '',
          mg_badge: responsibleMg?.badge_no || '',
          manager_location_status: mgrLocation,
          offices_count: deptBranches.length,
          employees: deptEmps.filter(e => !e.is_lebanon && e.id !== hodEmp?.id).map(e => ({
            id: e.id,
            name: e.full_name_ar || e.name || e.full_name_en || 'Employee',
            name_ar: e.full_name_ar || e.name || '',
            name_en: e.full_name_en || e.name_en || '',
            badge_no: e.badge_no || '',
            position: e.position_ar || e.position_en || e.job_title || '',
            branch: e.branch || e.location_ar || ''
          }))
        },
        children: [...hqPositionNodes, singleOfficeNode]
      });
    }
  }

  // Order departmentNodes cleanly grouped by their responsible General Manager (so connector lines never cross!)
  const mgOrderMap = new Map();
  parsedMgs.forEach((mg, idx) => mgOrderMap.set(mg.id, idx));
  departmentNodes.sort((a, b) => {
    const orderA = mgOrderMap.has(a.metadata?.mg_id) ? mgOrderMap.get(a.metadata.mg_id) : 999;
    const orderB = mgOrderMap.has(b.metadata?.mg_id) ? mgOrderMap.get(b.metadata.mg_id) : 999;
    if (orderA !== orderB) return orderA - orderB;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });

  // Root Node: General Managers (المدراء العامون) dynamically loaded from `general_managers` table
  const coManagers = parsedMgs.length > 0
    ? parsedMgs.map(mg => {
        const myDepts = departmentNodes.filter(d => d.metadata?.mg_id === mg.id);
        const myEmpCount = myDepts.reduce((sum, d) => sum + (d.employee_count || 0), 0);
        return {
          id: mg.id,
          type: 'top_management',
          title: mg.mg_name_en,
          title_ar: mg.mg_name_ar,
          subtitle: `${mg.mg_position_en} • ${mg.badge_no}`,
          subtitle_ar: `${mg.mg_position_ar} • ${mg.badge_no}`,
          employee_count: myEmpCount,
          metadata: {
            badge_no: mg.badge_no,
            mg_position: mg.mg_position_en,
            mg_position_ar: mg.mg_position_ar,
            departments_count: myDepts.length,
            departments: myDepts.map(d => d.title)
          },
          children: []
        };
      })
    : [
        {
          id: 'gm-1',
          type: 'top_management',
          title: 'General Manager',
          title_ar: 'المدير العام',
          subtitle: 'Executive Leadership (VITAS Iraq)',
          employee_count: employees.length,
          children: []
        },
        {
          id: 'gm-2',
          type: 'top_management',
          title: 'General Manager',
          title_ar: 'المدير العام',
          subtitle: 'Executive Leadership (VITAS Iraq)',
          employee_count: employees.length,
          children: []
        }
      ];

  const rootNode = {
    id: 'general-managers',
    type: 'top_management',
    title: 'General Managers',
    title_ar: 'المدراء العامون',
    subtitle: 'Executive Leadership (VITAS Iraq)',
    employee_count: employees.length,
    co_managers: coManagers,
    children: departmentNodes
  };

  const activeEmpsCount = employees.filter(e => String(e.status).toLowerCase() === 'active').length;

  return {
    root: rootNode,
    issues,
    metrics: {
      totalDepartments: departments.length,
      totalOffices: branches.length,
      totalPositions: positions.length,
      totalEmployees: employees.length,
      activeEmployees: activeEmpsCount
    },
    generatedAt: new Date().toISOString()
  };
}
