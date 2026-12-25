import type { NormalizedDateResult } from './types';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FY_RE = /^(\d{4})-(\d{2})$/;

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function getDaysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Strictly parses `YYYY-MM-DD` and `DD/MM/YYYY` strings into normalized ISO calendar dates
 * without timezone conversion or permissive `Date` fallback.
 */
export function parseStrictDate(raw: string): NormalizedDateResult {
  const trimmed = raw.trim();
  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return validateCalendarParts(year, month, day, 'iso', raw);
  }

  const dmyMatch = DMY_DATE_RE.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    return validateCalendarParts(year, month, day, 'dmy', raw);
  }

  return {
    valid: false,
    original: raw,
    error: `Unsupported date format "${raw}". Expected YYYY-MM-DD or DD/MM/YYYY.`,
  };
}

function validateCalendarParts(
  year: number,
  month: number,
  day: number,
  format: 'iso' | 'dmy',
  original: string,
): NormalizedDateResult {
  if (month < 1 || month > 12) {
    return {
      valid: false,
      original,
      error: `Invalid calendar month ${month} in "${original}".`,
    };
  }
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return {
      valid: false,
      original,
      error: `Invalid calendar day ${day} for ${year}-${pad2(month)} in "${original}".`,
    };
  }
  return {
    valid: true,
    iso: `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`,
    year,
    month,
    day,
    format,
    original,
  };
}

export type FinancialYearParseResult =
  | {
      valid: true;
      startYear: number;
      endYearTwoDigits: number;
      canonical: string;
    }
  | {
      valid: false;
      error: string;
    };

/** Validates a `YYYY-YY` financial year string (e.g. `2016-17` or `1999-00`). */
export function parseFinancialYear(raw: string): FinancialYearParseResult {
  const trimmed = raw.trim();
  const match = FY_RE.exec(trimmed);
  if (!match) {
    return { valid: false, error: `Invalid financial year "${raw}". Expected YYYY-YY.` };
  }
  const startYear = Number(match[1]);
  const endTwoDigits = Number(match[2]);
  const expectedEndTwoDigits = (startYear + 1) % 100;
  if (endTwoDigits !== expectedEndTwoDigits) {
    return {
      valid: false,
      error: `Non-consecutive financial year "${raw}". Expected ending ${pad2(expectedEndTwoDigits)}.`,
    };
  }
  return {
    valid: true,
    startYear,
    endYearTwoDigits: endTwoDigits,
    canonical: `${startYear}-${pad2(endTwoDigits)}`,
  };
}

/** Generates a continuous sequence of canonical `YYYY-YY` strings from startYear to endYear inclusive. */
export function generateContinuousFinancialYears(startYear: number, endYear: number): string[] {
  if (endYear < startYear) return [];
  const years: string[] = [];
  for (let y = startYear; y <= endYear; y += 1) {
    years.push(`${y}-${pad2((y + 1) % 100)}`);
  }
  return years;
}

/** Formats canonical `YYYY-YY` with an en-dash (`YYYY–YY`) for editorial display. */
export function formatFinancialYearDisplay(canonicalFy: string): string {
  return canonicalFy.replace('-', '–');
}

/** Maps a valid ISO date (`YYYY-MM-DD`) to its Indian April–March financial year (`YYYY-YY`). */
export function mapIsoDateToIndianFy(isoDate: string): string | null {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const fyStart = month >= 4 ? year : year - 1;
  return `${fyStart}-${pad2((fyStart + 1) % 100)}`;
}
