import { formatCompactInr, formatInr } from './currency';
import {
  formatFinancialYearDisplay,
  generateContinuousFinancialYears,
  parseFinancialYear,
} from './dates';
import type {
  FinancialOverview,
  FinancialYearRow,
  HypotheticalInterpretation,
  NormalizedFiling,
  ProfitTransitionKind,
} from './types';

export interface RevisionDecision {
  financialYear: string;
  selected: NormalizedFiling;
  superseded: NormalizedFiling[];
}

export interface AmbiguousRevisionCase {
  financialYear: string;
  candidates: NormalizedFiling[];
  reason: string;
}

export interface FinancialAnalysisOutcome {
  ledger: FinancialYearRow[];
  overview: FinancialOverview;
  hypothetical: HypotheticalInterpretation | null;
  revisedCases: RevisionDecision[];
  ambiguousCases: AmbiguousRevisionCase[];
  suspiciousRows: FinancialYearRow[];
}

function computeProfitMargin(revenueInr: number | null, profitInr: number | null): number | null {
  if (revenueInr === null || profitInr === null || revenueInr === 0) return null;
  return (profitInr / revenueInr) * 100;
}

function classifyProfitTransition(
  prevProfit: number | null,
  currProfit: number | null,
): ProfitTransitionKind {
  if (prevProfit === null || currProfit === null) return 'unavailable';
  if (prevProfit >= 0 && currProfit >= 0) return 'profit-to-profit';
  if (prevProfit < 0 && currProfit >= 0) return 'loss-to-profit';
  if (prevProfit >= 0 && currProfit < 0) return 'profit-to-loss';
  return 'loss-to-loss';
}

function sortByDateAsc(a: NormalizedFiling, b: NormalizedFiling): number {
  const da = a.normalizedFiled ?? '';
  const db = b.normalizedFiled ?? '';
  if (da !== db) return da.localeCompare(db);
  return a.rawIndex - b.rawIndex;
}

function resolveAccountsForFy(fyAccounts: NormalizedFiling[]): {
  status: FinancialYearRow['status'];
  selected: NormalizedFiling | null;
  superseded: NormalizedFiling[];
  isRevised: boolean;
  ambiguousReason: string | null;
  notes: string[];
} {
  if (fyAccounts.length === 0) {
    return {
      status: 'missing',
      selected: null,
      superseded: [],
      isRevised: false,
      ambiguousReason: null,
      notes: ['Accounts not present in the supplied dataset for this financial year.'],
    };
  }

  if (fyAccounts.some((f) => f.hasIdConflict)) {
    return {
      status: 'conflicted',
      selected: null,
      superseded: [],
      isRevised: false,
      ambiguousReason: null,
      notes: ['Conflicting duplicate filing IDs exist for this period; omitted from totals.'],
    };
  }

  const usable = fyAccounts.filter(
    (f) =>
      f.dateValid &&
      f.unitValid &&
      !f.hasMissingFinancials &&
      f.revenueInr !== null &&
      f.profitInr !== null,
  );

  if (usable.length === 0) {
    return {
      status: 'missing',
      selected: null,
      superseded: [],
      isRevised: false,
      ambiguousReason: null,
      notes: ['Accounts filing(s) lack valid date, unit, or monetary amounts.'],
    };
  }

  if (usable.length === 1) {
    return {
      status: 'available',
      selected: usable[0]!,
      superseded: [],
      isRevised: false,
      ambiguousReason: null,
      notes: [],
    };
  }

  const revised = [...usable.filter((f) => f.isRevisedNote)].sort(sortByDateAsc);
  const nonRevised = [...usable.filter((f) => !f.isRevisedNote)].sort(sortByDateAsc);

  if (revised.length === 0) {
    return {
      status: 'ambiguous',
      selected: null,
      superseded: [],
      isRevised: false,
      ambiguousReason:
        'Multiple Accounts filings exist for this financial year without an explicit revision marker.',
      notes: ['Multiple unlabelled Accounts filings prevent automatic selection.'],
    };
  }

  const latestRevised = revised[revised.length - 1]!;
  const sameDateRevised = revised.filter(
    (r) => r.normalizedFiled === latestRevised.normalizedFiled && r.id !== latestRevised.id,
  );
  if (sameDateRevised.length > 0) {
    return {
      status: 'ambiguous',
      selected: null,
      superseded: [],
      isRevised: false,
      ambiguousReason: 'Multiple revised Accounts filings share the same filing date.',
      notes: ['Competing revised Accounts filings share the same date.'],
    };
  }

  const latestNonRevisedDate = nonRevised[nonRevised.length - 1]?.normalizedFiled ?? '';
  if (
    latestNonRevisedDate &&
    latestRevised.normalizedFiled &&
    latestRevised.normalizedFiled < latestNonRevisedDate
  ) {
    return {
      status: 'ambiguous',
      selected: null,
      superseded: [],
      isRevised: false,
      ambiguousReason: 'Revised Accounts filing is dated earlier than an unrevised filing.',
      notes: ['Revised filing date precedes an unrevised filing date.'],
    };
  }

  const superseded = usable.filter((f) => f !== latestRevised);
  return {
    status: 'available',
    selected: latestRevised,
    superseded,
    isRevised: true,
    ambiguousReason: null,
    notes: [
      `Selected explicitly revised filing ${latestRevised.id}; superseded ${superseded.map((s) => s.id).join(', ')}.`,
    ],
  };
}

function detectAnomaliesAndHypothetical(ledger: FinancialYearRow[]): {
  hypothetical: HypotheticalInterpretation | null;
  suspiciousRows: FinancialYearRow[];
} {
  const suspiciousRows: FinancialYearRow[] = [];
  let hypothetical: HypotheticalInterpretation | null = null;

  for (let i = 1; i < ledger.length - 1; i += 1) {
    const prev = ledger[i - 1]!;
    const curr = ledger[i]!;
    const next = ledger[i + 1]!;

    if (
      prev.status !== 'available' ||
      curr.status !== 'available' ||
      next.status !== 'available' ||
      prev.revenueInr === null ||
      curr.revenueInr === null ||
      next.revenueInr === null ||
      prev.revenueInr <= 0 ||
      curr.revenueInr <= 0 ||
      next.revenueInr <= 0
    ) {
      continue;
    }

    const dropRatio = curr.revenueInr / prev.revenueInr;
    const reboundRatio = next.revenueInr / curr.revenueInr;

    if (dropRatio <= 0.2 && reboundRatio >= 5 && next.revenueInr >= prev.revenueInr * 0.5) {
      curr.hasAnomaly = true;
      curr.notes.push(
        'Revenue drops sharply relative to adjacent years despite similar profit margin; investigate potential unit discrepancy.',
      );
      suspiciousRows.push(curr);

      if (
        hypothetical === null &&
        curr.originalUnit === 'lakhs' &&
        curr.selectedFilingId !== null &&
        curr.profitInr !== null
      ) {
        const hypRevenue = curr.revenueInr * 100;
        const hypProfit = curr.profitInr * 100;
        if (hypRevenue >= prev.revenueInr * 0.5 && hypRevenue <= next.revenueInr * 1.5) {
          hypothetical = {
            financialYear: curr.financialYear,
            displayLabel: curr.displayLabel,
            filingId: curr.selectedFilingId,
            reportedUnit: 'lakhs',
            assumedUnit: 'crores',
            reportedRevenueInr: curr.revenueInr,
            reportedProfitInr: curr.profitInr,
            hypotheticalRevenueInr: hypRevenue,
            hypotheticalProfitInr: hypProfit,
            profitMarginPct: computeProfitMargin(hypRevenue, hypProfit),
            yoyFromPriorPct: ((hypRevenue - prev.revenueInr) / prev.revenueInr) * 100,
            yoyToNextPct: ((next.revenueInr - hypRevenue) / hypRevenue) * 100,
            isVerified: false,
            rationale:
              `Reported figures (${formatCompactInr(curr.revenueInr)} revenue, ${formatCompactInr(curr.profitInr)} profit) ` +
              `show a ${((1 - dropRatio) * 100).toFixed(1)}% drop followed by a ${((reboundRatio - 1) * 100).toFixed(0)}% rebound, ` +
              `while profit margin (${(curr.profitMarginPct ?? 0).toFixed(2)}%) remains consistent with neighboring years. ` +
              `Interpreting the numbers in crores yields ${formatInr(hypRevenue)} revenue and ${formatInr(hypProfit)} profit.`,
            uncertainty:
              'Unverified hypothesis: the source filing explicitly states "lakhs" and no independent primary filing confirms a unit-entry mistake.',
          };
        }
      }
    }
  }

  return { hypothetical, suspiciousRows };
}

export function buildFinancialLedgerAndOverview(
  companyName: string,
  datasetNote: string | null,
  canonicalFilings: NormalizedFiling[],
  rawRecordCount: number,
  uniqueFilingIdCount: number,
  invalidRecordCount: number,
): FinancialAnalysisOutcome {
  const accountsFilings = canonicalFilings.filter((f) => f.form === 'Accounts');
  const validFyEntries = accountsFilings
    .map((f) => (f.financialYear ? parseFinancialYear(f.financialYear) : null))
    .filter((r): r is Extract<ReturnType<typeof parseFinancialYear>, { valid: true }> =>
      Boolean(r && r.valid),
    );

  const revisedCases: RevisionDecision[] = [];
  const ambiguousCases: AmbiguousRevisionCase[] = [];
  const ledger: FinancialYearRow[] = [];

  if (validFyEntries.length > 0) {
    const startYears = validFyEntries.map((e) => e.startYear);
    const minStart = Math.min(...startYears);
    const maxStart = Math.max(...startYears);
    const continuousFys = generateContinuousFinancialYears(minStart, maxStart);

    for (const fy of continuousFys) {
      const fyAccounts = accountsFilings.filter((f) => f.financialYear === fy);
      const resolution = resolveAccountsForFy(fyAccounts);

      if (resolution.isRevised && resolution.selected) {
        revisedCases.push({
          financialYear: fy,
          selected: resolution.selected,
          superseded: resolution.superseded,
        });
      }
      if (resolution.status === 'ambiguous' && resolution.ambiguousReason) {
        ambiguousCases.push({
          financialYear: fy,
          candidates: fyAccounts,
          reason: resolution.ambiguousReason,
        });
      }

      const sel = resolution.selected;
      const revenueInr = sel ? sel.revenueInr : null;
      const profitInr = sel ? sel.profitInr : null;

      ledger.push({
        financialYear: fy,
        displayLabel: formatFinancialYearDisplay(fy),
        status: resolution.status,
        revenueInr,
        profitInr,
        profitMarginPct: computeProfitMargin(revenueInr, profitInr),
        revenueGrowthPct: null,
        revenueGrowthFlagged: false,
        profitTransition: 'unavailable',
        selectedFilingId: sel ? sel.id : null,
        selectedFilingDate: sel ? sel.normalizedFiled : null,
        originalUnit: sel ? sel.normalizedUnit : null,
        originalRevenue: sel ? sel.rawRevenue : null,
        originalProfit: sel ? sel.rawProfit : null,
        isRevised: resolution.isRevised,
        supersededFilingIds: resolution.superseded.map((s) => s.id),
        hasAnomaly: false,
        notes: resolution.notes,
      });
    }
  }

  const { hypothetical, suspiciousRows } = detectAnomaliesAndHypothetical(ledger);

  for (let i = 1; i < ledger.length; i += 1) {
    const prev = ledger[i - 1]!;
    const curr = ledger[i]!;

    if (prev.status === 'available' && curr.status === 'available') {
      curr.profitTransition = classifyProfitTransition(prev.profitInr, curr.profitInr);
      if (prev.revenueInr !== null && curr.revenueInr !== null && prev.revenueInr > 0) {
        curr.revenueGrowthPct = ((curr.revenueInr - prev.revenueInr) / prev.revenueInr) * 100;
        curr.revenueGrowthFlagged = prev.hasAnomaly || curr.hasAnomaly;
      }
    }
  }

  const chronologicalFilings = [...canonicalFilings].sort(sortByDateAsc);
  const incorporation = chronologicalFilings.find((f) => f.form === 'Incorporation');
  const foundingDirectors = incorporation?.directors ? [...incorporation.directors] : [];

  const currentDirectorsSet = new Set<string>(foundingDirectors);
  for (const f of chronologicalFilings) {
    if (f.form === 'Director joined' && f.directorName) {
      currentDirectorsSet.add(f.directorName);
    } else if (f.form === 'Director left' && f.directorName) {
      currentDirectorsSet.delete(f.directorName);
    }
  }

  const annualReturns = chronologicalFilings
    .filter((f) => f.form === 'Annual return' && f.shareholders !== null)
    .sort((a, b) => (a.financialYear ?? '').localeCompare(b.financialYear ?? ''));
  const latestAnnualReturn = annualReturns[annualReturns.length - 1];

  const availableRows = ledger.filter((r) => r.status === 'available');
  const latestRow = availableRows[availableRows.length - 1];
  const missingFinancialYears = ledger
    .filter((r) => r.status === 'missing')
    .map((r) => r.financialYear);

  const overview: FinancialOverview = {
    companyName,
    datasetNote,
    incorporationDate: incorporation?.normalizedFiled ?? null,
    foundingDirectors,
    currentDirectors: [...currentDirectorsSet],
    latestKnownShareholders: latestAnnualReturn?.shareholders ?? null,
    latestKnownShareholdersFy: latestAnnualReturn?.financialYear ?? null,
    latestFinancialYear: latestRow?.financialYear ?? null,
    latestRevenueInr: latestRow?.revenueInr ?? null,
    latestProfitInr: latestRow?.profitInr ?? null,
    latestProfitMarginPct: latestRow?.profitMarginPct ?? null,
    latestRevenueGrowthPct: latestRow?.revenueGrowthPct ?? null,
    latestRevenueGrowthFlagged: latestRow?.revenueGrowthFlagged ?? false,
    totalFinancialYears: ledger.length,
    yearsWithAccounts: availableRows.length,
    missingFinancialYears,
    rawRecordCount,
    uniqueFilingIdCount,
    validNormalizedCount: canonicalFilings.length,
    invalidRecordCount,
  };

  return {
    ledger,
    overview,
    hypothetical,
    revisedCases,
    ambiguousCases,
    suspiciousRows,
  };
}
