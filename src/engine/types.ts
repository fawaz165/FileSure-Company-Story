export type DateFormatKind = 'iso' | 'dmy';

export type FinancialUnit = 'rupees' | 'lakhs' | 'crores';

export type KnownFilingForm =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan registered'
  | 'Loan repaid'
  | 'Director left'
  | 'Director joined';

export type NormalizedDateResult =
  | {
      valid: true;
      iso: string;
      year: number;
      month: number;
      day: number;
      format: DateFormatKind;
      original: string;
    }
  | {
      valid: false;
      original: string;
      error: string;
    };

export interface RawRecordEntry {
  rawIndex: number;
  original: unknown;
}

export interface NormalizedFiling {
  id: string;
  form: string;
  isKnownForm: boolean;
  rawIndex: number;
  originalFiled: string;
  normalizedFiled: string | null;
  dateFormat: DateFormatKind | null;
  dateValid: boolean;
  dateError: string | null;
  financialYear: string | null;
  financialYearValid: boolean;
  note: string | null;
  isRevisedNote: boolean;
  // Accounts fields
  originalUnit: string | null;
  normalizedUnit: FinancialUnit | null;
  unitValid: boolean;
  rawRevenue: number | null;
  rawProfit: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  hasMissingFinancials: boolean;
  hasMonetaryOverflow: boolean;
  // Incorporation fields
  directors: string[] | null;
  capitalInr: number | null;
  // Annual return fields
  shareholders: number | null;
  // Share allotment fields
  shares: number | null;
  raisedInr: number | null;
  // Loan fields
  lender: string | null;
  amountInr: number | null;
  // Director movement fields
  directorName: string | null;
  // Deduplication metadata
  duplicateCount: number;
  duplicateOccurrences: Array<{
    rawIndex: number;
    originalFiled: string;
    dateFormat: DateFormatKind | null;
  }>;
  hasIdConflict: boolean;
  rawRecord: Record<string, unknown>;
}

export type ProfitTransitionKind =
  'profit-to-profit' | 'loss-to-profit' | 'profit-to-loss' | 'loss-to-loss' | 'unavailable';

export interface FinancialYearRow {
  financialYear: string;
  displayLabel: string;
  status: 'available' | 'missing' | 'ambiguous' | 'conflicted';
  revenueInr: number | null;
  profitInr: number | null;
  profitMarginPct: number | null;
  revenueGrowthPct: number | null;
  revenueGrowthFlagged: boolean;
  profitTransition: ProfitTransitionKind;
  selectedFilingId: string | null;
  selectedFilingDate: string | null;
  originalUnit: FinancialUnit | null;
  originalRevenue: number | null;
  originalProfit: number | null;
  isRevised: boolean;
  supersededFilingIds: string[];
  hasAnomaly: boolean;
  notes: string[];
}

export interface HypotheticalInterpretation {
  financialYear: string;
  displayLabel: string;
  filingId: string;
  reportedUnit: FinancialUnit;
  assumedUnit: FinancialUnit;
  reportedRevenueInr: number;
  reportedProfitInr: number;
  hypotheticalRevenueInr: number;
  hypotheticalProfitInr: number;
  profitMarginPct: number | null;
  yoyFromPriorPct: number | null;
  yoyToNextPct: number | null;
  isVerified: false;
  rationale: string;
  uncertainty: string;
}

export interface FinancialOverview {
  companyName: string;
  datasetNote: string | null;
  incorporationDate: string | null;
  foundingDirectors: string[];
  currentDirectors: string[];
  latestKnownShareholders: number | null;
  latestKnownShareholdersFy: string | null;
  latestFinancialYear: string | null;
  latestRevenueInr: number | null;
  latestProfitInr: number | null;
  latestProfitMarginPct: number | null;
  latestRevenueGrowthPct: number | null;
  latestRevenueGrowthFlagged: boolean;
  totalFinancialYears: number;
  yearsWithAccounts: number;
  missingFinancialYears: string[];
  rawRecordCount: number;
  uniqueFilingIdCount: number;
  validNormalizedCount: number;
  invalidRecordCount: number;
}

export type CorporateEventKind =
  | 'incorporation'
  | 'accounts'
  | 'accounts-superseded'
  | 'annual-return'
  | 'share-allotment'
  | 'loan-registered'
  | 'loan-repaid'
  | 'director-left'
  | 'director-joined'
  | 'unknown';

export interface CorporateEvent {
  eventKey: string;
  filingId: string;
  form: string;
  kind: CorporateEventKind;
  filingDate: string | null;
  originalFiled: string;
  financialYear: string | null;
  title: string;
  summary: string;
  isSuperseded: boolean;
  isSameDayGroup: boolean;
  hasDataFlag: boolean;
  duplicateCount: number;
}

export type DiagnosticCategory =
  'fatal-error' | 'record-error' | 'confirmed-issue' | 'suspected-anomaly' | 'source-limitation';

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface DiagnosticIssue {
  id: string;
  category: DiagnosticCategory;
  severity: DiagnosticSeverity;
  title: string;
  explanation: string;
  affectedFilingIds: string[];
  originalValues: string[];
  handlingDecision: string;
  remainingUncertainty: string;
}

export interface RecoverableRecordError {
  rawIndex: number;
  filingId: string | null;
  reason: string;
  original: unknown;
}

export interface CompanyNarrative {
  headline: string;
  formation: string;
  financialTrajectory: string;
  financingAndLeadership: string;
  latestPerformance: string;
  dataLimitations: string;
  fullText: string;
}

export interface CompanyAnalysisResult {
  isFatal: boolean;
  fatalError: string | null;
  overview: FinancialOverview | null;
  ledger: FinancialYearRow[];
  hypothetical: HypotheticalInterpretation | null;
  timeline: CorporateEvent[];
  diagnostics: DiagnosticIssue[];
  normalizedFilings: NormalizedFiling[];
  recoverableErrors: RecoverableRecordError[];
  narrative: CompanyNarrative | null;
}
