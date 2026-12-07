export type EmployeeRole = 'LO' | 'LOS' | 'CO' | 'SUPPORT';

export type SegmentType = 'Micro' | 'VSE' | 'SE' | 'LOS' | 'Other';

export interface RawEmployeeMetrics {
  activeLoans: number;
  principalOutstanding: number;
  disbursedCount: number;
  disbursedUsd: number;
  disbursedDinar: number;
  par30Pct: number;
  totalPoints: number;
  pointsWithMin: number;
  rawTransportationUsd?: number;
  noOfLOs?: number; // For LOS from Book6
  disbTargetPct?: number;
  isManuallyEdited?: boolean;
  hasExplicitBadge?: boolean;
}

export interface IncentiveRow {
  id: string;
  badgeNo: string;
  branch: string;
  name: string; // LO-Remove Space
  proposalIncentiveUsd: number; // Proposal Incentive ($)
  transportationUsd: number; // Transportation ($)
  proposalIncentiveIqd: number; // Proposal Incentive ( IQD)
  transportationIqd: number; // Transportation ( IQD)
  bonusIqd: number; // Bonus ( IQD)
  role: EmployeeRole;
  segment: SegmentType;
  positionLabel: string;
  source: 'FinalIncentive' | 'Book5' | 'Book6' | 'Manual';
  rawMetrics?: RawEmployeeMetrics;
}

export interface EmployeeDirectoryEntry {
  name: string;
  badgeNo: string;
  branch: string;
  role: EmployeeRole;
  segment: SegmentType;
  positionLabel: string;
}

export interface BonusTierRule {
  targetDinar: number;
  stepDinar: number;
  bonusIqd: number;
}

export interface FormulaConfig {
  exchangeRateIqd: number; // USD -> IQD for Incentive & Transportation (1520 in master sheet)
  dinarDisbRate: number; // USD -> IQD for Disbursed in Dinar (default 1520)
  lo100PctIncentiveUsd: number; // $550 -> $5.50 / point
  los100PctIncentiveUsd: number; // $650 -> $6.50 / point
  transportBasePerActive: number; // 0.3
  transportBasePerDisb: number; // 3
  transportBaghdadPerActive: number; // 0.4
  transportBaghdadPerDisb: number; // 4
  baghdadBranches: string[]; // ['Wehda', 'Mansour']
  loMaxPar30Pct: number; // 10%
  losMaxPar30Pct: number; // 15%
  losMinDisbPct: number; // 70%
  loPortfolioTargetMicroUsd: number; // 400000
  loPortfolioTargetVseUsd: number; // 650000
  loPortfolioTargetSeUsd: number; // 1100000
  loDisbTargetMicroUsd: number; // 56818.18
  loDisbTargetVseUsd: number; // 79545.45
  loDisbTargetSeUsd: number; // 94696.97
  loMinDisbMicroUsd: number; // 49242.42
  loMinDisbVseUsd: number; // 68181.82
  loMinDisbSeUsd: number; // 79545.45
  losPortfolioTargetPerLoUsd: number; // 583333
  losDisbTargetPerLoUsd: number; // 50000
  bonusRules: {
    Micro: BonusTierRule;
    VSE: BonusTierRule;
    SE: BonusTierRule;
  };
  bonusMode: 'step' | 'proportional_1000';
  recalculateMissingFormulas: boolean;
  targetAchieverMetric: 'bonus' | 'incentive';
}

export const DEFAULT_FORMULA_CONFIG: FormulaConfig = {
  exchangeRateIqd: 1520,
  dinarDisbRate: 1520,
  lo100PctIncentiveUsd: 550,
  los100PctIncentiveUsd: 650,
  transportBasePerActive: 0.3,
  transportBasePerDisb: 3,
  transportBaghdadPerActive: 0.4,
  transportBaghdadPerDisb: 4,
  baghdadBranches: ['Wehda', 'Mansour'],
  loMaxPar30Pct: 10,
  losMaxPar30Pct: 15,
  losMinDisbPct: 70,
  loPortfolioTargetMicroUsd: 400000,
  loPortfolioTargetVseUsd: 650000,
  loPortfolioTargetSeUsd: 1100000,
  loDisbTargetMicroUsd: 56818.18,
  loDisbTargetVseUsd: 79545.45,
  loDisbTargetSeUsd: 94696.97,
  loMinDisbMicroUsd: 49242.42,
  loMinDisbVseUsd: 68181.82,
  loMinDisbSeUsd: 79545.45,
  losPortfolioTargetPerLoUsd: 583333,
  losDisbTargetPerLoUsd: 50000,
  bonusRules: {
    Micro: { targetDinar: 75_000_000, stepDinar: 5_000_000, bonusIqd: 25_000 },
    VSE: { targetDinar: 105_000_000, stepDinar: 12_000_000, bonusIqd: 60_000 },
    SE: { targetDinar: 125_000_000, stepDinar: 30_000_000, bonusIqd: 100_000 },
  },
  bonusMode: 'step',
  recalculateMissingFormulas: true,
  targetAchieverMetric: 'bonus',
};

export interface RoleBreakdownItem {
  role: EmployeeRole;
  label: string;
  count: number;
  incentiveIqd: number;
  transportationIqd: number;
  bonusIqd: number;
  totalIqd: number;
  sharePct: number;
}

export interface BranchDistributionItem {
  branch: string;
  count: number;
  incentiveIqd: number;
  transportationIqd: number;
  bonusIqd: number;
  totalIqd: number;
  sharePct: number;
}

export interface BranchTargetItem {
  branch: string;
  loCount: number; // N
  threshold: number; // Math.floor(N / 2)
  incentiveAchievers: number; // Incentive > 0
  bonusAchievers: number; // Bonus > 0
  achieved: boolean;
  achievementPct: number; // (bonusAchievers / threshold) * 100
}

export interface IncentiveReportData {
  kpis: {
    totalIncentivesIqd: number;
    totalTransportationIqd: number;
    totalBonusIqd: number;
    grandTotalIqd: number;
    staffCount: number;
  };
  roleBreakdown: RoleBreakdownItem[];
  branchDistribution: BranchDistributionItem[];
  branchTargets: BranchTargetItem[];
  branchTargetTotals: {
    totalLOs: number;
    totalThreshold: number;
    totalIncentiveAchievers: number;
    totalBonusAchievers: number;
    achievedBranchesCount: number;
    totalBranchesCount: number;
    overallAchievementPct: number;
  };
  activeLOs: IncentiveRow[];
  activeLOSTotals: {
    incentiveIqd: number;
    transportationIqd: number;
    bonusIqd: number;
    totalIqd: number;
  };
  supervisors: IncentiveRow[];
  supervisorTotals: {
    incentiveIqd: number;
    transportationIqd: number;
    bonusIqd: number;
    totalIqd: number;
  };
  coAndSupport: IncentiveRow[];
  coAndSupportTotals: {
    incentiveIqd: number;
    transportationIqd: number;
    bonusIqd: number;
    totalIqd: number;
  };
}

export interface LoanPaymentRow {
  id: string;
  badgeNo: string;
  loanNumber: string;
  clientName: string;
  paymentDate: string;
  dueDate: string;
  installmentNumber: number;
  allocatedPayment: number;
  principal: number;
  sourcePayment: string;
  overpayments: number;
  interest: number;
  penalties: number;
  fees: number;
  lateFeeDue: number;
  additionalInterest: string;
  transactionMode: string;
  receiptNumber: string;
  note: string;
  transactionId: string;
  providerInfo: string;
}

export interface LoanPaymentsMeta {
  reportDate: string;
  userName: string;
  banks: string;
  branch: string;
  loanProduct: string;
  paymentDateFrom: string;
  paymentDateTo: string;
  currencyGroup: string;
  accountGroup: string;
}
