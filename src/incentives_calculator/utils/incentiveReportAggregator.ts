import {
  BranchDistributionItem,
  BranchTargetItem,
  EmployeeRole,
  IncentiveReportData,
  IncentiveRow,
  RoleBreakdownItem,
} from '../types/incentives';
import { extractParentOfficeName } from './badgeRegistry';

import { AppLang } from './i18n';

const ROLE_META: Array<{ role: EmployeeRole; arLabel: string; enLabel: string }> = [
  {
    role: 'LO',
    arLabel: 'مسؤولو القروض (Loan Officers - LO)',
    enLabel: 'Loan Officers (LO)',
  },
  {
    role: 'LOS',
    arLabel: 'مشرفو مسؤولي القروض (Loan Officer Supervisors - LOS)',
    enLabel: 'Loan Officer Supervisors (LOS)',
  },
  {
    role: 'CO',
    arLabel: 'منسقو الائتمان (Credit Coordinators - CO)',
    enLabel: 'Credit Coordinators (CO)',
  },
  {
    role: 'SUPPORT',
    arLabel: 'موظفو التحصيل والكادر المساند (Collection & Support Staff)',
    enLabel: 'Collection & Support Staff',
  },
];

export function buildIncentiveReport(
  rows: IncentiveRow[],
  targetAchieverMetric: 'bonus' | 'incentive' = 'bonus',
  lang: AppLang = 'ar',
  branchTargetOverrides?: Record<string, boolean>
): IncentiveReportData {
  let totalIncentivesIqd = 0;
  let totalTransportationIqd = 0;
  let totalBonusIqd = 0;

  for (const r of rows) {
    totalIncentivesIqd += r.proposalIncentiveIqd;
    totalTransportationIqd += r.transportationIqd;
    totalBonusIqd += r.bonusIqd;
  }
  const grandTotalIqd =
    totalIncentivesIqd + totalTransportationIqd + totalBonusIqd;

  // Section 1: Role Breakdown
  const roleBreakdown: RoleBreakdownItem[] = ROLE_META.map(({ role, arLabel, enLabel }) => {
    const label = lang === 'en' ? enLabel : arLabel;
    const group = rows.filter((r) => r.role === role);
    const incentiveIqd = group.reduce((s, r) => s + r.proposalIncentiveIqd, 0);
    const transportationIqd = group.reduce((s, r) => s + r.transportationIqd, 0);
    const bonusIqd = group.reduce((s, r) => s + r.bonusIqd, 0);
    const totalIqd = incentiveIqd + transportationIqd + bonusIqd;
    return {
      role,
      label,
      count: group.length,
      incentiveIqd,
      transportationIqd,
      bonusIqd,
      totalIqd,
      sharePct: grandTotalIqd > 0 ? (totalIqd / grandTotalIqd) * 100 : 0,
    };
  });

  // Section 2: Branch Distribution (merge OfficeName-Work Location into OfficeName)
  const branchMap = new Map<string, IncentiveRow[]>();
  for (const r of rows) {
    const b = extractParentOfficeName(r.branch);
    const arr = branchMap.get(b) || [];
    arr.push(r);
    branchMap.set(b, arr);
  }

  const branchDistribution: BranchDistributionItem[] = Array.from(
    branchMap.entries()
  )
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([branch, group]) => {
      const incentiveIqd = group.reduce((s, r) => s + r.proposalIncentiveIqd, 0);
      const transportationIqd = group.reduce((s, r) => s + r.transportationIqd, 0);
      const bonusIqd = group.reduce((s, r) => s + r.bonusIqd, 0);
      const totalIqd = incentiveIqd + transportationIqd + bonusIqd;
      return {
        branch,
        count: group.length,
        incentiveIqd,
        transportationIqd,
        bonusIqd,
        totalIqd,
        sharePct: grandTotalIqd > 0 ? (totalIqd / grandTotalIqd) * 100 : 0,
      };
    });

  // Section 3: Branch Target Achievement Status (only LOs per parent office)
  // Rule: Even N -> N / 2; Odd N -> (N - 1) / 2
  const activeLOs = rows.filter((r) => r.role === 'LO');
  const loBranchMap = new Map<string, IncentiveRow[]>();
  for (const r of activeLOs) {
    const b = extractParentOfficeName(r.branch);
    const arr = loBranchMap.get(b) || [];
    arr.push(r);
    loBranchMap.set(b, arr);
  }

  const branchTargets: BranchTargetItem[] = Array.from(loBranchMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([branch, loRows]) => {
      const loCount = loRows.length;
      const threshold = loCount % 2 === 0 ? loCount / 2 : (loCount - 1) / 2;
      const incentiveAchievers = loRows.filter(
        (r) => r.proposalIncentiveIqd > 0
      ).length;
      const bonusAchievers = loRows.filter((r) => r.bonusIqd > 0).length;
      const metricAchievers =
        targetAchieverMetric === 'incentive'
          ? incentiveAchievers
          : bonusAchievers;
      const autoAchieved =
        threshold > 0 ? metricAchievers >= threshold : metricAchievers > 0;
      const achieved =
        branchTargetOverrides && Object.prototype.hasOwnProperty.call(branchTargetOverrides, branch)
          ? Boolean(branchTargetOverrides[branch])
          : autoAchieved;
      const achievementPct =
        threshold > 0
          ? (metricAchievers / threshold) * 100
          : metricAchievers > 0
            ? 100
            : 0;
      return {
        branch,
        loCount,
        threshold,
        incentiveAchievers,
        bonusAchievers,
        achieved,
        achievementPct,
      };
    });

  const totalLOs = branchTargets.reduce((s, b) => s + b.loCount, 0);
  const totalThreshold = branchTargets.reduce((s, b) => s + b.threshold, 0);
  const totalIncentiveAchievers = branchTargets.reduce(
    (s, b) => s + b.incentiveAchievers,
    0
  );
  const totalBonusAchievers = branchTargets.reduce(
    (s, b) => s + b.bonusAchievers,
    0
  );
  const achievedBranchesCount = branchTargets.filter((b) => b.achieved).length;
  const totalMetricAchievers =
    targetAchieverMetric === 'incentive'
      ? totalIncentiveAchievers
      : totalBonusAchievers;

  const activeLOSTotals = {
    incentiveIqd: activeLOs.reduce((s, r) => s + r.proposalIncentiveIqd, 0),
    transportationIqd: activeLOs.reduce((s, r) => s + r.transportationIqd, 0),
    bonusIqd: activeLOs.reduce((s, r) => s + r.bonusIqd, 0),
    totalIqd: activeLOs.reduce(
      (s, r) => s + r.proposalIncentiveIqd + r.transportationIqd + r.bonusIqd,
      0
    ),
  };

  const supervisors = rows.filter((r) => r.role === 'LOS');
  const supervisorTotals = {
    incentiveIqd: supervisors.reduce((s, r) => s + r.proposalIncentiveIqd, 0),
    transportationIqd: supervisors.reduce((s, r) => s + r.transportationIqd, 0),
    bonusIqd: supervisors.reduce((s, r) => s + r.bonusIqd, 0),
    totalIqd: supervisors.reduce(
      (s, r) => s + r.proposalIncentiveIqd + r.transportationIqd + r.bonusIqd,
      0
    ),
  };

  const coAndSupport = rows.filter(
    (r) => r.role === 'CO' || r.role === 'SUPPORT'
  );
  const coAndSupportTotals = {
    incentiveIqd: coAndSupport.reduce((s, r) => s + r.proposalIncentiveIqd, 0),
    transportationIqd: coAndSupport.reduce(
      (s, r) => s + r.transportationIqd,
      0
    ),
    bonusIqd: coAndSupport.reduce((s, r) => s + r.bonusIqd, 0),
    totalIqd: coAndSupport.reduce(
      (s, r) => s + r.proposalIncentiveIqd + r.transportationIqd + r.bonusIqd,
      0
    ),
  };

  return {
    kpis: {
      totalIncentivesIqd,
      totalTransportationIqd,
      totalBonusIqd,
      grandTotalIqd,
      staffCount: rows.length,
    },
    roleBreakdown,
    branchDistribution,
    branchTargets,
    branchTargetTotals: {
      totalLOs,
      totalThreshold,
      totalIncentiveAchievers,
      totalBonusAchievers,
      achievedBranchesCount,
      totalBranchesCount: branchTargets.length,
      overallAchievementPct:
        totalThreshold > 0 ? (totalMetricAchievers / totalThreshold) * 100 : 0,
    },
    activeLOs,
    activeLOSTotals,
    supervisors,
    supervisorTotals,
    coAndSupport,
    coAndSupportTotals,
  };
}
