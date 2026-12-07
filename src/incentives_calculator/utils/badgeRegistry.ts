import { EmployeeRole } from '../types/incentives';

interface BadgeInfo {
  badgeNo: string;
  position?: string;
  branch?: string;
}

const KNOWN_LO_BADGES: Array<[string, BadgeInfo]> = [
  ['ahmad hatrosh muhammad', { badgeNo: 'v100', branch: 'Basra' }],
  ['ahmed abdul hussain mathkor', { badgeNo: 'v101', branch: 'Basra' }],
  ['ali abdul khaliq yousif', { badgeNo: 'v102', branch: 'Basra' }],
  ['ali abdul zahra jasim', { badgeNo: 'v103', branch: 'Basra' }],
  ['ameer mansour thamer', { badgeNo: 'v104', branch: 'Basra' }],
  ['abbas dhaif hasan', { badgeNo: 'v105', branch: 'Dewaniya' }],
  ['adil mohammed ali wdai', { badgeNo: 'v106', branch: 'Dewaniya' }],
  ['atheer abbas kadhem', { badgeNo: 'v107', branch: 'Dewaniya' }],
  ['lamyaa salim neghaish', { badgeNo: 'v108', branch: 'Dewaniya' }],
  ['muhammed ibrahim muhammed', { badgeNo: 'v109', branch: 'Dewaniya' }],
  ['qasim abdul redha anteshon', { badgeNo: 'v110', branch: 'Dewaniya' }],
  ['sufian abed salman', { badgeNo: 'v112', branch: 'Dewaniya' }],
  ['zainab razaq ekraim', { badgeNo: 'v113', branch: 'Dewaniya' }],
  ['abbas hassan shaalan', { badgeNo: 'v114', branch: 'Dewaniya' }],
  ['zain al abdien mahdi mahlol', { badgeNo: 'v115', branch: 'Dewaniya' }],
  ['abass abdul ameer kareem', { badgeNo: 'v116', branch: 'Hashimiyah' }],
  ['anees obaid merhij', { badgeNo: 'v117', branch: 'Hashimiyah' }],
  ['hussain taleb obbes', { badgeNo: 'v118', branch: 'Hashimiyah' }],
  ['kadhum jawad abdulkadhum', { badgeNo: 'v119', branch: 'Hashimiyah' }],
  ['salah mahdi hashim', { badgeNo: 'v120', branch: 'Hashimiyah' }],
  ['salah salam hosny', { badgeNo: 'v121', branch: 'Hashimiyah' }],
  ['ali jawad jaber', { badgeNo: 'v122', branch: 'Hashimiyah' }],
  ['muhammad sadiq jaafar', { badgeNo: 'v123', branch: 'Hashimiyah' }],
  ['ahmad saadi taha', { badgeNo: 'v124', branch: 'Hilla' }],
  ['ali hassan muhy', { badgeNo: 'v125', branch: 'Hilla' }],
  ['ali talib hameed', { badgeNo: 'v126', branch: 'Hilla' }],
  ['bahaa sabah manthor', { badgeNo: 'v127', branch: 'Hilla' }],
  ['dergham abdulridha muhammed', { badgeNo: 'v128', branch: 'Hilla' }],
  ['dergham abdul reda muhammed', { badgeNo: 'v128', branch: 'Hilla' }],
  ['dhyaa ahmed mohamoud', { badgeNo: 'v129', branch: 'Hilla' }],
  ['hayder hassuin ali husain', { badgeNo: 'v130', branch: 'Hilla' }],
  ['khalil kizar salih', { badgeNo: 'v131', branch: 'Hilla' }],
  ['maithem muwafaq mohammed', { badgeNo: 'v132', branch: 'Hilla' }],
  ['muhammed ghasan ali', { badgeNo: 'v133', branch: 'Hilla' }],
  ['reyam kalid khairy', { badgeNo: 'v134', branch: 'Hilla' }],
  ['saif hmood mahdi', { badgeNo: 'v135', branch: 'Hilla' }],
  ['zaid hadi isa', { badgeNo: 'v136', branch: 'Hilla' }],
  ['zeina isa musa', { badgeNo: 'v137', branch: 'Hilla' }],
  ['abdul raheem salam abdul raheem', { badgeNo: 'v138', branch: 'Hilla' }],
  ['muhammed moaid kadhum', { badgeNo: 'v139', branch: 'Hilla' }],
  ['muhammad moaid kadhum', { badgeNo: 'v139', branch: 'Hilla' }],
  ['hussain aad muhsin', { badgeNo: 'v140', branch: 'Hilla' }],
  ['ahmad shaalan fidhala', { badgeNo: 'v141', branch: 'Hilla' }],
  ['ahmad shaalan fidhala shaalan fidhala', { badgeNo: 'v141', branch: 'Hilla' }],
  ['muhammed ali muhi', { badgeNo: 'v142', branch: 'Hilla' }],
  ['muhammad ali muhi', { badgeNo: 'v142', branch: 'Hilla' }],
  ['fadhil shaker muhammed', { badgeNo: 'v143', branch: 'Hindiyah' }],
  ['safaa hussain hejil', { badgeNo: 'v144', branch: 'Hindiyah' }],
  ['safaa hussain haijal', { badgeNo: 'v144', branch: 'Hindiyah' }],
  ['yousif abdul ellah sami', { badgeNo: 'v145', branch: 'Hindiyah' }],
  ['arshad jassim muhammad', { badgeNo: 'v146', branch: 'Hindiyah' }],
  ['arshad jasim muhammad', { badgeNo: 'v146', branch: 'Hindiyah' }],
  ['samer ibrahim abed', { badgeNo: 'v147', branch: 'Hindiyah' }],
  ['ali hussam ali', { badgeNo: 'v148', branch: 'Karbala' }],
  ['ammar ali hassan', { badgeNo: 'v149', branch: 'Karbala' }],
  ['dhiyaa nafaa hameed', { badgeNo: 'v150', branch: 'Karbala' }],
  ['muhammed fadhal farhan', { badgeNo: 'v151', branch: 'Karbala' }],
  ['muhammed hussain hussain', { badgeNo: 'v152', branch: 'Karbala' }],
  ['muhasin shatnan fahad', { badgeNo: 'v153', branch: 'Karbala' }],
  ['mustafa qasim hameed', { badgeNo: 'v154', branch: 'Karbala' }],
  ['nadya sultan kareem', { badgeNo: 'v155', branch: 'Karbala' }],
  ['noor basim abdulameer', { badgeNo: 'v156', branch: 'Karbala' }],
  ['ridha salim abdul wahid', { badgeNo: 'v157', branch: 'Karbala' }],
  ['sajad abdul-ilah khorsheed', { badgeNo: 'v158', branch: 'Karbala' }],
  ['abdulmuhsin mansour jabir', { badgeNo: 'v159', branch: 'Kut' }],
  ['ali hassan ali', { badgeNo: 'v160', branch: 'Kut' }],
  ['khalid khudhair abass', { badgeNo: 'v161', branch: 'Kut' }],
  ['manar ali hussain', { badgeNo: 'v162', branch: 'Kut' }],
  ['muhammad hussain ali khudair', { badgeNo: 'v163', branch: 'Kut' }],
  ['qasim mihbas ashosh', { badgeNo: 'v164', branch: 'Kut' }],
  ['rawad dakil abdul mahdi', { badgeNo: 'v165', branch: 'Kut' }],
  ['saad kareem rashid', { badgeNo: 'v166', branch: 'Kut' }],
  ['yahya majeed jabbori', { badgeNo: 'v167', branch: 'Kut' }],
  ['tho al foqar akram ali', { badgeNo: 'v168', branch: 'Kut' }],
  ['tho al fiqar razaq egtheeth', { badgeNo: 'v169', branch: 'Kut' }],
  ['ahmed saad kadhum', { badgeNo: 'v170', branch: 'Mansour' }],
  ['ahmed sahib hasan', { badgeNo: 'v171', branch: 'Mansour' }],
  ['ali yousif hussain', { badgeNo: 'v172', branch: 'Mansour' }],
  ['ammar abdul wahab salah', { badgeNo: 'v173', branch: 'Mansour' }],
  ['najdy hussain najdy', { badgeNo: 'v174', branch: 'Mansour' }],
  ['nuha ibrahim essa', { badgeNo: 'v175', branch: 'Mansour' }],
  ['omar baker khalaf', { badgeNo: 'v176', branch: 'Mansour' }],
  ['omar bakar khalaf', { badgeNo: 'v176', branch: 'Mansour' }],
  ['shaymaa abdul jabar nusaif', { badgeNo: 'v177', branch: 'Mansour' }],
  ['usama najem abdullah', { badgeNo: 'v178', branch: 'Mansour' }],
  ['waleed khalid ismaeel', { badgeNo: 'v179', branch: 'Mansour' }],
  ['atheer raheem khasaf', { badgeNo: 'v180', branch: 'Mudaina' }],
  ['hamza hazim mutar', { badgeNo: 'v181', branch: 'Mudaina' }],
  ['hayder abdulla matrood', { badgeNo: 'v182', branch: 'Mudaina' }],
  ['muhammad kareem salih', { badgeNo: 'v183', branch: 'Mudaina' }],
  ['muslim raji jasim', { badgeNo: 'v184', branch: 'Mudaina' }],
  ['usama barhi haroon', { badgeNo: 'v185', branch: 'Mudaina' }],
  ['ahmed saleh mahdi', { badgeNo: 'v186', branch: 'Najaf' }],
  ['amir ali muhammad', { badgeNo: 'v187', branch: 'Najaf' }],
  ['ammar sahib abd hussain', { badgeNo: 'v188', branch: 'Najaf' }],
  ['hadi kareem hussain', { badgeNo: 'v189', branch: 'Najaf' }],
  ['karar kudhair kadhum', { badgeNo: 'v190', branch: 'Najaf' }],
  ['maithem ameen saeed', { badgeNo: 'v191', branch: 'Najaf' }],
  ['saed hamad moteb', { badgeNo: 'v192', branch: 'Najaf' }],
  ['saeed hamad moteb', { badgeNo: 'v192', branch: 'Najaf' }],
  ['wafaa mohammad hassan', { badgeNo: 'v193', branch: 'Najaf' }],
  ['zaid jiwad muhammed', { badgeNo: 'v194', branch: 'Najaf' }],
  ['zain elabdeen hayder abed ali', { badgeNo: 'v195', branch: 'Najaf' }],
  ['zain al abdien hayder abed ali', { badgeNo: 'v195', branch: 'Najaf' }],
  ['zain elabdeen ali abdul zahra', { badgeNo: 'v196', branch: 'Najaf' }],
  ['zain al abdien ali abdul zahra', { badgeNo: 'v196', branch: 'Najaf' }],
  ['ahmed muhammed radad', { badgeNo: 'v197', branch: 'Nasriya' }],
  ['azhar jasim hason', { badgeNo: 'v198', branch: 'Nasriya' }],
  ['hussain ali khudhair', { badgeNo: 'v199', branch: 'Nasriya' }],
  ['muhammed fadhil roomi', { badgeNo: 'v200', branch: 'Nasriya' }],
  ['muhannad kudhair abass', { badgeNo: 'v201', branch: 'Nasriya' }],
  ['razaq gassid badir', { badgeNo: 'v202', branch: 'Nasriya' }],
  ['zainab thuaban jameel', { badgeNo: 'v203', branch: 'Nasriya' }],
  ['zakariya yehya jihad', { badgeNo: 'v204', branch: 'Nasriya' }],
  ['rami husam qndeel', { badgeNo: 'v205', branch: 'Nasriya' }],
  ['rami husam qindeel', { badgeNo: 'v205', branch: 'Nasriya' }],
  ['ahmed foad rasheed', { badgeNo: 'v206', branch: 'Sulymaniya' }],
  ['akar arshad muhammad', { badgeNo: 'v207', branch: 'Sulymaniya' }],
  ['arman hussain hama', { badgeNo: 'v208', branch: 'Sulymaniya' }],
  ['ranj shihab abdul rahman', { badgeNo: 'v209', branch: 'Sulymaniya' }],
  ['faez abid alak ghali', { badgeNo: 'v210', branch: 'Wehda' }],
  ['fatima salman zair', { badgeNo: 'v211', branch: 'Wehda' }],
  ['hassan hadi hamza', { badgeNo: 'v212', branch: 'Wehda' }],
  ['hayder amir kadhum', { badgeNo: 'v213', branch: 'Wehda' }],
  ['hussain ali abdul wahid', { badgeNo: 'v214', branch: 'Wehda' }],
  ['hussam sabah ghadab', { badgeNo: 'v215', branch: 'Wehda' }],
  ['loai usama farooq', { badgeNo: 'v216', branch: 'Wehda' }],
  ['mohammed nasir tarish', { badgeNo: 'v217', branch: 'Wehda' }],
  ['shaymaa yhya abdulrahman', { badgeNo: 'v218', branch: 'Wehda' }],
  ['shaymaa yehya abdul rahman', { badgeNo: 'v218', branch: 'Wehda' }],
  ['khlood khalid talib', { badgeNo: 'v219', branch: 'Wehda' }],
  ['kiloud kalid talib', { badgeNo: 'v219', branch: 'Wehda' }],
  ['uday shakir rissan', { badgeNo: 'v220', branch: 'Wehda' }],
  ['sajad kadhum abed oun', { badgeNo: 'v246', branch: 'Hashimiyah' }],
  ['muhammed sadiq abdul wahab', { badgeNo: 'v247', branch: 'Hashimiyah' }],
  ['karar ali abdul kadhum', { badgeNo: 'v248', branch: 'Hilla-Musaib' }],
  ['mustafa kifah mahdi', { badgeNo: 'v249', branch: 'Hilla-Musaib' }],
  ['baneen nabil muslim', { badgeNo: 'v250', branch: 'Karbala' }],
  ['karrar ali hashim', { badgeNo: 'v251', branch: 'Karbala' }],
  ['hassan mijhwal farih', { badgeNo: 'v252', branch: 'Mudaina' }],
  ['hassanein yehya abdul nabi', { badgeNo: 'v253', branch: 'Mudaina' }],
  ['hayder alaa sadiq', { badgeNo: 'v254', branch: 'Nasriya' }],
  ['yaqeen medhat abdul raheem', { badgeNo: 'v255', branch: 'Nasriya' }],
  ['mustafa haitham mohsen ali', { badgeNo: 'v256', branch: 'Nasriya' }],
];

const KNOWN_LOS_BADGES: Array<[string, BadgeInfo]> = [
  ['yais khdhir dikhi', { badgeNo: 'v221', branch: 'Hindiyah' }],
  ['methaq abdul amir jasim', { badgeNo: 'v222', branch: 'Mudaina' }],
  ['amer ahmed abdulwahid', { badgeNo: 'v223', branch: 'Dewaniya' }],
  ['hayder hussein obayes', { badgeNo: 'v224', branch: 'Hashimiyah' }],
  ['adel abdul ameer farhood', { badgeNo: 'v225', branch: 'Nasriya' }],
  ['muhammed abdul sadaa esa', { badgeNo: 'v226', branch: 'Karbala' }],
  ['muhammad qahtan mindeel', { badgeNo: 'v227', branch: 'Hilla' }],
  ['hassanein kadhum abid', { badgeNo: 'v228', branch: 'Hilla' }],
  ['mohammed morshid kadhum', { badgeNo: 'v229', branch: 'Mansour' }],
  ['ali salman ali', { badgeNo: 'v230', branch: 'Wehda' }],
  ['hasan razaq sebah', { badgeNo: 'v231', branch: 'Kut' }],
  ['ali mehdi dawood', { badgeNo: 'v232', branch: 'Wehda' }],
  ['azhar hassan hussain', { badgeNo: 'v233', branch: 'Najaf' }],
  ['abbas razak abdul razak', { badgeNo: 'v234', branch: 'Najaf' }],
  ['ahmed hilla abdul kareem', { badgeNo: 'v235', branch: 'Najaf' }],
  ['jaafer muneer haleem', { badgeNo: 'v236', branch: 'Basra' }],
  ['ali kadhum wshah', { badgeNo: 'v237', branch: 'Basra' }],
  ['ali manji', { badgeNo: 'v238', branch: 'Karbala' }],
  ['ali kareem hadhil', { badgeNo: 'v239', branch: 'Kut' }],
  ['hussein taher fezaa', { badgeNo: 'v240', branch: 'Mansour' }],
  ['hussam taher faza', { badgeNo: 'v240', branch: 'Mansour' }],
  ['ahmed hadi mohammed', { badgeNo: 'v241', branch: 'Nasriya' }],
  ['dhyaa jabar hameed', { badgeNo: 'v242', branch: 'Hashimiyah' }],
  ['khalid musa jumaa', { badgeNo: 'v243', branch: 'Nasriya' }],
  ['khalid mousa jumaa', { badgeNo: 'v243', branch: 'Nasriya' }],
  ['azad kareem muhammed', { badgeNo: 'v244', branch: 'Sulymaniya' }],
  ['azad kareem mohammed', { badgeNo: 'v244', branch: 'Sulymaniya' }],
  ['rashad hadi lafta', { badgeNo: 'v245', branch: 'Dewaniya' }],
  ['ali manji oufi', { badgeNo: 'v238', branch: 'Karbala' }],
  ['mohammed abdul sadaa issa', { badgeNo: 'v226', branch: 'Karbala' }],
  ['yas khedhair dikhil', { badgeNo: 'v221', branch: 'Hindiyah' }],
  ['abass razaq abdulrazak', { badgeNo: 'v234', branch: 'Najaf' }],
  ['azhar hassan hussien', { badgeNo: 'v233', branch: 'Najaf' }],
  ['mohammed mourshid kadhim', { badgeNo: 'v229', branch: 'Mansour' }],
];

const KNOWN_CO_NAMES = new Set<string>([
  'adel abdul ameer farhod',
  'adel abdul ameer farhood',
  'hayder hashim mohammed',
  'hayder nizar ahmed',
  'ezat shamkhy jaber',
  'alaa kamil qassim',
  'adel hatef',
  'ammar jawad hasan',
  'mustafa sabeeh hadi',
]);

const KNOWN_SUPPORT_NAMES = new Set<string>([
  'ali aziz neama',
  'bilal kadhum shaker',
  'hussain zamil mushrif',
  'kareem hussain zakee',
  'zaid abdul kareem mousa',
  'humam jameel kanao',
  'humam jameel kanaw',
  'hayder talib hashim',
  'muhammad asaad abdul emam',
  'muhanned lewaa naji',
  'mohanned lewaa naji',
  'sajad abdul hussain abdul raheem',
  'saadon jalawe natheef',
  'saadoon jilawy nathif',
  'saif salam hashim',
  'robak faaek ali',
  'rupak faeq ali',
  'qais talib abid',
  'muhannad sahib saaed',
]);

const LO_BADGE_MAP = new Map<string, BadgeInfo>(KNOWN_LO_BADGES);
const LOS_BADGE_MAP = new Map<string, BadgeInfo>(KNOWN_LOS_BADGES);

export function normalizeNameKey(raw: string): string {
  return raw
    .replace(/^zz\s+(los|collection|legal)\s+/i, '')
    .replace(/^quit\s+/i, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function cleanDisplayName(raw: string): string {
  return raw
    .replace(/^ZZ\s+LOS\s+/i, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isDriverOrSlcValue(raw: string): boolean {
  const cleaned = (raw || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[_/\\|,&+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  return (
    /\b(drivers?\d*|slc\d*|s\.?\s*l\.?\s*c)\b/i.test(cleaned) ||
    /(^|\s)(سائق|سائقين|السائق|السائقين)(\s|$)/.test(cleaned)
  );
}

export function normalizeBranchName(raw: string): string {
  const trimmed = (raw || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  if (!trimmed || trimmed === '#N/A' || trimmed === '-') return 'Other';
  const lower = trimmed.toLowerCase();
  const canonicalMap: Record<string, string> = {
    nasriya: 'Nasriya',
    nasiriyah: 'Nasriya',
    nasiriya: 'Nasriya',
    basra: 'Basra',
    dewaniya: 'Dewaniya',
    diwaniya: 'Dewaniya',
    diwaniyah: 'Dewaniya',
    hashimiyah: 'Hashimiyah',
    hashimiya: 'Hashimiyah',
    hilla: 'Hilla',
    hillah: 'Hilla',
    'hilla-musaib': 'Hilla-Musaib',
    'hilla-musayab': 'Hilla-Musayab',
    hindiyah: 'Hindiyah',
    hindiya: 'Hindiyah',
    karbala: 'Karbala',
    kut: 'Kut',
    mansour: 'Mansour',
    mudaina: 'Mudaina',
    mudayna: 'Mudaina',
    najaf: 'Najaf',
    sulymaniya: 'Sulymaniya',
    sulaymaniya: 'Sulymaniya',
    sulaymaniyah: 'Sulymaniya',
    sulaimaniya: 'Sulymaniya',
    wehda: 'Wehda',
    erbil: 'Erbil',
    semawa: 'Semawa',
    samawa: 'Semawa',
    'main office': 'Main Office',
  };
  if (canonicalMap[lower]) return canonicalMap[lower];

  // Normalize "OfficeName-Work Location" spacing cleanly while preserving work location
  const hyphenMatch = /^(.+?)\s*[-–—]\s*(.+)$/.exec(trimmed);
  if (hyphenMatch) {
    const left = hyphenMatch[1].trim();
    const right = hyphenMatch[2].trim();
    const normLeft = canonicalMap[left.toLowerCase()] || (left.charAt(0).toUpperCase() + left.slice(1));
    const normRight = right.charAt(0).toUpperCase() + right.slice(1);
    return `${normLeft}-${normRight}`;
  }

  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Extracts the parent organization office from branch names formatted as
 * "OfficeName-Work Location" (e.g., "Hilla-Musayab" -> "Hilla").
 */
export function extractParentOfficeName(rawBranch: string): string {
  const normalized = normalizeBranchName(rawBranch);
  if (!normalized || normalized === 'Other' || normalized === 'Main Office') {
    return normalized || 'Other';
  }

  // Handle "Al-OfficeName..." prefixes safely before splitting work location
  const withoutAlPrefix = normalized.replace(/^(al|el)\s*[-–—]\s*/i, '');
  const parts = withoutAlPrefix.split(/\s*[-–—]\s*/);
  const parentPart = (parts[0] || '').trim();
  if (!parentPart) return normalized;

  return normalizeBranchName(parentPart);
}

export function classifyFinalIncentiveRole(
  rawName: string,
  branch: string,
  transportationUsd: number,
  transportationIqd: number,
  inPostLoSection: boolean,
  explicitRoleOrPosition?: string,
  proposalIncentiveIqd = 0,
  proposalIncentiveUsd = 0
): EmployeeRole {
  // Always match primarily by normalized Employee Name (ignoring Badge No & Position title)
  const key = normalizeNameKey(rawName);
  const parentBranch = extractParentOfficeName(branch);

  // 1. Known Collection & Support staff by Employee Name
  if (
    /^zz\s+(collection|legal)\s+/i.test(rawName.trim()) ||
    KNOWN_SUPPORT_NAMES.has(key)
  ) {
    return 'SUPPORT';
  }

  // 2. Known Credit Coordinators (CO) by Employee Name
  if (KNOWN_CO_NAMES.has(key)) {
    return 'CO';
  }

  // 3. Known LOS Supervisors by Employee Name (0 transportation)
  if (
    (/^zz\s+los\s+/i.test(rawName.trim()) || LOS_BADGE_MAP.has(key)) &&
    transportationIqd === 0 &&
    transportationUsd === 0
  ) {
    return 'LOS';
  }

  // 4. Known Loan Officers (LO) by Employee Name
  if (LO_BADGE_MAP.has(key)) {
    return 'LO';
  }

  // 5. Branch-level structural rules & newly hired onboarding LOs
  if (parentBranch === 'Main Office') {
    return 'SUPPORT';
  }

  if (
    transportationIqd === 0 &&
    transportationUsd === 0 &&
    (proposalIncentiveIqd === 180000 ||
      (proposalIncentiveUsd === 118 &&
        proposalIncentiveIqd >= 175000 &&
        proposalIncentiveIqd <= 185000))
  ) {
    return 'LO';
  }

  // 6. Structural fallback for unrecognized names in the trailing non-LO block
  if (inPostLoSection) {
    if (
      transportationIqd > 0 ||
      transportationUsd > 0 ||
      parentBranch === 'Erbil' ||
      parentBranch === 'Main Office'
    ) {
      return 'SUPPORT';
    }
    return 'LOS';
  }

  // 7. Last-resort fallback only if name and structure are unrecognized
  const exp = (explicitRoleOrPosition || '').trim().toLowerCase();
  if (exp) {
    if (exp.includes('los') || exp.includes('supervisor') || exp.includes('senior')) {
      return 'LOS';
    }
    if (exp === 'co' || exp.includes('coordinator') || exp.includes('credit')) {
      return 'CO';
    }
    if (exp.includes('collection') || exp.includes('support') || exp.includes('legal')) {
      return 'SUPPORT';
    }
  }

  return 'LO';
}

export function isKnownFinalIncentiveEmployee(rawName: string): EmployeeRole | null {
  const key = normalizeNameKey(rawName);
  if (/^zz\s+(collection|legal)\s+/i.test(rawName.trim()) || KNOWN_SUPPORT_NAMES.has(key)) {
    return 'SUPPORT';
  }
  if (KNOWN_CO_NAMES.has(key)) {
    return 'CO';
  }
  if (/^zz\s+los\s+/i.test(rawName.trim()) || LOS_BADGE_MAP.has(key)) {
    return 'LOS';
  }
  if (LO_BADGE_MAP.has(key)) {
    return 'LO';
  }
  return null;
}

export function lookupBadgeNo(
  name: string,
  role: EmployeeRole,
  usedBadges: Set<string>,
  fallbackCounter: { nextLo: number; nextLos: number }
): string {
  const key = normalizeNameKey(name);
  const map = role === 'LOS' ? LOS_BADGE_MAP : LO_BADGE_MAP;
  const hit = map.get(key);
  if (hit && !usedBadges.has(hit.badgeNo)) {
    usedBadges.add(hit.badgeNo);
    return hit.badgeNo;
  }

  let candidateNum = role === 'LOS' ? fallbackCounter.nextLos : fallbackCounter.nextLo;
  while (usedBadges.has(`v${candidateNum}`)) {
    candidateNum++;
  }
  const badge = `v${candidateNum}`;
  usedBadges.add(badge);
  if (role === 'LOS') {
    fallbackCounter.nextLos = candidateNum + 1;
  } else {
    fallbackCounter.nextLo = candidateNum + 1;
  }
  return badge;
}

export function getNextAvailableBadge(existingRows: Array<{ badgeNo: string }>): string {
  let maxNum = 256;
  for (const r of existingRows) {
    const m = /^v(\d+)$/i.exec((r.badgeNo || '').trim());
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `v${maxNum + 1}`;
}

export function normalizeBadgeKey(raw: string): string {
  return (raw || '')
    .replace(/\u00a0/g, ' ')
    .trim()
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function allocateNextSequentialBadge(
  usedBadges: Set<string>,
  counter: { next: number }
): string {
  const usedLower = new Set(
    Array.from(usedBadges).map((b) => normalizeBadgeKey(b))
  );
  while (usedLower.has(`v${counter.next}`)) {
    counter.next++;
  }
  const badge = `v${counter.next}`;
  counter.next++;
  usedBadges.add(badge);
  return badge;
}

export function normalizeArabicNameKey(raw: string): string {
  return (raw || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const ARABIC_TO_KNOWN_BADGE: Record<string, string> = {
  [normalizeArabicNameKey('احمد عبد الحسين مذكور')]: 'v101',
  [normalizeArabicNameKey('علي كاظم وشاح')]: 'v237',
  [normalizeArabicNameKey('محمد ابراهيم محمد')]: 'v109',
  [normalizeArabicNameKey('لمياء سالم نغيش')]: 'v108',
  [normalizeArabicNameKey('قاسم عبد الرضا انتيشون')]: 'v110',
  [normalizeArabicNameKey('عادل محمد علي وداي')]: 'v106',
  [normalizeArabicNameKey('زين العابدين مهدي محلول')]: 'v115',
  [normalizeArabicNameKey('ريام خالد خيري')]: 'v134',
  [normalizeArabicNameKey('محمد قحطان منديل')]: 'v227',
  [normalizeArabicNameKey('علي طالب حميد')]: 'v126',
  [normalizeArabicNameKey('زينه عيسى موسى')]: 'v137',
  [normalizeArabicNameKey('فائز عبد علك')]: 'v210',
  [normalizeArabicNameKey('فاضل شاكر محمد')]: 'v143',
  [normalizeArabicNameKey('صفاء حسين هيجل')]: 'v144',
  [normalizeArabicNameKey('حسين علي عبد الواحد')]: 'v214',
  [normalizeArabicNameKey('فاطمه سلمان زاير')]: 'v211',
  [normalizeArabicNameKey('حسام صباح غضب')]: 'v215',
  [normalizeArabicNameKey('علي سلمان علي')]: 'v230',
  [normalizeArabicNameKey('علي مهدي داود')]: 'v232',
  [normalizeArabicNameKey('احمد هادي محمد')]: 'v241',
  [normalizeArabicNameKey('ازهار حسن حسين')]: 'v233',
  [normalizeArabicNameKey('سعيد حمد متعب')]: 'v192',
  [normalizeArabicNameKey('محسن شطنان فهد')]: 'v153',
  [normalizeArabicNameKey('نادية سلطان كريم')]: 'v155',
  [normalizeArabicNameKey('عمار علي حسن')]: 'v149',
  [normalizeArabicNameKey('علي حسام علي')]: 'v148',
  [normalizeArabicNameKey('نور باسم عبد الامير')]: 'v156',
  [normalizeArabicNameKey('سجاد عبدالاله خورشيد')]: 'v158',
  [normalizeArabicNameKey('كاظم جواد كاظم')]: 'v119',
  [normalizeArabicNameKey('كرار خضير كاظم')]: 'v190',
  [normalizeArabicNameKey('حسين علي خضير')]: 'v199',
  [normalizeArabicNameKey('شيماء عبد الجبار نصيف')]: 'v177',
  [normalizeArabicNameKey('اثير رحيم خصاف')]: 'v180',
  [normalizeArabicNameKey('حمزه حازم مطر العطوان')]: 'v181',
  [normalizeArabicNameKey('محمد مرشد كاظم')]: 'v229',
  [normalizeArabicNameKey('احمد صاحب حسن')]: 'v171',
  [normalizeArabicNameKey('اسامة نجم عبدالله')]: 'v178',
  [normalizeArabicNameKey('ضياء نافع حميد')]: 'v150',
  [normalizeArabicNameKey('علي حسن علي')]: 'v160',
  [normalizeArabicNameKey('حسن رزاق صباح')]: 'v231',
  [normalizeArabicNameKey('ياس خضير دخل')]: 'v221',
  [normalizeArabicNameKey('رضا سالم عبد الواحد')]: 'v157',
  [normalizeArabicNameKey('محمد عبد الساده عيسى')]: 'v226',
};

export function lookupLoanPaymentBadge(
  clientName: string,
  assignedByName: Map<string, string>,
  usedBadges: Set<string>,
  counter: { next: number }
): string {
  const key = normalizeArabicNameKey(clientName);
  if (key && assignedByName.has(key)) {
    return assignedByName.get(key)!;
  }

  const known = key ? ARABIC_TO_KNOWN_BADGE[key] : undefined;
  if (known && !usedBadges.has(known)) {
    usedBadges.add(known);
    if (key) assignedByName.set(key, known);
    return known;
  }

  while (usedBadges.has(`v${counter.next}`)) {
    counter.next++;
  }
  const badge = `v${counter.next}`;
  counter.next++;
  usedBadges.add(badge);
  if (key) assignedByName.set(key, badge);
  return badge;
}
