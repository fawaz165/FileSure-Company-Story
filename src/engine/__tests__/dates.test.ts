import { describe, expect, it } from 'vitest';
import {
  formatFinancialYearDisplay,
  generateContinuousFinancialYears,
  parseFinancialYear,
  parseStrictDate,
} from '../dates';

describe('parseStrictDate', () => {
  it('parses valid ISO YYYY-MM-DD dates without timezone shift', () => {
    const res = parseStrictDate('2019-10-29');
    expect(res).toEqual({
      valid: true,
      iso: '2019-10-29',
      year: 2019,
      month: 10,
      day: 29,
      format: 'iso',
      original: '2019-10-29',
    });
  });

  it('parses valid DD/MM/YYYY dates and normalizes to ISO', () => {
    const res = parseStrictDate('29/10/2019');
    expect(res).toEqual({
      valid: true,
      iso: '2019-10-29',
      year: 2019,
      month: 10,
      day: 29,
      format: 'dmy',
      original: '29/10/2019',
    });
  });

  it('handles leap years accurately (2000, 2020 valid; 1900, 2019 invalid)', () => {
    expect(parseStrictDate('2020-02-29').valid).toBe(true);
    expect(parseStrictDate('29/02/2000').valid).toBe(true);
    expect(parseStrictDate('2019-02-29').valid).toBe(false);
    expect(parseStrictDate('29/02/1900').valid).toBe(false);
  });

  it('rejects invalid calendar dates and unsupported formats', () => {
    expect(parseStrictDate('2021-04-31').valid).toBe(false);
    expect(parseStrictDate('31/04/2021').valid).toBe(false);
    expect(parseStrictDate('2020-13-01').valid).toBe(false);
    expect(parseStrictDate('00/05/2020').valid).toBe(false);
    expect(parseStrictDate('2020-01-01T00:00:00Z').valid).toBe(false);
    expect(parseStrictDate('Oct 29, 2019').valid).toBe(false);
    expect(parseStrictDate('').valid).toBe(false);
  });
});

describe('financial year helpers', () => {
  it('validates consecutive YYYY-YY financial years including century rollover', () => {
    expect(parseFinancialYear('2016-17')).toEqual({
      valid: true,
      startYear: 2016,
      endYearTwoDigits: 17,
      canonical: '2016-17',
    });
    expect(parseFinancialYear('1999-00')).toEqual({
      valid: true,
      startYear: 1999,
      endYearTwoDigits: 0,
      canonical: '1999-00',
    });
    expect(parseFinancialYear('2016-18').valid).toBe(false);
    expect(parseFinancialYear('2016').valid).toBe(false);
  });

  it('generates a continuous sequence of financial years and formats en-dash labels', () => {
    const years = generateContinuousFinancialYears(2016, 2024);
    expect(years).toHaveLength(9);
    expect(years[0]).toBe('2016-17');
    expect(years[4]).toBe('2020-21');
    expect(years[8]).toBe('2024-25');
    expect(formatFinancialYearDisplay('2020-21')).toBe('2020–21');
  });
});
