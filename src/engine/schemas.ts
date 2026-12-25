import { z } from 'zod';
import type { KnownFilingForm } from './types';

/** Maximum accepted raw JSON input size in bytes (10 MiB) before parsing. */
export const MAX_INPUT_BYTES = 10 * 1024 * 1024;

/** Guard against excessive per-record schema processing on massive arrays. */
export const MAX_FILINGS_COUNT = 50_000;

export function validateInputByteSize(
  byteLength: number,
): { valid: true } | { valid: false; error: string } {
  if (byteLength > MAX_INPUT_BYTES) {
    const sizeMb = (byteLength / (1024 * 1024)).toFixed(2);
    const limitMb = (MAX_INPUT_BYTES / (1024 * 1024)).toFixed(0);
    return {
      valid: false,
      error: `Input payload (${sizeMb} MB) exceeds maximum allowed ${limitMb} MB limit.`,
    };
  }
  return { valid: true };
}

export const KNOWN_FORMS: ReadonlySet<KnownFilingForm> = new Set<KnownFilingForm>([
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director left',
  'Director joined',
]);

export const RootDatasetSchema = z.object({
  company: z
    .string({ required_error: 'Missing company name.' })
    .trim()
    .min(1, 'Company name cannot be empty.'),
  note: z.string().optional(),
  filings: z
    .array(z.unknown(), { required_error: 'Missing filings array.' })
    .max(MAX_FILINGS_COUNT, `Dataset exceeds maximum supported ${MAX_FILINGS_COUNT} filings.`),
});

export const BaseFilingSchema = z
  .object({
    id: z.string().trim().min(1),
    form: z.string().trim().min(1),
    filed: z.string().trim().min(1),
    financial_year: z.string().trim().nullable().optional(),
    note: z.string().optional(),
  })
  .passthrough();

export const FiniteNumberSchema = z.number().finite();

export const IncorporationPayloadSchema = z.object({
  directors: z.array(z.string().trim().min(1)).optional(),
  capital_inr: z.number().finite().optional(),
});

export const AnnualReturnPayloadSchema = z.object({
  shareholders: z.number().int().nonnegative().optional(),
});

export const ShareAllotmentPayloadSchema = z.object({
  shares: z.number().int().nonnegative().optional(),
  raised_inr: z.number().finite().optional(),
});

export const LoanPayloadSchema = z.object({
  lender: z.string().trim().min(1).optional(),
  amount_inr: z.number().finite().optional(),
});

export const DirectorMovePayloadSchema = z.object({
  name: z.string().trim().min(1).optional(),
});
