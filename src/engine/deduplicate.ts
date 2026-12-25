import type { NormalizedFiling } from './types';

export interface EquivalentDuplicateGroup {
  filingId: string;
  canonical: NormalizedFiling;
  occurrences: NormalizedFiling[];
}

export interface ConflictingDuplicateGroup {
  filingId: string;
  occurrences: NormalizedFiling[];
  differingFields: string[];
}

export interface DeduplicationOutcome {
  canonicalFilings: NormalizedFiling[];
  equivalentDuplicateGroups: EquivalentDuplicateGroup[];
  conflictingIdGroups: ConflictingDuplicateGroup[];
  uniqueFilingIdCount: number;
}

const KNOWN_SIGNATURE_RAW_KEYS = new Set([
  'id',
  'form',
  'filed',
  'financial_year',
  'note',
  'unit',
  'revenue',
  'profit',
  'directors',
  'capital_inr',
  'shareholders',
  'shares',
  'raised_inr',
  'lender',
  'amount_inr',
  'name',
]);

function canonicalizeValue(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map(canonicalizeValue);
  }
  if (val !== null && typeof val === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(val as Record<string, unknown>).sort()) {
      sorted[key] = canonicalizeValue((val as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return val;
}

function extractExtraFields(rawRecord: Record<string, unknown>): Record<string, unknown> {
  const extra: Record<string, unknown> = {};
  for (const key of Object.keys(rawRecord).sort()) {
    if (!KNOWN_SIGNATURE_RAW_KEYS.has(key)) {
      extra[key] = canonicalizeValue(rawRecord[key]);
    }
  }
  return extra;
}

/**
 * Builds a semantic fingerprint of a normalized filing that ignores raw date format
 * differences (`29/10/2019` vs `2019-10-29`) while preserving all known and additional fields.
 */
function buildSemanticSignature(f: NormalizedFiling): Record<string, unknown> {
  return {
    form: f.form,
    filed: f.normalizedFiled ?? f.originalFiled.trim(),
    financialYear: f.financialYear,
    note: f.note,
    unit: f.normalizedUnit ?? f.originalUnit,
    revenueInr: f.revenueInr ?? f.rawRevenue,
    profitInr: f.profitInr ?? f.rawProfit,
    directors: f.directors,
    capitalInr: f.capitalInr,
    shareholders: f.shareholders,
    shares: f.shares,
    raisedInr: f.raisedInr,
    lender: f.lender,
    amountInr: f.amountInr,
    directorName: f.directorName,
    extraFields: extractExtraFields(f.rawRecord),
  };
}

function findDifferingFields(records: NormalizedFiling[]): string[] {
  const first = records[0];
  if (!first) return [];
  const baseSig = buildSemanticSignature(first);
  const diffs = new Set<string>();

  for (let i = 1; i < records.length; i += 1) {
    const sig = buildSemanticSignature(records[i]!);
    for (const key of Object.keys(baseSig)) {
      if (JSON.stringify(baseSig[key]) !== JSON.stringify(sig[key])) {
        diffs.add(key);
      }
    }
  }
  return [...diffs];
}

/**
 * Groups records by `id` after date normalization. Equivalent duplicates collapse into one
 * canonical record while preserving audit occurrences; conflicting duplicates are flagged and
 * kept visible without silently discarding conflicting variants.
 */
export function deduplicateFilings(filings: NormalizedFiling[]): DeduplicationOutcome {
  const byId = new Map<string, NormalizedFiling[]>();
  for (const filing of filings) {
    const list = byId.get(filing.id);
    if (list) {
      list.push(filing);
    } else {
      byId.set(filing.id, [filing]);
    }
  }

  const canonicalFilings: NormalizedFiling[] = [];
  const equivalentDuplicateGroups: EquivalentDuplicateGroup[] = [];
  const conflictingIdGroups: ConflictingDuplicateGroup[] = [];

  for (const [filingId, group] of byId.entries()) {
    if (group.length === 1) {
      canonicalFilings.push(group[0]!);
      continue;
    }

    const differingFields = findDifferingFields(group);
    if (differingFields.length === 0) {
      const primary: NormalizedFiling = {
        ...group[0]!,
        duplicateCount: group.length,
        duplicateOccurrences: group.flatMap((g) => g.duplicateOccurrences),
      };
      canonicalFilings.push(primary);
      equivalentDuplicateGroups.push({
        filingId,
        canonical: primary,
        occurrences: group,
      });
    } else {
      for (const occurrence of group) {
        canonicalFilings.push({
          ...occurrence,
          hasIdConflict: true,
        });
      }
      conflictingIdGroups.push({
        filingId,
        occurrences: group,
        differingFields,
      });
    }
  }

  return {
    canonicalFilings,
    equivalentDuplicateGroups,
    conflictingIdGroups,
    uniqueFilingIdCount: byId.size,
  };
}
