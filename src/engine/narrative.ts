import { formatCompactInr, formatInr } from './currency';
import { formatFinancialYearDisplay } from './dates';
import type {
  CompanyNarrative,
  CorporateEvent,
  DiagnosticIssue,
  FinancialOverview,
  FinancialYearRow,
  HypotheticalInterpretation,
} from './types';

/**
 * Generates a concise, deterministic one-minute business story strictly grounded in
 * normalized records and explicit data caveats.
 */
export function buildCompanyNarrative(
  overview: FinancialOverview,
  ledger: FinancialYearRow[],
  timeline: CorporateEvent[],
  diagnostics: DiagnosticIssue[],
  hypothetical: HypotheticalInterpretation | null,
): CompanyNarrative {
  const company = overview.companyName;

  if (overview.rawRecordCount === 0) {
    const emptyText = `${company} has no filing records in the supplied dataset, so no financial trajectory or corporate events can be summarized.`;
    return {
      headline: `${company}: No filing records available`,
      formation: 'No incorporation filing is present in the supplied dataset.',
      financialTrajectory: 'No financial accounts are available.',
      financingAndLeadership: 'No share, loan, or director events are present.',
      latestPerformance: 'Latest financial figures are unavailable.',
      dataLimitations: 'The supplied dataset is empty.',
      fullText: emptyText,
    };
  }

  const incEvent = timeline.find((e) => e.kind === 'incorporation');
  const capMatch = incEvent ? /Initial capital:\s*([^.]+)\.?/i.exec(incEvent.summary) : null;
  const capitalClause = capMatch ? ` (initial capital: ${capMatch[1]?.trim()})` : '';
  const formation = overview.incorporationDate
    ? `${company} was incorporated on ${overview.incorporationDate} with founding directors ${overview.foundingDirectors.join(' and ') || 'not specified'}${capitalClause}.`
    : `${company} has ${overview.rawRecordCount} raw filings in the supplied dataset, though no incorporation filing was found.`;

  const available = ledger.filter((r) => r.status === 'available');
  const firstRow = available[0];
  const lossYears = available.filter((r) => r.profitInr !== null && r.profitInr < 0);
  const missingLabels = overview.missingFinancialYears.map(
    (fy) => `FY ${formatFinancialYearDisplay(fy)}`,
  );

  let financialTrajectory = 'No usable financial accounts are available in the supplied dataset.';
  if (firstRow && available.length > 0) {
    const lossClause =
      lossYears.length > 0
        ? ` Reported losses occurred in ${lossYears.map((r) => `FY ${r.displayLabel} (${formatCompactInr(r.profitInr)})`).join(' and ')}.`
        : '';
    const gapClause =
      missingLabels.length > 0
        ? ` Accounts are not present in the dataset for ${missingLabels.join(', ')}.`
        : '';
    financialTrajectory =
      `Accounts cover ${overview.yearsWithAccounts} of ${overview.totalFinancialYears} financial years ` +
      `from FY ${ledger[0]?.displayLabel ?? firstRow.displayLabel} (revenue ${formatCompactInr(firstRow.revenueInr)}, profit ${formatCompactInr(firstRow.profitInr)}).` +
      lossClause +
      gapClause;
  }

  const allotment = timeline.find((e) => e.kind === 'share-allotment');
  const loans = timeline.filter((e) => e.kind === 'loan-registered' || e.kind === 'loan-repaid');
  const directorChanges = timeline.filter(
    (e) => e.kind === 'director-left' || e.kind === 'director-joined',
  );

  const financingParts: string[] = [];
  if (allotment) {
    financingParts.push(
      `On ${allotment.filingDate ?? allotment.originalFiled}, ${allotment.summary.charAt(0).toLowerCase()}${allotment.summary.slice(1)}`,
    );
  }
  if (loans.length > 0) {
    const hasLoanConflict = diagnostics.some((d) => d.id.startsWith('loan-chronology'));
    financingParts.push(
      hasLoanConflict
        ? `Loan filings include a registration and a repayment sharing the same lender and amount, though the repayment date precedes the registration date and remains unverified.`
        : `${loans.length} loan filing(s) appear in the corporate record.`,
    );
  }
  if (directorChanges.length > 0) {
    financingParts.push(
      `Current tracked directors from available filings: ${overview.currentDirectors.join(', ') || 'none recorded'}.`,
    );
  }
  if (overview.latestKnownShareholders !== null && overview.latestKnownShareholdersFy) {
    financingParts.push(
      `The latest annual return in the dataset (FY ${formatFinancialYearDisplay(overview.latestKnownShareholdersFy)}) reports ${overview.latestKnownShareholders} shareholders.`,
    );
  }
  const financingAndLeadership =
    financingParts.length > 0
      ? financingParts.join(' ')
      : 'No share allotment, loan, or director-change filings appear in the supplied records.';

  const latestPerformance =
    overview.latestFinancialYear !== null
      ? `In the latest reported period (FY ${formatFinancialYearDisplay(overview.latestFinancialYear)}), revenue was ${formatCompactInr(overview.latestRevenueInr)} (${formatInr(overview.latestRevenueInr)}) with profit of ${formatCompactInr(overview.latestProfitInr)} (${overview.latestProfitMarginPct !== null ? `${overview.latestProfitMarginPct.toFixed(2)}% margin` : 'margin unavailable'}).`
      : 'Latest financial performance cannot be determined because no valid Accounts filings are available.';

  const caveatBits: string[] = [];
  if (missingLabels.length > 0) {
    caveatBits.push(`${missingLabels.join(', ')} accounts are unavailable`);
  }
  if (diagnostics.some((d) => d.id.startsWith('revised-accounts'))) {
    caveatBits.push('revised accounts supersede an earlier filing');
  }
  if (hypothetical) {
    caveatBits.push(
      `FY ${hypothetical.displayLabel} figures (${formatCompactInr(hypothetical.reportedRevenueInr)} revenue) show an unverified scale anomaly relative to neighboring years`,
    );
  }
  if (diagnostics.some((d) => d.id.startsWith('loan-chronology'))) {
    caveatBits.push('loan filing dates show an unresolved chronology conflict');
  }

  const dataLimitations =
    caveatBits.length > 0
      ? `Key caveats: ${caveatBits.join('; ')}.`
      : 'No major data-quality anomalies were detected in the supplied filings.';

  const headline =
    overview.latestFinancialYear !== null
      ? `${company}: ${formatCompactInr(overview.latestRevenueInr)} latest revenue (FY ${formatFinancialYearDisplay(overview.latestFinancialYear)})`
      : `${company}: Corporate filing overview`;

  const fullText = [
    formation,
    financialTrajectory,
    financingAndLeadership,
    latestPerformance,
    dataLimitations,
  ].join(' ');

  return {
    headline,
    formation,
    financialTrajectory,
    financingAndLeadership,
    latestPerformance,
    dataLimitations,
    fullText,
  };
}
