import { formatCompactInr, formatInr } from './currency';
import { formatFinancialYearDisplay } from './dates';
import type { ConflictingDuplicateGroup, EquivalentDuplicateGroup } from './deduplicate';
import type { AmbiguousRevisionCase, RevisionDecision } from './financials';
import type {
  DiagnosticIssue,
  FinancialYearRow,
  HypotheticalInterpretation,
  NormalizedFiling,
  RecoverableRecordError,
} from './types';

export interface LoanConflictPair {
  repaid: NormalizedFiling;
  registered: NormalizedFiling | null;
}

export function detectLoanChronologyConflicts(filings: NormalizedFiling[]): LoanConflictPair[] {
  const registered = filings.filter(
    (f) => f.form === 'Loan registered' && f.dateValid && f.normalizedFiled !== null,
  );
  const repaid = filings.filter(
    (f) => f.form === 'Loan repaid' && f.dateValid && f.normalizedFiled !== null,
  );

  const conflicts: LoanConflictPair[] = [];
  for (const rep of repaid) {
    const repLender = (rep.lender ?? '').trim().toLowerCase();
    const matches = registered.filter(
      (reg) =>
        (reg.lender ?? '').trim().toLowerCase() === repLender && reg.amountInr === rep.amountInr,
    );

    if (matches.length === 0) {
      conflicts.push({ repaid: rep, registered: null });
      continue;
    }

    const hasEarlierOrSameReg = matches.some(
      (reg) => (reg.normalizedFiled ?? '') <= (rep.normalizedFiled ?? ''),
    );
    if (!hasEarlierOrSameReg) {
      const earliestReg = [...matches].sort((a, b) =>
        (a.normalizedFiled ?? '').localeCompare(b.normalizedFiled ?? ''),
      )[0]!;
      conflicts.push({ repaid: rep, registered: earliestReg });
    }
  }

  return conflicts;
}

function detectUnsortedRecords(filings: NormalizedFiling[]): boolean {
  const validDated = filings
    .filter((f) => f.dateValid && f.normalizedFiled !== null)
    .sort((a, b) => a.rawIndex - b.rawIndex);

  for (let i = 1; i < validDated.length; i += 1) {
    if ((validDated[i]!.normalizedFiled ?? '') < (validDated[i - 1]!.normalizedFiled ?? '')) {
      return true;
    }
  }
  return false;
}

export interface DiagnosticsInput {
  canonicalFilings: NormalizedFiling[];
  recoverableErrors: RecoverableRecordError[];
  equivalentDuplicateGroups: EquivalentDuplicateGroup[];
  conflictingIdGroups: ConflictingDuplicateGroup[];
  ledger: FinancialYearRow[];
  revisedCases: RevisionDecision[];
  ambiguousCases: AmbiguousRevisionCase[];
  suspiciousRows: FinancialYearRow[];
  hypothetical: HypotheticalInterpretation | null;
  rawRecordCount: number;
}

export function buildDiagnostics(input: DiagnosticsInput): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  const {
    canonicalFilings,
    recoverableErrors,
    equivalentDuplicateGroups,
    conflictingIdGroups,
    ledger,
    revisedCases,
    ambiguousCases,
    suspiciousRows,
    hypothetical,
    rawRecordCount,
  } = input;

  if (rawRecordCount === 0) {
    issues.push({
      id: 'empty-dataset',
      category: 'source-limitation',
      severity: 'info',
      title: 'No filing records in dataset',
      explanation: 'The supplied dataset contains zero filing records.',
      affectedFilingIds: [],
      originalValues: [],
      handlingDecision: 'Rendered empty-state summary with zero invented values.',
      remainingUncertainty: 'No corporate or financial filings are available to analyze.',
    });
    return issues;
  }

  if (recoverableErrors.length > 0) {
    issues.push({
      id: 'recoverable-record-error',
      category: 'record-error',
      severity: 'error',
      title: `${recoverableErrors.length} malformed filing record(s) skipped from metrics`,
      explanation: recoverableErrors
        .map((e) => `Row ${e.rawIndex + 1}${e.filingId ? ` (${e.filingId})` : ''}: ${e.reason}`)
        .join(' | '),
      affectedFilingIds: recoverableErrors
        .map((e) => e.filingId)
        .filter((id): id is string => id !== null),
      originalValues: recoverableErrors.map((e) => JSON.stringify(e.original)),
      handlingDecision:
        'Isolated malformed records into diagnostics while continuing analysis for valid filings.',
      remainingUncertainty: 'Malformed records could contain unparsed business events.',
    });
  }

  const invalidDateFilings = canonicalFilings.filter((f) => !f.dateValid);
  if (invalidDateFilings.length > 0) {
    issues.push({
      id: 'invalid-date',
      category: 'record-error',
      severity: 'error',
      title: `Invalid calendar date in ${invalidDateFilings.length} filing(s)`,
      explanation: invalidDateFilings
        .map((f) => `${f.id}: ${f.dateError ?? 'Invalid date.'}`)
        .join(' | '),
      affectedFilingIds: invalidDateFilings.map((f) => f.id),
      originalValues: invalidDateFilings.map((f) => `${f.id}: filed="${f.originalFiled}"`),
      handlingDecision:
        'Preserved record for visibility but excluded it from chronological sorting and financial calculations.',
      remainingUncertainty: 'True filing date cannot be verified from the source string.',
    });
  }

  const unknownUnitFilings = canonicalFilings.filter((f) => f.form === 'Accounts' && !f.unitValid);
  if (unknownUnitFilings.length > 0) {
    issues.push({
      id: 'unknown-unit',
      category: 'record-error',
      severity: 'error',
      title: `Unsupported financial unit in ${unknownUnitFilings.length} Accounts filing(s)`,
      explanation:
        'Only "rupees", "lakhs", and "crores" can be converted reliably to INR without guesswork.',
      affectedFilingIds: unknownUnitFilings.map((f) => f.id),
      originalValues: unknownUnitFilings.map(
        (f) => `${f.id}: unit="${f.originalUnit ?? 'missing'}"`,
      ),
      handlingDecision:
        'Rejected unsupported unit conversion and treated financial figures for that filing as unavailable.',
      remainingUncertainty: 'Intended currency scale is unknown.',
    });
  }

  const missingAmountFilings = canonicalFilings.filter(
    (f) => f.form === 'Accounts' && f.hasMissingFinancials,
  );
  if (missingAmountFilings.length > 0) {
    issues.push({
      id: 'missing-financial-amounts',
      category: 'record-error',
      severity: 'warning',
      title: `Missing or non-numeric revenue/profit in ${missingAmountFilings.length} Accounts filing(s)`,
      explanation:
        'One or more Accounts records omit revenue or profit values or contain invalid non-numeric values rather than reporting zero.',
      affectedFilingIds: missingAmountFilings.map((f) => f.id),
      originalValues: missingAmountFilings.map(
        (f) => `${f.id}: revenue=${String(f.rawRevenue)}, profit=${String(f.rawProfit)}`,
      ),
      handlingDecision:
        'Treated missing or invalid values as unavailable rather than zero and excluded incomplete Accounts from ledger totals.',
      remainingUncertainty: 'Actual reported figures are absent or invalid in the source record.',
    });
  }

  const overflowFilings = canonicalFilings.filter((f) => f.hasMonetaryOverflow);
  if (overflowFilings.length > 0) {
    issues.push({
      id: 'monetary-overflow',
      category: 'record-error',
      severity: 'error',
      title: `Monetary value exceeds safe integer INR precision in ${overflowFilings.length} filing(s)`,
      explanation:
        'One or more monetary values overflow JavaScript safe integer bounds (Number.MAX_SAFE_INTEGER) once converted to INR.',
      affectedFilingIds: overflowFilings.map((f) => f.id),
      originalValues: overflowFilings.map((f) => `${f.id}: ${JSON.stringify(f.rawRecord)}`),
      handlingDecision:
        'Rejected unsafe monetary conversion and treated overflowing figures as unavailable.',
      remainingUncertainty: 'Source amount may contain an extra trailing magnitude or unit error.',
    });
  }

  const unknownFormFilings = canonicalFilings.filter((f) => !f.isKnownForm);
  if (unknownFormFilings.length > 0) {
    issues.push({
      id: 'unknown-form-type',
      category: 'source-limitation',
      severity: 'info',
      title: `Preserved ${unknownFormFilings.length} unrecognized filing form type(s)`,
      explanation:
        'Records with non-standard form names are kept as generic timeline events instead of being discarded.',
      affectedFilingIds: unknownFormFilings.map((f) => f.id),
      originalValues: unknownFormFilings.map((f) => `${f.id}: form="${f.form}"`),
      handlingDecision: 'Displayed chronologically as generic corporate events.',
      remainingUncertainty: 'Domain-specific numeric fields on unrecognized forms are not parsed.',
    });
  }

  for (const conflict of conflictingIdGroups) {
    issues.push({
      id: `conflicting-duplicate-${conflict.filingId}`,
      category: 'confirmed-issue',
      severity: 'error',
      title: `Conflicting records share filing ID ${conflict.filingId}`,
      explanation: `Multiple records share ID ${conflict.filingId} but differ in ${conflict.differingFields.join(', ')}.`,
      affectedFilingIds: [conflict.filingId],
      originalValues: conflict.occurrences.map((o) => JSON.stringify(o.rawRecord)),
      handlingDecision:
        'Flagged the ID conflict and avoided arbitrarily selecting either record for financial metrics.',
      remainingUncertainty: 'Cannot determine which variant reflects the authoritative filing.',
    });
  }

  for (const dup of equivalentDuplicateGroups) {
    issues.push({
      id: `equivalent-duplicate-${dup.filingId}`,
      category: 'confirmed-issue',
      severity: 'warning',
      title: `Duplicate filing ${dup.filingId} normalized and deduplicated`,
      explanation: `${dup.occurrences.length} records share ID ${dup.filingId} and resolve to identical values once date formats are normalized to ${dup.canonical.normalizedFiled ?? dup.canonical.originalFiled}.`,
      affectedFilingIds: [dup.filingId],
      originalValues: dup.occurrences.map(
        (o) => `Index ${o.rawIndex + 1}: filed="${o.originalFiled}"`,
      ),
      handlingDecision:
        'Retained one canonical record for financial calculations while preserving all source occurrences in the audit log.',
      remainingUncertainty: 'Whether the duplicate arose from data export or re-indexing.',
    });
  }

  const dateFormats = new Set(
    canonicalFilings.map((f) => f.dateFormat).filter((d): d is 'iso' | 'dmy' => d !== null),
  );
  if (dateFormats.size > 1) {
    const dmyFilings = canonicalFilings.filter((f) => f.dateFormat === 'dmy');
    issues.push({
      id: 'mixed-date-formats',
      category: 'confirmed-issue',
      severity: 'info',
      title: 'Mixed date formats across source records',
      explanation:
        'Dataset mixes ISO (YYYY-MM-DD) and DD/MM/YYYY filing dates, preventing reliable string-based sorting or duplicate detection without normalization.',
      affectedFilingIds: dmyFilings.map((f) => f.id),
      originalValues: dmyFilings.map((f) => `${f.id}: "${f.originalFiled}"`),
      handlingDecision:
        'Strictly validated calendar dates and normalized all valid dates to YYYY-MM-DD before sorting and deduplication.',
      remainingUncertainty: 'None for valid unambiguous DD/MM/YYYY and YYYY-MM-DD patterns.',
    });
  }

  const usedUnits = new Set(
    canonicalFilings
      .filter((f) => f.form === 'Accounts' && f.normalizedUnit !== null)
      .map((f) => f.normalizedUnit!),
  );
  if (usedUnits.size > 1) {
    const accountsWithUnits = canonicalFilings.filter(
      (f) => f.form === 'Accounts' && f.normalizedUnit !== null,
    );
    issues.push({
      id: 'mixed-financial-units',
      category: 'confirmed-issue',
      severity: 'info',
      title: `Mixed monetary units (${[...usedUnits].join(', ')}) normalized to INR`,
      explanation:
        'Accounts filings express revenue and profit in different scales across years, making direct comparison error-prone without unit conversion.',
      affectedFilingIds: accountsWithUnits.map((f) => f.id),
      originalValues: accountsWithUnits.map(
        (f) =>
          `${f.id} (${f.financialYear ?? 'n/a'}): ${f.rawRevenue ?? 'n/a'} / ${f.rawProfit ?? 'n/a'} ${f.originalUnit ?? ''}`,
      ),
      handlingDecision:
        'Converted all valid amounts into integer INR internally while preserving original numbers and units.',
      remainingUncertainty:
        'None for explicitly stated units, except where figures look anomalous.',
    });
  }

  if (detectUnsortedRecords(canonicalFilings)) {
    issues.push({
      id: 'unsorted-records',
      category: 'confirmed-issue',
      severity: 'info',
      title: 'Source array is not in chronological order',
      explanation:
        'Raw filing records appear out of normalized filing-date order (and filing ID order does not strictly match date order).',
      affectedFilingIds: [],
      originalValues: ['Raw array order differs from normalized YYYY-MM-DD filing date order.'],
      handlingDecision:
        'Sorted timeline and corporate events deterministically by normalized filing date.',
      remainingUncertainty: 'None for ordering valid dated records.',
    });
  }

  const missingYears = ledger.filter((r) => r.status === 'missing' && r.selectedFilingId === null);
  if (missingYears.length > 0) {
    issues.push({
      id: 'missing-financial-year',
      category: 'confirmed-issue',
      severity: 'warning',
      title: `Accounts not present for ${missingYears.map((y) => `FY ${y.displayLabel}`).join(', ')}`,
      explanation:
        'Generating a continuous financial-year sequence reveals gaps where no usable Accounts filing is present in the supplied dataset.',
      affectedFilingIds: [],
      originalValues: missingYears.map((y) => `FY ${y.displayLabel}: absent`),
      handlingDecision:
        'Shown as "Unavailable" (never zero), omitted from line connections, and excluded from consecutive YoY growth calculations.',
      remainingUncertainty:
        'Whether accounts were filed elsewhere, omitted from export, or unavailable cannot be established from this dataset.',
    });
  }

  for (const rev of revisedCases) {
    const origSummary = rev.superseded
      .map(
        (s) =>
          `${s.id} (${s.normalizedFiled ?? s.originalFiled}): rev ${formatCompactInr(s.revenueInr)}, profit ${formatCompactInr(s.profitInr)}`,
      )
      .join('; ');
    issues.push({
      id: `revised-accounts-${rev.financialYear}`,
      category: 'confirmed-issue',
      severity: 'info',
      title: `Revised accounts selected for FY ${formatFinancialYearDisplay(rev.financialYear)}`,
      explanation: `Filing ${rev.selected.id} carries an explicit revision note ("${rev.selected.note ?? 'Revised'}") superseding ${rev.superseded.map((s) => s.id).join(', ')}.`,
      affectedFilingIds: [rev.selected.id, ...rev.superseded.map((s) => s.id)],
      originalValues: [
        `${rev.selected.id} (${rev.selected.normalizedFiled ?? rev.selected.originalFiled}): rev ${formatCompactInr(rev.selected.revenueInr)}, profit ${formatCompactInr(rev.selected.profitInr)}`,
        origSummary,
      ],
      handlingDecision: `Selected ${rev.selected.id} for primary financial metrics while retaining superseded filing(s) in corporate history.`,
      remainingUncertainty: 'Specific accounting line items driving the revision are not included.',
    });
  }

  for (const amb of ambiguousCases) {
    issues.push({
      id: `ambiguous-revision-${amb.financialYear}`,
      category: 'confirmed-issue',
      severity: 'error',
      title: `Ambiguous multiple Accounts filings for FY ${formatFinancialYearDisplay(amb.financialYear)}`,
      explanation: amb.reason,
      affectedFilingIds: amb.candidates.map((c) => c.id),
      originalValues: amb.candidates.map(
        (c) =>
          `${c.id} (${c.normalizedFiled ?? c.originalFiled}): ${c.rawRevenue ?? 'n/a'} ${c.originalUnit ?? ''}`,
      ),
      handlingDecision:
        'Refused to automatically pick the latest filing; marked financial year as ambiguous.',
      remainingUncertainty:
        'Requires primary document verification to establish authoritative accounts.',
    });
  }

  const loanConflicts = detectLoanChronologyConflicts(canonicalFilings);
  for (const pair of loanConflicts) {
    const lender = pair.repaid.lender ?? 'Unknown lender';
    const amt = formatInr(pair.repaid.amountInr);
    issues.push({
      id: `loan-chronology-${pair.repaid.id}`,
      category: 'suspected-anomaly',
      severity: 'warning',
      title: `Potential loan chronology conflict (${pair.repaid.id}${pair.registered ? ` vs ${pair.registered.id}` : ''})`,
      explanation: pair.registered
        ? `Loan repayment ${pair.repaid.id} (${lender}, ${amt}) is dated ${pair.repaid.normalizedFiled}, which precedes potentially related loan registration ${pair.registered.id} (${lender}, ${amt}) dated ${pair.registered.normalizedFiled}. No explicit loan or charge ID links them.`
        : `Loan repayment ${pair.repaid.id} (${lender}, ${amt}) on ${pair.repaid.normalizedFiled} has no earlier matching loan registration in the dataset.`,
      affectedFilingIds: pair.registered ? [pair.repaid.id, pair.registered.id] : [pair.repaid.id],
      originalValues: [
        `${pair.repaid.id}: Loan repaid ${pair.repaid.originalFiled} (${lender}, ${amt})`,
        ...(pair.registered
          ? [
              `${pair.registered.id}: Loan registered ${pair.registered.originalFiled} (${lender}, ${amt})`,
            ]
          : []),
      ],
      handlingDecision:
        'Preserved both dates unchanged without altering chronology, inferring a definite link, or claiming the loan is settled.',
      remainingUncertainty:
        'Whether one filing carries a date typo, relates to a separate facility, or reflects a missing earlier registration is unconfirmed.',
    });
  }

  for (const row of suspiciousRows) {
    issues.push({
      id: `suspicious-movement-${row.financialYear}`,
      category: 'suspected-anomaly',
      severity: 'warning',
      title: `Unusual financial scale movement in FY ${row.displayLabel} (${row.selectedFilingId ?? 'n/a'})`,
      explanation:
        `Reported revenue (${formatInr(row.revenueInr)}) and profit (${formatInr(row.profitInr)}) drop by over 80% from the prior year and rebound over 400% in the following year, while the profit margin (${(row.profitMarginPct ?? 0).toFixed(2)}%) stays consistent with neighboring years.` +
        (hypothetical && hypothetical.financialYear === row.financialYear
          ? ` This pattern supports investigating a possible "lakhs" vs "crores" unit-label error, though it does not prove one occurred.`
          : ''),
      affectedFilingIds: row.selectedFilingId ? [row.selectedFilingId] : [],
      originalValues: [
        `${row.selectedFilingId ?? 'n/a'}: revenue ${row.originalRevenue ?? 'n/a'} ${row.originalUnit ?? ''}, profit ${row.originalProfit ?? 'n/a'} ${row.originalUnit ?? ''}`,
      ],
      handlingDecision:
        'Preserved reported values in the authoritative ledger, flagged affected YoY growth rates, and isolated any crores re-interpretation as an unverified hypothetical option.',
      remainingUncertainty:
        'Without audited statutory PDFs, it cannot be verified whether the figure reflects a unit error or an actual operational contraction.',
    });
  }

  if (ledger.length > 1) {
    const annualReturnFys = new Set(
      canonicalFilings
        .filter((f) => f.form === 'Annual return' && f.financialYear !== null)
        .map((f) => f.financialYear!),
    );
    const missingAnnualFys = ledger
      .map((r) => r.financialYear)
      .filter((fy) => !annualReturnFys.has(fy));

    if (missingAnnualFys.length > 0) {
      issues.push({
        id: 'missing-annual-returns',
        category: 'source-limitation',
        severity: 'info',
        title: `Annual returns not present in dataset for ${missingAnnualFys.length} of ${ledger.length} financial years`,
        explanation: `Annual return records appear only for ${[...annualReturnFys].map(formatFinancialYearDisplay).join(', ') || 'none'}. Annual returns for ${missingAnnualFys.map(formatFinancialYearDisplay).join(', ')} are not present in the supplied dataset.`,
        affectedFilingIds: [],
        originalValues: missingAnnualFys.map(
          (fy) => `FY ${formatFinancialYearDisplay(fy)}: no Annual return in JSON`,
        ),
        handlingDecision:
          'Reported shareholder counts only for years where Annual returns exist; avoided claiming non-filing.',
        remainingUncertainty:
          'Timing of intermediate shareholder changes between reported returns cannot be verified from this dataset.',
      });
    }
  }

  return issues;
}
