import { formatCompactInr, formatInr } from './currency';
import { formatFinancialYearDisplay } from './dates';
import type {
  CorporateEvent,
  CorporateEventKind,
  DiagnosticIssue,
  FinancialYearRow,
  NormalizedFiling,
} from './types';

function mapFormToKind(form: string, isSuperseded: boolean): CorporateEventKind {
  switch (form) {
    case 'Incorporation':
      return 'incorporation';
    case 'Accounts':
      return isSuperseded ? 'accounts-superseded' : 'accounts';
    case 'Annual return':
      return 'annual-return';
    case 'Share allotment':
      return 'share-allotment';
    case 'Loan registered':
      return 'loan-registered';
    case 'Loan repaid':
      return 'loan-repaid';
    case 'Director left':
      return 'director-left';
    case 'Director joined':
      return 'director-joined';
    default:
      return 'unknown';
  }
}

function buildEventCopy(
  filing: NormalizedFiling,
  isSuperseded: boolean,
): { title: string; summary: string } {
  const fyLabel = filing.financialYear
    ? `FY ${formatFinancialYearDisplay(filing.financialYear)}`
    : null;

  switch (filing.form) {
    case 'Incorporation':
      return {
        title: 'Company incorporated',
        summary: `Founding directors: ${filing.directors?.join(', ') ?? 'Not specified'}. Initial capital: ${formatInr(filing.capitalInr)}.`,
      };
    case 'Accounts': {
      const rev = formatCompactInr(filing.revenueInr);
      const prof = formatCompactInr(filing.profitInr);
      const prefix = isSuperseded
        ? `Original accounts (${fyLabel ?? 'n/a'}) — superseded`
        : filing.isRevisedNote
          ? `Revised accounts (${fyLabel ?? 'n/a'})`
          : `Financial accounts (${fyLabel ?? 'n/a'})`;
      return {
        title: prefix,
        summary: `Reported revenue ${rev} and profit ${prof} (source unit: ${filing.originalUnit ?? 'unspecified'}).`,
      };
    }
    case 'Annual return':
      return {
        title: `Annual return (${fyLabel ?? 'n/a'})`,
        summary: `Reported ${filing.shareholders ?? 'unspecified'} shareholders.`,
      };
    case 'Share allotment':
      return {
        title: 'Share allotment',
        summary: `Allotted ${filing.shares?.toLocaleString('en-IN') ?? 'unspecified'} shares raising ${formatInr(filing.raisedInr)}.`,
      };
    case 'Loan registered':
      return {
        title: 'Loan registered',
        summary: `Lender: ${filing.lender ?? 'Unspecified'}, amount: ${formatInr(filing.amountInr)}.`,
      };
    case 'Loan repaid':
      return {
        title: 'Loan repaid filing',
        summary: `Lender: ${filing.lender ?? 'Unspecified'}, amount: ${formatInr(filing.amountInr)}.`,
      };
    case 'Director left':
      return {
        title: 'Director resignation',
        summary: `${filing.directorName ?? 'Director'} ceased to be a director.`,
      };
    case 'Director joined':
      return {
        title: 'Director appointment',
        summary: `${filing.directorName ?? 'Director'} appointed as a director.`,
      };
    default:
      return {
        title: filing.form,
        summary: `Generic corporate filing${fyLabel ? ` (${fyLabel})` : ''}.`,
      };
  }
}

/**
 * Builds a chronological corporate event timeline ordered by normalized filing date.
 * Preserves same-day ordering and keeps both original and revised Accounts visible.
 */
export function buildCorporateTimeline(
  canonicalFilings: NormalizedFiling[],
  ledger: FinancialYearRow[],
  diagnostics: DiagnosticIssue[],
): CorporateEvent[] {
  const supersededIds = new Set(ledger.flatMap((row) => row.supersededFilingIds));
  const flaggedIds = new Set(
    diagnostics
      .filter((d) => d.severity !== 'info' || d.id.startsWith('revised-accounts'))
      .flatMap((d) => d.affectedFilingIds),
  );

  const dateCounts = new Map<string, number>();
  for (const f of canonicalFilings) {
    if (f.normalizedFiled) {
      dateCounts.set(f.normalizedFiled, (dateCounts.get(f.normalizedFiled) ?? 0) + 1);
    }
  }

  const sorted = [...canonicalFilings].sort((a, b) => {
    if (a.normalizedFiled && b.normalizedFiled) {
      if (a.normalizedFiled !== b.normalizedFiled) {
        return a.normalizedFiled.localeCompare(b.normalizedFiled);
      }
      return a.rawIndex - b.rawIndex;
    }
    if (a.normalizedFiled) return -1;
    if (b.normalizedFiled) return 1;
    return a.rawIndex - b.rawIndex;
  });

  return sorted.map((filing) => {
    const isSuperseded = supersededIds.has(filing.id);
    const { title, summary } = buildEventCopy(filing, isSuperseded);
    return {
      eventKey: `${filing.id}-${filing.rawIndex}`,
      filingId: filing.id,
      form: filing.form,
      kind: mapFormToKind(filing.form, isSuperseded),
      filingDate: filing.normalizedFiled,
      originalFiled: filing.originalFiled,
      financialYear: filing.financialYear,
      title,
      summary,
      isSuperseded,
      isSameDayGroup: filing.normalizedFiled
        ? (dateCounts.get(filing.normalizedFiled) ?? 0) > 1
        : false,
      hasDataFlag: filing.hasIdConflict || !filing.dateValid || flaggedIds.has(filing.id),
      duplicateCount: filing.duplicateCount,
    };
  });
}
