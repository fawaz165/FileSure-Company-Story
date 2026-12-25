import { deduplicateFilings } from './deduplicate';
import { buildDiagnostics } from './diagnostics';
import { buildFinancialLedgerAndOverview } from './financials';
import { buildCompanyNarrative } from './narrative';
import { normalizeDataset } from './normalize';
import { buildCorporateTimeline } from './timeline';
import type { CompanyAnalysisResult } from './types';

/**
 * Pure entry point that validates, normalizes, deduplicates, analyzes financials,
 * detects data-quality issues, constructs the timeline, and generates a one-minute narrative.
 */
export function analyzeCompanyFilings(input: unknown): CompanyAnalysisResult {
  const norm = normalizeDataset(input);
  if (norm.isFatal) {
    return {
      isFatal: true,
      fatalError: norm.fatalError,
      overview: null,
      ledger: [],
      hypothetical: null,
      timeline: [],
      diagnostics: [
        {
          id: 'fatal-dataset-error',
          category: 'fatal-error',
          severity: 'error',
          title: 'Dataset could not be parsed',
          explanation: norm.fatalError ?? 'Fatal validation failure.',
          affectedFilingIds: [],
          originalValues: [],
          handlingDecision: 'Stopped processing and displayed validation error.',
          remainingUncertainty:
            'Provide valid JSON matching the expected company filings structure.',
        },
      ],
      normalizedFilings: [],
      recoverableErrors: [],
      narrative: null,
    };
  }

  const dedup = deduplicateFilings(norm.normalizedFilings);
  const fin = buildFinancialLedgerAndOverview(
    norm.companyName,
    norm.datasetNote,
    dedup.canonicalFilings,
    norm.rawRecordCount,
    dedup.uniqueFilingIdCount,
    norm.recoverableErrors.length,
  );

  const diagnostics = buildDiagnostics({
    canonicalFilings: dedup.canonicalFilings,
    recoverableErrors: norm.recoverableErrors,
    equivalentDuplicateGroups: dedup.equivalentDuplicateGroups,
    conflictingIdGroups: dedup.conflictingIdGroups,
    ledger: fin.ledger,
    revisedCases: fin.revisedCases,
    ambiguousCases: fin.ambiguousCases,
    suspiciousRows: fin.suspiciousRows,
    hypothetical: fin.hypothetical,
    rawRecordCount: norm.rawRecordCount,
  });

  const timeline = buildCorporateTimeline(dedup.canonicalFilings, fin.ledger, diagnostics);
  const narrative = buildCompanyNarrative(
    fin.overview,
    fin.ledger,
    timeline,
    diagnostics,
    fin.hypothetical,
  );

  return {
    isFatal: false,
    fatalError: null,
    overview: fin.overview,
    ledger: fin.ledger,
    hypothetical: fin.hypothetical,
    timeline,
    diagnostics,
    normalizedFilings: dedup.canonicalFilings,
    recoverableErrors: norm.recoverableErrors,
    narrative,
  };
}
