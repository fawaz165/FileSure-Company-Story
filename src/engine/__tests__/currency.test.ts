import { describe, expect, it } from 'vitest';
import {
  formatCompactInr,
  formatInr,
  inrToCrores,
  inrToLakhs,
  normalizeAmountToInr,
} from '../currency';

describe('normalizeAmountToInr', () => {
  it('converts rupees, lakhs, and crores into exact INR without float drift', () => {
    expect(normalizeAmountToInr(1840000, 'rupees')).toEqual({
      valid: true,
      inr: 1840000,
      unit: 'rupees',
    });
    expect(normalizeAmountToInr(-310000, 'rupees')).toEqual({
      valid: true,
      inr: -310000,
      unit: 'rupees',
    });
    expect(normalizeAmountToInr(96.4, 'lakhs')).toEqual({
      valid: true,
      inr: 9640000,
      unit: 'lakhs',
    });
    expect(normalizeAmountToInr(412.9, 'lakhs')).toEqual({
      valid: true,
      inr: 41290000,
      unit: 'lakhs',
    });
    expect(normalizeAmountToInr(6.38, 'crores')).toEqual({
      valid: true,
      inr: 63800000,
      unit: 'crores',
    });
    expect(normalizeAmountToInr(0.54, 'crores')).toEqual({
      valid: true,
      inr: 5400000,
      unit: 'crores',
    });
    expect(normalizeAmountToInr(1.13, 'crores')).toEqual({
      valid: true,
      inr: 11300000,
      unit: 'crores',
    });
    expect(normalizeAmountToInr(8.91, 'lakhs')).toEqual({
      valid: true,
      inr: 891000,
      unit: 'lakhs',
    });
    expect(normalizeAmountToInr(0.77, 'lakhs')).toEqual({ valid: true, inr: 77000, unit: 'lakhs' });
    expect(normalizeAmountToInr(1124.6, 'lakhs')).toEqual({
      valid: true,
      inr: 112460000,
      unit: 'lakhs',
    });
  });

  it('rejects unsupported financial units, non-finite amounts, and unsafe integer overflows', () => {
    expect(normalizeAmountToInr(100, 'usd').valid).toBe(false);
    expect(normalizeAmountToInr(100, 'millions').valid).toBe(false);
    expect(normalizeAmountToInr(Number.NaN, 'lakhs').valid).toBe(false);
    expect(normalizeAmountToInr(Number.POSITIVE_INFINITY, 'crores').valid).toBe(false);

    const overflow = normalizeAmountToInr(1e12, 'crores');
    expect(overflow.valid).toBe(false);
    if (!overflow.valid) {
      expect(overflow.overflow).toBe(true);
    }

    const unsafePrec = normalizeAmountToInr(9007199254740992, 'rupees');
    expect(unsafePrec.valid).toBe(false);
  });
});

describe('Indian currency formatting and unit helpers', () => {
  it('converts INR to lakhs and crores accurately', () => {
    expect(inrToLakhs(112460000)).toBe(1124.6);
    expect(inrToCrores(112460000)).toBe(11.246);
  });

  it('formats full INR amounts with Indian digit grouping and explicit negative sign', () => {
    expect(formatInr(112460000)).toBe('₹11,24,60,000');
    expect(formatInr(-310000)).toBe('-₹3,10,000');
    expect(formatInr(null)).toBe('Unavailable');
  });

  it('formats compact Indian abbreviations (L / Cr) cleanly', () => {
    expect(formatCompactInr(112460000)).toBe('₹11.25 Cr');
    expect(formatCompactInr(891000)).toBe('₹8.91 L');
    expect(formatCompactInr(-2260000)).toBe('-₹22.60 L');
    expect(formatCompactInr(null)).toBe('Unavailable');
  });
});
