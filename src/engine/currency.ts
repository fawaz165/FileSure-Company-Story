import type { FinancialUnit } from './types';

const UNIT_EXPONENTS: Record<FinancialUnit, number> = {
  rupees: 0,
  lakhs: 5,
  crores: 7,
};

/**
 * Scales a finite decimal number by `10^exponent` using string digit shifting
 * so conversions like `6.38 crores` -> `63800000` avoid IEEE-754 float drift.
 * Returns `null` when the resulting integer overflows `Number.MAX_SAFE_INTEGER`.
 */
function scaleDecimalToIntegerInr(value: number, exponent: number): number | null {
  if (Object.is(value, -0) || value === 0) return 0;

  const negative = value < 0;
  const absStr = Math.abs(value).toString();

  let digits: string;
  let decPlaces = 0;

  if (absStr.includes('e') || absStr.includes('E')) {
    const [mantissa = '0', expPart = '0'] = absStr.toLowerCase().split('e');
    const [intPart = '0', fracPart = ''] = mantissa.split('.');
    digits = `${intPart}${fracPart}`;
    decPlaces = fracPart.length - Number(expPart);
  } else {
    const [intPart = '0', fracPart = ''] = absStr.split('.');
    digits = `${intPart}${fracPart}`;
    decPlaces = fracPart.length;
  }

  const netShift = exponent - decPlaces;
  let scaledNum: number;

  if (netShift >= 0) {
    if (digits.length + netShift > 16) {
      return null;
    }
    const padded = `${digits}${'0'.repeat(netShift)}`.replace(/^0+(?=\d)/, '') || '0';
    scaledNum = Number(padded);
  } else {
    const splitAt = digits.length + netShift;
    const intDigits = splitAt > 0 ? digits.slice(0, splitAt) : '0';
    const fracDigits =
      splitAt >= 0 ? digits.slice(splitAt) : `${'0'.repeat(Math.abs(splitAt))}${digits}`;
    scaledNum = Math.round(Number(`${intDigits}.${fracDigits}`));
  }

  const signed = negative ? -scaledNum : scaledNum;
  if (!Number.isFinite(signed) || !Number.isSafeInteger(signed)) {
    return null;
  }
  return signed;
}

export function isSafeInrInteger(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  const rounded = Math.round(value);
  return Number.isSafeInteger(rounded);
}

export function parseFinancialUnit(rawUnit: string): FinancialUnit | null {
  const normalized = rawUnit.trim().toLowerCase();
  if (normalized === 'rupees' || normalized === 'lakhs' || normalized === 'crores') {
    return normalized;
  }
  return null;
}

export type AmountNormalizationResult =
  | {
      valid: true;
      inr: number;
      unit: FinancialUnit;
    }
  | {
      valid: false;
      overflow?: boolean;
      error: string;
    };

/** Converts an amount in `rupees`, `lakhs`, or `crores` to safe integer INR. */
export function normalizeAmountToInr(amount: number, rawUnit: string): AmountNormalizationResult {
  if (!Number.isFinite(amount)) {
    return { valid: false, error: 'Monetary amount must be a finite number.' };
  }
  const unit = parseFinancialUnit(rawUnit);
  if (!unit) {
    return {
      valid: false,
      error: `Unsupported financial unit "${rawUnit}". Expected rupees, lakhs, or crores.`,
    };
  }
  const inr = scaleDecimalToIntegerInr(amount, UNIT_EXPONENTS[unit]);
  if (inr === null) {
    return {
      valid: false,
      overflow: true,
      error: 'Monetary amount exceeds safe integer INR precision.',
    };
  }
  return {
    valid: true,
    inr,
    unit,
  };
}

export function inrToLakhs(inr: number): number {
  return inr / 100_000;
}

export function inrToCrores(inr: number): number {
  return inr / 10_000_000;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

/** Formats INR using Indian comma grouping (`₹11,24,60,000` / `-₹3,10,000`). */
export function formatInr(inr: number | null): string {
  if (inr === null || !Number.isFinite(inr)) return 'Unavailable';
  const sign = inr < 0 ? '-' : '';
  return `${sign}₹${inrFormatter.format(Math.abs(Math.round(inr)))}`;
}

/** Formats INR compactly into Crores (`Cr`), Lakhs (`L`), or full INR for smaller values. */
export function formatCompactInr(inr: number | null): string {
  if (inr === null || !Number.isFinite(inr)) return 'Unavailable';
  const abs = Math.abs(inr);
  const sign = inr < 0 ? '-' : '';

  if (abs >= 10_000_000) {
    return `${sign}₹${inrToCrores(abs).toFixed(2)} Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${inrToLakhs(abs).toFixed(2)} L`;
  }
  return formatInr(inr);
}
