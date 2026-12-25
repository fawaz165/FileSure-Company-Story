import { isSafeInrInteger, normalizeAmountToInr, parseFinancialUnit } from './currency';
import { parseFinancialYear, parseStrictDate } from './dates';
import {
  AnnualReturnPayloadSchema,
  BaseFilingSchema,
  DirectorMovePayloadSchema,
  FiniteNumberSchema,
  IncorporationPayloadSchema,
  KNOWN_FORMS,
  LoanPayloadSchema,
  MAX_FILINGS_COUNT,
  RootDatasetSchema,
  ShareAllotmentPayloadSchema,
  validateInputByteSize,
} from './schemas';
import type { KnownFilingForm, NormalizedFiling, RecoverableRecordError } from './types';

export interface NormalizeDatasetOutcome {
  isFatal: boolean;
  fatalError: string | null;
  companyName: string;
  datasetNote: string | null;
  rawRecordCount: number;
  normalizedFilings: NormalizedFiling[];
  recoverableErrors: RecoverableRecordError[];
}

/**
 * Detects explicit revision notes while rejecting negated phrasing such as
 * "Not revised.", "No revision", "Never revised", or "Unrevised".
 */
export function isExplicitRevisionNote(note: string | null | undefined): boolean {
  if (!note) return false;
  const trimmed = note.trim();
  if (!trimmed) return false;
  if (
    /\b(?:not|no|never|non)[-\s]+(?:a\s+)?(?:revised|revision)\b/i.test(trimmed) ||
    /\bunrevised\b/i.test(trimmed)
  ) {
    return false;
  }
  return (
    /^(?:revised|revision)\b/i.test(trimmed) ||
    /\b(?:revised\s+(?:accounts|filing|statement|figures)|is\s+revised)\b/i.test(trimmed)
  );
}

function parseJsonInput(
  input: unknown,
): { ok: true; data: unknown } | { ok: false; error: string } {
  if (typeof input !== 'string') {
    return { ok: true, data: input };
  }
  const byteLength = new TextEncoder().encode(input).length;
  const sizeCheck = validateInputByteSize(byteLength);
  if (!sizeCheck.valid) {
    return { ok: false, error: sizeCheck.error };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Input JSON is empty.' };
  }
  try {
    return { ok: true, data: JSON.parse(trimmed) as unknown };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    return { ok: false, error: `Malformed JSON: ${message}` };
  }
}

function extractRecordId(raw: unknown): string | null {
  if (typeof raw === 'object' && raw !== null && 'id' in raw) {
    const idVal = (raw as Record<string, unknown>).id;
    return typeof idVal === 'string' && idVal.trim().length > 0 ? idVal.trim() : null;
  }
  return null;
}

/**
 * Validates root JSON structure and normalizes each filing individually so a single
 * malformed record produces a recoverable error rather than failing the whole dataset.
 */
export function normalizeDataset(input: unknown): NormalizeDatasetOutcome {
  const parsedJson = parseJsonInput(input);
  if (!parsedJson.ok) {
    return {
      isFatal: true,
      fatalError: parsedJson.error,
      companyName: '',
      datasetNote: null,
      rawRecordCount: 0,
      normalizedFilings: [],
      recoverableErrors: [],
    };
  }

  // Pre-check raw array length before invoking Zod collection validation.
  const rawObj = parsedJson.data;
  if (
    typeof rawObj === 'object' &&
    rawObj !== null &&
    'filings' in rawObj &&
    Array.isArray((rawObj as Record<string, unknown>).filings) &&
    ((rawObj as Record<string, unknown>).filings as unknown[]).length > MAX_FILINGS_COUNT
  ) {
    return {
      isFatal: true,
      fatalError: `Dataset exceeds maximum supported ${MAX_FILINGS_COUNT} filings.`,
      companyName: '',
      datasetNote: null,
      rawRecordCount: 0,
      normalizedFilings: [],
      recoverableErrors: [],
    };
  }

  const rootResult = RootDatasetSchema.safeParse(rawObj);
  if (!rootResult.success) {
    const firstIssue = rootResult.error.issues[0];
    return {
      isFatal: true,
      fatalError: firstIssue
        ? `Invalid dataset structure (${firstIssue.path.join('.') || 'root'}): ${firstIssue.message}`
        : 'Invalid dataset structure.',
      companyName: '',
      datasetNote: null,
      rawRecordCount: 0,
      normalizedFilings: [],
      recoverableErrors: [],
    };
  }

  const { company, note, filings } = rootResult.data;
  const normalizedFilings: NormalizedFiling[] = [];
  const recoverableErrors: RecoverableRecordError[] = [];

  filings.forEach((rawItem, rawIndex) => {
    const baseResult = BaseFilingSchema.safeParse(rawItem);
    if (!baseResult.success) {
      const reason = baseResult.error.issues
        .map((i) => `${i.path.join('.') || 'record'}: ${i.message}`)
        .join('; ');
      recoverableErrors.push({
        rawIndex,
        filingId: extractRecordId(rawItem),
        reason,
        original: rawItem,
      });
      return;
    }

    const base = baseResult.data;
    const dateRes = parseStrictDate(base.filed);
    const fyRaw = base.financial_year ?? null;
    const fyRes = fyRaw !== null ? parseFinancialYear(fyRaw) : null;
    const isKnownForm = KNOWN_FORMS.has(base.form as KnownFilingForm);

    const record: NormalizedFiling = {
      id: base.id,
      form: base.form,
      isKnownForm,
      rawIndex,
      originalFiled: base.filed,
      normalizedFiled: dateRes.valid ? dateRes.iso : null,
      dateFormat: dateRes.valid ? dateRes.format : null,
      dateValid: dateRes.valid,
      dateError: dateRes.valid ? null : dateRes.error,
      financialYear: fyRes && fyRes.valid ? fyRes.canonical : fyRaw,
      financialYearValid: fyRes === null ? true : fyRes.valid,
      note: base.note ?? null,
      isRevisedNote: isExplicitRevisionNote(base.note),
      originalUnit: null,
      normalizedUnit: null,
      unitValid: true,
      rawRevenue: null,
      rawProfit: null,
      revenueInr: null,
      profitInr: null,
      hasMissingFinancials: false,
      hasMonetaryOverflow: false,
      directors: null,
      capitalInr: null,
      shareholders: null,
      shares: null,
      raisedInr: null,
      lender: null,
      amountInr: null,
      directorName: null,
      duplicateCount: 1,
      duplicateOccurrences: [
        {
          rawIndex,
          originalFiled: base.filed,
          dateFormat: dateRes.valid ? dateRes.format : null,
        },
      ],
      hasIdConflict: false,
      rawRecord: { ...base },
    };

    populateFormSpecificFields(record, base);
    normalizedFilings.push(record);
  });

  return {
    isFatal: false,
    fatalError: null,
    companyName: company,
    datasetNote: note ?? null,
    rawRecordCount: filings.length,
    normalizedFilings,
    recoverableErrors,
  };
}

function safePositiveOrSignedInr(val: number | undefined, record: NormalizedFiling): number | null {
  if (val === undefined) return null;
  if (!isSafeInrInteger(val)) {
    record.hasMonetaryOverflow = true;
    return null;
  }
  return Math.round(val);
}

function populateFormSpecificFields(record: NormalizedFiling, raw: Record<string, unknown>): void {
  switch (record.form) {
    case 'Accounts': {
      record.originalUnit = typeof raw.unit === 'string' ? raw.unit : null;
      record.normalizedUnit = record.originalUnit ? parseFinancialUnit(record.originalUnit) : null;
      record.unitValid = record.originalUnit !== null && record.normalizedUnit !== null;

      // Validate revenue and profit independently so one invalid field does not wipe the other.
      const revParsed = FiniteNumberSchema.safeParse(raw.revenue);
      const profParsed = FiniteNumberSchema.safeParse(raw.profit);

      record.rawRevenue = revParsed.success ? revParsed.data : null;
      record.rawProfit = profParsed.success ? profParsed.data : null;
      record.hasMissingFinancials = record.rawRevenue === null || record.rawProfit === null;

      if (record.unitValid && record.originalUnit) {
        if (record.rawRevenue !== null) {
          const revRes = normalizeAmountToInr(record.rawRevenue, record.originalUnit);
          if (revRes.valid) {
            record.revenueInr = revRes.inr;
          } else if (revRes.overflow) {
            record.hasMonetaryOverflow = true;
          }
        }
        if (record.rawProfit !== null) {
          const profRes = normalizeAmountToInr(record.rawProfit, record.originalUnit);
          if (profRes.valid) {
            record.profitInr = profRes.inr;
          } else if (profRes.overflow) {
            record.hasMonetaryOverflow = true;
          }
        }
      }
      break;
    }
    case 'Incorporation': {
      const parsed = IncorporationPayloadSchema.safeParse(raw);
      if (parsed.success) {
        record.directors = parsed.data.directors ?? null;
        record.capitalInr = safePositiveOrSignedInr(parsed.data.capital_inr, record);
      }
      break;
    }
    case 'Annual return': {
      const parsed = AnnualReturnPayloadSchema.safeParse(raw);
      if (parsed.success) {
        record.shareholders = parsed.data.shareholders ?? null;
      }
      break;
    }
    case 'Share allotment': {
      const parsed = ShareAllotmentPayloadSchema.safeParse(raw);
      if (parsed.success) {
        record.shares = parsed.data.shares ?? null;
        record.raisedInr = safePositiveOrSignedInr(parsed.data.raised_inr, record);
      }
      break;
    }
    case 'Loan registered':
    case 'Loan repaid': {
      const parsed = LoanPayloadSchema.safeParse(raw);
      if (parsed.success) {
        record.lender = parsed.data.lender ?? null;
        record.amountInr = safePositiveOrSignedInr(parsed.data.amount_inr, record);
      }
      break;
    }
    case 'Director left':
    case 'Director joined': {
      const parsed = DirectorMovePayloadSchema.safeParse(raw);
      if (parsed.success) {
        record.directorName = parsed.data.name ?? null;
      }
      break;
    }
    default:
      break;
  }
}
