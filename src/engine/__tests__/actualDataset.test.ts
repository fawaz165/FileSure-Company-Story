import { describe, expect, it } from 'vitest';
import rawFilings from '../../../filings.json';
import { analyzeCompanyFilings } from '../analyze';
import { inrToLakhs } from '../currency';

describe('analyzeCompanyFilings on actual filings.json dataset', () => {
  const snapshot = JSON.stringify(rawFilings);
  const result = analyzeCompanyFilings(rawFilings);

  it('does not mutate the source dataset and succeeds without fatal or recoverable errors', () => {
    expect(JSON.stringify(rawFilings)).toBe(snapshot);
    expect(result.isFatal).toBe(false);
    expect(result.fatalError).toBeNull();
    expect(result.recoverableErrors).toHaveLength(0);
  });

  it('matches all expected summary counts and latest metrics from Milestone 2 spec', () => {
    const overview = result.overview!;
    expect(overview).not.toBeNull();
    expect(overview.companyName).toBe('Tarangini Packaging Private Limited');
    expect(overview.rawRecordCount).toBe(19);
    expect(overview.uniqueFilingIdCount).toBe(18);
    expect(overview.totalFinancialYears).toBe(9);
    expect(overview.yearsWithAccounts).toBe(8);
    expect(overview.missingFinancialYears).toEqual(['2020-21']);
    expect(overview.incorporationDate).toBe('2016-07-11');
    expect(overview.foundingDirectors).toEqual(['Meera Joshi', 'Arvind Rao']);
    expect(overview.currentDirectors).toEqual(['Meera Joshi', 'Farah Khan']);
    expect(overview.latestFinancialYear).toBe('2024-25');
    expect(overview.latestRevenueInr).toBe(112460000);
    expect(overview.latestProfitInr).toBe(10230000);
    expect(overview.latestProfitMarginPct).toBeCloseTo(9.0965676685, 4);
    expect(overview.latestRevenueGrowthFlagged).toBe(true);
  });

  it('produces the exact 9-year normalized ledger matching Section 7 expectations', () => {
    expect(result.ledger).toHaveLength(9);

    const byFy = new Map(result.ledger.map((row) => [row.financialYear, row]));

    expect(inrToLakhs(byFy.get('2016-17')!.revenueInr!)).toBe(18.4);
    expect(inrToLakhs(byFy.get('2016-17')!.profitInr!)).toBe(-3.1);

    expect(inrToLakhs(byFy.get('2017-18')!.revenueInr!)).toBe(96.4);
    expect(inrToLakhs(byFy.get('2017-18')!.profitInr!)).toBe(4.1);

    expect(inrToLakhs(byFy.get('2018-19')!.revenueInr!)).toBe(214.7);
    expect(inrToLakhs(byFy.get('2018-19')!.profitInr!)).toBe(18.2);

    expect(inrToLakhs(byFy.get('2019-20')!.revenueInr!)).toBe(198.3);
    expect(inrToLakhs(byFy.get('2019-20')!.profitInr!)).toBe(-22.6);

    expect(byFy.get('2020-21')!.status).toBe('missing');
    expect(byFy.get('2020-21')!.revenueInr).toBeNull();
    expect(byFy.get('2020-21')!.profitInr).toBeNull();

    const fy21 = byFy.get('2021-22')!;
    expect(fy21.selectedFilingId).toBe('S1171');
    expect(fy21.isRevised).toBe(true);
    expect(fy21.supersededFilingIds).toEqual(['S1166']);
    expect(fy21.revenueGrowthPct).toBeNull(); // prior year 2020-21 missing
    expect(inrToLakhs(fy21.revenueInr!)).toBe(412.9);
    expect(inrToLakhs(fy21.profitInr!)).toBe(29.8);

    expect(inrToLakhs(byFy.get('2022-23')!.revenueInr!)).toBe(638.0);
    expect(inrToLakhs(byFy.get('2022-23')!.profitInr!)).toBe(54.0);

    const fy23 = byFy.get('2023-24')!;
    expect(fy23.revenueInr).toBe(891000);
    expect(fy23.profitInr).toBe(77000);
    expect(fy23.hasAnomaly).toBe(true);
    expect(fy23.revenueGrowthFlagged).toBe(true);

    expect(inrToLakhs(byFy.get('2024-25')!.revenueInr!)).toBe(112460000 / 100000);
    expect(inrToLakhs(byFy.get('2024-25')!.profitInr!)).toBe(10230000 / 100000);
  });

  it('isolates the FY 2023-24 hypothetical crores interpretation without altering source values', () => {
    expect(result.hypothetical).not.toBeNull();
    expect(result.hypothetical?.isVerified).toBe(false);
    expect(result.hypothetical?.financialYear).toBe('2023-24');
    expect(result.hypothetical?.reportedRevenueInr).toBe(891000);
    expect(result.hypothetical?.reportedProfitInr).toBe(77000);
    expect(result.hypothetical?.hypotheticalRevenueInr).toBe(89100000);
    expect(result.hypothetical?.hypotheticalProfitInr).toBe(7700000);
  });

  it('sorts corporate events chronologically while preserving same-day events and superseded filings', () => {
    const dates = result.timeline.map((e) => e.filingDate).filter((d): d is string => d !== null);
    const sorted = [...dates].sort();
    expect(dates).toEqual(sorted);

    // 19 raw records minus 1 deduplicated S1081 = 18 unique filings in timeline
    expect(result.timeline).toHaveLength(18);
    expect(result.timeline.some((e) => e.filingId === 'S1166' && e.isSuperseded)).toBe(true);
    expect(result.timeline.some((e) => e.filingId === 'S1171' && !e.isSuperseded)).toBe(true);

    const dec2Events = result.timeline.filter((e) => e.filingDate === '2020-12-02');
    expect(dec2Events).toHaveLength(2);
    expect(dec2Events.every((e) => e.isSameDayGroup)).toBe(true);
  });

  it('detects all expected data-quality diagnostics naturally', () => {
    const ids = result.diagnostics.map((d) => d.id);
    expect(ids.some((id) => id.includes('equivalent-duplicate'))).toBe(true);
    expect(ids.some((id) => id.includes('mixed-date-formats'))).toBe(true);
    expect(ids.some((id) => id.includes('mixed-financial-units'))).toBe(true);
    expect(ids.some((id) => id.includes('unsorted-records'))).toBe(true);
    expect(ids.some((id) => id.includes('missing-financial-year'))).toBe(true);
    expect(ids.some((id) => id.includes('revised-accounts'))).toBe(true);
    expect(ids.some((id) => id.includes('loan-chronology'))).toBe(true);
    expect(ids.some((id) => id.includes('suspicious-movement'))).toBe(true);
    expect(ids.some((id) => id.includes('missing-annual-returns'))).toBe(true);
  });

  it('generates a concise (~80–120 word) deterministic narrative grounded in verified facts and caveats', () => {
    const narrative = result.narrative!;
    const wordCount = narrative.fullText.trim().split(/\s+/).length;
    expect(wordCount).toBeGreaterThanOrEqual(75);
    expect(wordCount).toBeLessThanOrEqual(125);
    expect(narrative.fullText).toContain('Tarangini Packaging Private Limited');
    expect(narrative.fullText).toContain('2016-07-11');
    expect(narrative.fullText).toContain('Meera Joshi');
    expect(narrative.fullText).toContain('Arvind Rao');
    expect(narrative.formation).toBe(
      'Tarangini Packaging Private Limited was incorporated on 2016-07-11 by Meera Joshi and Arvind Rao with ₹1,00,000 initial capital.',
    );
    expect(narrative.fullText).toContain('2020–21');
    expect(narrative.fullText).toContain('2024–25');
    expect(narrative.fullText).not.toMatch(/failed to file|late filing|settled/i);
  });
});
