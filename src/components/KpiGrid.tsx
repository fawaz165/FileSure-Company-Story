import {
  AlertTriangle,
  IndianRupee,
  Layers,
  Percent,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatCompactInr, formatFinancialYearDisplay, formatInr } from '../engine';
import type { FinancialOverview, FinancialYearRow } from '../engine';

interface KpiGridProps {
  overview: FinancialOverview;
  ledger: FinancialYearRow[];
}

export function KpiGrid({ overview, ledger }: KpiGridProps) {
  const latestRow = ledger.find((r) => r.financialYear === overview.latestFinancialYear);
  const latestFyLabel = overview.latestFinancialYear
    ? `FY ${formatFinancialYearDisplay(overview.latestFinancialYear)}`
    : 'No accounts';

  const isLoss = overview.latestProfitInr !== null && overview.latestProfitInr < 0;
  const isProfit = overview.latestProfitInr !== null && overview.latestProfitInr >= 0;

  return (
    <section aria-label="Key financial metrics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Latest Reported Revenue */}
        <article className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Latest Reported Revenue</span>
            <IndianRupee className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {formatCompactInr(overview.latestRevenueInr)}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
            {formatInr(overview.latestRevenueInr)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span>{latestFyLabel}</span>
            {latestRow?.selectedFilingId && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                {latestRow.selectedFilingId}
              </span>
            )}
          </div>
          {overview.latestRevenueGrowthFlagged && (
            <p className="mt-2 flex items-start gap-1 text-[11px] font-medium text-amber-800">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]"
                aria-hidden="true"
              />
              <span>YoY growth vs prior FY is flagged (see anomaly warning below).</span>
            </p>
          )}
        </article>

        {/* Latest Reported Net Profit */}
        <article className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Latest Reported Net Profit</span>
            {isLoss ? (
              <TrendingDown className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
            ) : (
              <TrendingUp className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            )}
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
              isLoss ? 'text-[#B91C1C]' : isProfit ? 'text-[#0F766E]' : 'text-[#0F172A]'
            }`}
          >
            {formatCompactInr(overview.latestProfitInr)}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
            {formatInr(overview.latestProfitInr)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            {overview.latestProfitInr !== null ? (
              <span
                className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${
                  isLoss
                    ? 'border border-red-200 bg-red-50 text-[#B91C1C]'
                    : 'border border-teal-200 bg-teal-50 text-[#0F766E]'
                }`}
              >
                {isLoss ? 'Net Loss' : 'Net Profit'}
              </span>
            ) : (
              <span className="text-slate-500">Unavailable</span>
            )}
            <span className="text-slate-500">{latestFyLabel}</span>
          </div>
        </article>

        {/* Profit Margin */}
        <article className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Latest Profit Margin</span>
            <Percent className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {overview.latestProfitMarginPct !== null
              ? `${overview.latestProfitMarginPct.toFixed(2)}%`
              : 'Unavailable'}
          </p>
          <p className="mt-1 text-xs text-slate-600">Net Profit ÷ Reported Revenue</p>
          <p className="mt-2 text-xs text-slate-500">{latestFyLabel}</p>
        </article>

        {/* Financial-Year Coverage */}
        <article className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Financial-Year Coverage</span>
            <Layers className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {overview.yearsWithAccounts} / {overview.totalFinancialYears} FYs
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {overview.rawRecordCount} raw filings ({overview.uniqueFilingIdCount} unique IDs)
          </p>
          {overview.missingFinancialYears.length > 0 ? (
            <p className="mt-2 inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
              <AlertTriangle className="h-3 w-3 shrink-0 text-[#B45309]" aria-hidden="true" />
              <span>
                Absent:{' '}
                {overview.missingFinancialYears
                  .map((fy) => `FY ${formatFinancialYearDisplay(fy)}`)
                  .join(', ')}
              </span>
            </p>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              {overview.totalFinancialYears > 0 ? 'Continuous coverage' : 'No accounts'}
            </p>
          )}
        </article>
      </div>
    </section>
  );
}
