import { formatInr } from './currency';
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
 * Generates a concise (~80–120 word) deterministic business summary grounded in
 * normalized records without repeating KPI card metrics verbatim.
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
  const capitalClause = capMatch ? ` with ${capMatch[1]?.trim()} initial capital` : '';
  const formation = overview.incorporationDate
    ? `${company} was incorporated on ${overview.incorporationDate} by ${overview.foundingDirectors.join(' and ') || 'unspecified founders'}${capitalClause}.`
    : `${company} appears in ${overview.rawRecordCount} raw filings without an incorporation record.`;

  const available = ledger.filter((r) => r.status === 'available');
  const firstRow = available[0];
  const lossYears = available.filter((r) => r.profitInr !== null && r.profitInr < 0);
  const profitableYears = available.filter((r) => r.profitInr !== null && r.profitInr > 0);
  const missingLabels = overview.missingFinancialYears.map(
    (fy) => `FY ${formatFinancialYearDisplay(fy)}`,
  );

  let financialTrajectory = 'No usable financial accounts are available in the supplied records.';
  if (firstRow && available.length > 0) {
    const lossClause =
      lossYears.length > 0
        ? ` after early losses in ${lossYears.map((r) => `FY ${r.displayLabel}`).join(' and ')}`
        : '';
    financialTrajectory =
      `Between FY ${ledger[0]?.displayLabel ?? firstRow.displayLabel} and FY ${overview.latestFinancialYear ? formatFinancialYearDisplay(overview.latestFinancialYear) : firstRow.displayLabel}, ` +
      `the business reported net profit in ${profitableYears.length} of ${available.length} accounted periods${lossClause}.`;
  }

  const allotment = timeline.find((e) => e.kind === 'share-allotment');
  const loans = timeline.filter((e) => e.kind === 'loan-registered' || e.kind === 'loan-repaid');
  const directorLeft = timeline.filter((e) => e.kind === 'director-left');
  const directorJoined = timeline.filter((e) => e.kind === 'director-joined');

  const corpBits: string[] = [];
  if (allotment) {
    corpBits.push(
      `raised equity via share allotment (${allotment.filingDate ?? allotment.originalFiled})`,
    );
  }
  if (loans.length > 0) {
    corpBits.push(`recorded ${loans.length} bank-loan filing(s)`);
  }
  if (directorLeft.length > 0 || directorJoined.length > 0) {
    corpBits.push(
      `transitioned directorship to ${overview.currentDirectors.join(' and ') || 'updated board'}`,
    );
  }
  const financingAndLeadership =
    corpBits.length > 0
      ? `Corporate milestones include ${corpBits.join(', ')}.`
      : 'No share allotment, loan, or director changes appear in the supplied filings.';

  const latestRow = available[available.length - 1];
  const isPeakRevenue =
    latestRow?.revenueInr !== null &&
    latestRow?.revenueInr !== undefined &&
    available.every((r) => (r.revenueInr ?? -Infinity) <= (latestRow.revenueInr ?? 0));

  const latestPerformance =
    overview.latestFinancialYear !== null
      ? `FY ${formatFinancialYearDisplay(overview.latestFinancialYear)} marks ${isPeakRevenue ? 'the highest reported scale' : 'the latest reported period'}, with shareholder records last updated in FY ${overview.latestKnownShareholdersFy ? formatFinancialYearDisplay(overview.latestKnownShareholdersFy) : 'earlier filings'}.`
      : 'Latest financial performance is unavailable.';

  const caveatBits: string[] = [];
  if (missingLabels.length > 0) {
    caveatBits.push(`${missingLabels.join(', ')} accounts are absent`);
  }
  const revisedDiag = diagnostics.find((d) => d.id.startsWith('revised-accounts-'));
  if (revisedDiag) {
    const revFy = revisedDiag.id.replace('revised-accounts-', '');
    caveatBits.push(
      `revised accounts supersede an original FY ${formatFinancialYearDisplay(revFy)} filing`,
    );
  }
  if (hypothetical) {
    caveatBits.push(
      `FY ${hypothetical.displayLabel} shows an unverified unit-scale drop (${formatInr(hypothetical.reportedRevenueInr)} reported)`,
    );
  }
  if (diagnostics.some((d) => d.id.startsWith('loan-chronology'))) {
    caveatBits.push('loan filings carry an unresolved date inversion');
  }

  const dataLimitations =
    caveatBits.length > 0
      ? `Caveats: ${caveatBits.join('; ')}.`
      : 'No major data-quality anomalies were detected in the supplied filings.';

  const headline =
    overview.latestFinancialYear !== null
      ? `${company} — FY ${formatFinancialYearDisplay(ledger[0]?.financialYear ?? overview.latestFinancialYear)} to FY ${formatFinancialYearDisplay(overview.latestFinancialYear)}`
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
