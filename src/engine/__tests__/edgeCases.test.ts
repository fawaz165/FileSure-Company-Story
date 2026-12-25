import { describe, expect, it } from 'vitest';
import { analyzeCompanyFilings } from '../analyze';

describe('analyzeCompanyFilings edge cases', () => {
  it('handles malformed JSON string as a fatal error', () => {
    const res = analyzeCompanyFilings('{bad json');
    expect(res.isFatal).toBe(true);
    expect(res.fatalError).toMatch(/json/i);
    expect(res.overview).toBeNull();
  });

  it('handles empty filings array gracefully without crashing', () => {
    const res = analyzeCompanyFilings({
      company: 'Empty Test Company Limited',
      filings: [],
    });
    expect(res.isFatal).toBe(false);
    expect(res.overview?.companyName).toBe('Empty Test Company Limited');
    expect(res.overview?.rawRecordCount).toBe(0);
    expect(res.overview?.latestRevenueInr).toBeNull();
    expect(res.ledger).toEqual([]);
    expect(res.diagnostics.some((d) => d.category === 'source-limitation')).toBe(true);
  });

  it('recovers from a single malformed filing while processing remaining valid records', () => {
    const res = analyzeCompanyFilings({
      company: 'Partial Recovery Pvt Ltd',
      filings: [
        { bad: 'record' },
        {
          id: 'R1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 50,
          profit: 5,
        },
      ],
    });
    expect(res.isFatal).toBe(false);
    expect(res.recoverableErrors).toHaveLength(1);
    expect(res.ledger).toHaveLength(1);
    expect(res.ledger[0]?.revenueInr).toBe(5000000);
    expect(res.diagnostics.some((d) => d.category === 'record-error')).toBe(true);
  });

  it('preserves unknown filing forms as generic corporate events', () => {
    const res = analyzeCompanyFilings({
      company: 'Generic Event Co',
      filings: [
        {
          id: 'U1',
          form: 'Registered office change',
          filed: '2022-05-01',
          financial_year: null,
        },
      ],
    });
    expect(res.isFatal).toBe(false);
    expect(res.timeline).toHaveLength(1);
    expect(res.timeline[0]?.kind).toBe('unknown');
    expect(res.timeline[0]?.form).toBe('Registered office change');
  });

  it('flags conflicting duplicate IDs without arbitrarily picking one for financial metrics', () => {
    const res = analyzeCompanyFilings({
      company: 'Conflict Corp',
      filings: [
        {
          id: 'C100',
          form: 'Accounts',
          filed: '2023-10-15',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'C100',
          form: 'Accounts',
          filed: '2023-10-15',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 250,
          profit: 25,
        },
      ],
    });
    expect(res.diagnostics.some((d) => d.id.includes('conflicting-duplicate'))).toBe(true);
    expect(res.ledger[0]?.status).toBe('conflicted');
    expect(res.ledger[0]?.revenueInr).toBeNull();
  });

  it('flags invalid calendar dates and unknown units without silently discarding records', () => {
    const res = analyzeCompanyFilings({
      company: 'Invalid Fields Co',
      filings: [
        {
          id: 'D1',
          form: 'Accounts',
          filed: '2021-02-29',
          financial_year: '2019-20',
          unit: 'dollars',
          revenue: 40,
          profit: 4,
        },
      ],
    });
    expect(res.normalizedFilings).toHaveLength(1);
    expect(res.diagnostics.some((d) => d.id.includes('invalid-date'))).toBe(true);
    expect(res.diagnostics.some((d) => d.id.includes('unknown-unit'))).toBe(true);
    expect(res.ledger[0]?.revenueInr).toBeNull();
  });

  it('treats missing financial amounts as unavailable (never zero) and avoids zero-denominator division', () => {
    const res = analyzeCompanyFilings({
      company: 'Zero & Missing Co',
      filings: [
        {
          id: 'Z1',
          form: 'Accounts',
          filed: '2022-10-01',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 0,
          profit: -5,
        },
        {
          id: 'Z2',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 50,
          profit: 5,
        },
        {
          id: 'Z3',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
        },
      ],
    });
    const fy21 = res.ledger.find((r) => r.financialYear === '2021-22');
    const fy22 = res.ledger.find((r) => r.financialYear === '2022-23');
    const fy23 = res.ledger.find((r) => r.financialYear === '2023-24');

    expect(fy21?.revenueInr).toBe(0);
    expect(fy21?.profitMarginPct).toBeNull();
    expect(fy22?.revenueGrowthPct).toBeNull(); // denominator was zero
    expect(fy23?.revenueInr).toBeNull();
    expect(fy23?.profitInr).toBeNull();
    expect(res.diagnostics.some((d) => d.id.includes('missing-financial-amounts'))).toBe(true);
  });

  it('does not automatically pick the latest Accounts filing when revision status is ambiguous', () => {
    const res = analyzeCompanyFilings({
      company: 'Ambiguous Revision Co',
      filings: [
        {
          id: 'A1',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'A2',
          form: 'Accounts',
          filed: '2023-11-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 120,
          profit: 15,
        },
      ],
    });
    expect(res.ledger[0]?.status).toBe('ambiguous');
    expect(res.ledger[0]?.revenueInr).toBeNull();
    expect(res.diagnostics.some((d) => d.id.includes('ambiguous-revision'))).toBe(true);
  });

  it('handles negative profits, loss-to-profit transitions, and synthetic multi-year gaps', () => {
    const res = analyzeCompanyFilings({
      company:
        'A Very Long Synthetic Packaging & Logistics Enterprise Private Limited With Extended Corporate Name',
      filings: [
        {
          id: 'M1',
          form: 'Accounts',
          filed: '2021-10-15',
          financial_year: '2020-21',
          unit: 'lakhs',
          revenue: 100,
          profit: -20,
        },
        {
          id: 'M2',
          form: 'Accounts',
          filed: '2022-10-15',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 150,
          profit: 15,
        },
        {
          id: 'M3',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 210,
          profit: 21,
        },
      ],
    });
    expect(res.overview?.companyName).toContain('Extended Corporate Name');
    expect(res.ledger.map((r) => r.financialYear)).toEqual([
      '2020-21',
      '2021-22',
      '2022-23',
      '2023-24',
    ]);
    const fy20 = res.ledger[0]!;
    const fy21 = res.ledger[1]!;
    const fy22 = res.ledger[2]!;
    const fy23 = res.ledger[3]!;

    expect(fy20.profitInr).toBe(-2000000);
    expect(fy20.profitMarginPct).toBeCloseTo(-20, 4);
    expect(fy21.profitTransition).toBe('loss-to-profit');
    expect(fy21.revenueGrowthPct).toBeCloseTo(50, 4);
    expect(fy22.status).toBe('missing');
    expect(fy23.revenueGrowthPct).toBeNull(); // prior FY 2022-23 missing
  });

  it('detects loan chronology conflicts and suspicious movements generically without source mutation', () => {
    const raw = {
      company: 'Synthetic Diagnostics Corp',
      filings: [
        {
          id: 'X1',
          form: 'Loan repaid',
          filed: '2020-02-01',
          financial_year: null,
          lender: 'Axis Bank',
          amount_inr: 5000000,
        },
        {
          id: 'X2',
          form: 'Loan registered',
          filed: '2020-08-01',
          financial_year: null,
          lender: 'Axis Bank',
          amount_inr: 5000000,
        },
        {
          id: 'X3',
          form: 'Accounts',
          filed: '2022-10-10',
          financial_year: '2021-22',
          unit: 'crores',
          revenue: 5,
          profit: 0.5,
        },
        {
          id: 'X4',
          form: 'Accounts',
          filed: '2023-10-10',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 7.2,
          profit: 0.72,
        },
        {
          id: 'X5',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'crores',
          revenue: 9.5,
          profit: 0.95,
        },
      ],
    };
    const snapshot = JSON.stringify(raw);
    const res = analyzeCompanyFilings(raw);

    expect(JSON.stringify(raw)).toBe(snapshot);
    expect(res.diagnostics.some((d) => d.id.includes('loan-chronology'))).toBe(true);
    expect(res.diagnostics.some((d) => d.id.includes('suspicious-movement'))).toBe(true);
    expect(res.ledger.find((r) => r.financialYear === '2022-23')?.revenueInr).toBe(720000);
    expect(res.hypothetical?.isVerified).toBe(false);
    expect(res.hypothetical?.hypotheticalRevenueInr).toBe(72000000);
  });

  it('processes large datasets (2,000+ filings) cleanly and deterministically', () => {
    const filings = Array.from({ length: 2000 }, (_, i) => ({
      id: `L${1000 + i}`,
      form: 'Annual return',
      filed: `2024-01-${String((i % 28) + 1).padStart(2, '0')}`,
      financial_year: '2022-23',
      shareholders: 3,
    }));
    const res = analyzeCompanyFilings({
      company: 'Large Scale Filings Ltd',
      filings,
    });
    expect(res.isFatal).toBe(false);
    expect(res.overview?.rawRecordCount).toBe(2000);
    expect(res.timeline).toHaveLength(2000);
  });

  it('sorts unsorted records chronologically and preserves same-day director ordering', () => {
    const res = analyzeCompanyFilings({
      company: 'Chronology & Same Day Ltd',
      filings: [
        {
          id: 'E3',
          form: 'Director joined',
          filed: '2022-06-15',
          financial_year: null,
          name: 'Priya Nair',
        },
        {
          id: 'E1',
          form: 'Incorporation',
          filed: '2020-04-01',
          financial_year: null,
          directors: ['Karan Mehta'],
          capital_inr: 500000,
        },
        {
          id: 'E2',
          form: 'Director left',
          filed: '15/06/2022',
          financial_year: null,
          name: 'Karan Mehta',
        },
      ],
    });
    expect(res.diagnostics.some((d) => d.id === 'unsorted-records')).toBe(true);
    expect(res.diagnostics.some((d) => d.id === 'mixed-date-formats')).toBe(true);
    expect(res.timeline.map((e) => e.filingId)).toEqual(['E1', 'E3', 'E2']);
    expect(res.timeline[1]?.isSameDayGroup).toBe(true);
    expect(res.timeline[2]?.isSameDayGroup).toBe(true);
    expect(res.overview?.currentDirectors).toEqual(['Priya Nair']);
  });

  it('validates revenue and profit independently when only one field is invalid', () => {
    const res = analyzeCompanyFilings({
      company: 'Partial Accounts Co',
      filings: [
        {
          id: 'P1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 120,
          profit: 'not-a-number',
        },
      ],
    });
    expect(res.normalizedFilings[0]?.rawRevenue).toBe(120);
    expect(res.normalizedFilings[0]?.revenueInr).toBe(12000000);
    expect(res.normalizedFilings[0]?.rawProfit).toBeNull();
    expect(res.normalizedFilings[0]?.hasMissingFinancials).toBe(true);
    expect(res.ledger[0]?.revenueInr).toBeNull();
  });

  it('prevents false revision detection on notes like "Not revised." and "Unrevised"', () => {
    const res = analyzeCompanyFilings({
      company: 'Negated Revision Co',
      filings: [
        {
          id: 'N1',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'N2',
          form: 'Accounts',
          filed: '2023-11-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 120,
          profit: 12,
          note: 'Not revised.',
        },
      ],
    });
    expect(res.normalizedFilings[1]?.isRevisedNote).toBe(false);
    expect(res.ledger[0]?.status).toBe('ambiguous');
    expect(res.diagnostics.some((d) => d.id.includes('ambiguous-revision'))).toBe(true);
  });

  it('preserves conflicting additional fields in unknown filing types during deduplication', () => {
    const res = analyzeCompanyFilings({
      company: 'Unknown Form Conflict Co',
      filings: [
        {
          id: 'U10',
          form: 'Registered office change',
          filed: '2023-05-01',
          financial_year: null,
          address: 'Mumbai',
        },
        {
          id: 'U10',
          form: 'Registered office change',
          filed: '2023-05-01',
          financial_year: null,
          address: 'Pune',
        },
      ],
    });
    expect(res.diagnostics.some((d) => d.id === 'conflicting-duplicate-U10')).toBe(true);
    expect(res.normalizedFilings.every((f) => f.hasIdConflict)).toBe(true);
  });

  it('flags monetary overflow and rejects oversized raw inputs before parsing', () => {
    const overflowRes = analyzeCompanyFilings({
      company: 'Overflow Co',
      filings: [
        {
          id: 'OV1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'crores',
          revenue: 1e12,
          profit: 10,
        },
      ],
    });
    expect(overflowRes.diagnostics.some((d) => d.id === 'monetary-overflow')).toBe(true);
    expect(overflowRes.ledger[0]?.revenueInr).toBeNull();

    const oversizedString = ' '.repeat(10 * 1024 * 1024 + 50);
    const sizeErr = analyzeCompanyFilings(oversizedString);
    expect(sizeErr.isFatal).toBe(true);
    expect(sizeErr.fatalError).toMatch(/exceeds maximum/i);

    const oversizedArray = analyzeCompanyFilings({
      company: 'Too Many Filings',
      filings: new Array(50_001).fill({ id: 'X', form: 'Annual return', filed: '2024-01-01' }),
    });
    expect(oversizedArray.isFatal).toBe(true);
    expect(oversizedArray.fatalError).toMatch(/50000/);
  });
});
