import { AlertTriangle, BarChart3, Eye, EyeOff, Table as TableIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactInr, formatInr, inrToLakhs } from '../engine';
import type { FinancialYearRow, HypotheticalInterpretation } from '../engine';

interface FinancialChartsProps {
  ledger: FinancialYearRow[];
  hypothetical: HypotheticalInterpretation | null;
}

interface ChartDatum {
  displayLabel: string;
  financialYear: string;
  status: FinancialYearRow['status'];
  reportedRevenueLakhs: number | null;
  reportedProfitLakhs: number | null;
  hypotheticalRevenueLakhs: number | null;
  hypotheticalProfitLakhs: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  profitMarginPct: number | null;
  revenueGrowthPct: number | null;
  revenueGrowthFlagged: boolean;
  selectedFilingId: string | null;
  hasAnomaly: boolean;
  isRevised: boolean;
}

interface TooltipPayloadEntry {
  payload?: ChartDatum;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  mode: 'revenue' | 'profit';
  showHypothetical: boolean;
}

function ChartTooltip({ active, payload, mode, showHypothetical }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="max-w-xs rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-800 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-[#0F172A]">FY {datum.displayLabel}</span>
        {datum.selectedFilingId && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
            {datum.selectedFilingId}
          </span>
        )}
      </div>

      {datum.status !== 'available' ? (
        <p className="mt-1.5 text-slate-600">
          Accounts {datum.status === 'missing' ? 'not present in dataset' : datum.status} (treated
          as unavailable, never zero).
        </p>
      ) : mode === 'revenue' ? (
        <div className="mt-1.5 space-y-1">
          <p className="tabular-nums">
            <span className="text-slate-500">Reported Revenue:</span>{' '}
            <span className="font-semibold text-[#0F172A]">
              {formatCompactInr(datum.revenueInr)}
            </span>{' '}
            <span className="font-mono text-[11px] text-slate-500">
              ({formatInr(datum.revenueInr)})
            </span>
          </p>
          {datum.revenueGrowthPct !== null && (
            <p className="tabular-nums">
              <span className="text-slate-500">YoY Growth:</span>{' '}
              <span className={datum.revenueGrowthFlagged ? 'font-semibold text-[#B45309]' : ''}>
                {datum.revenueGrowthPct >= 0 ? '+' : ''}
                {datum.revenueGrowthPct.toFixed(2)}%
              </span>
              {datum.revenueGrowthFlagged ? ' (anomaly caveat)' : ''}
            </p>
          )}
          {showHypothetical && datum.hypotheticalRevenueLakhs !== null && (
            <p className="border-t border-amber-200 pt-1 font-medium text-[#B45309] tabular-nums">
              Unverified Crores Hypothesis: ₹{datum.hypotheticalRevenueLakhs.toFixed(2)} L
            </p>
          )}
        </div>
      ) : (
        <div className="mt-1.5 space-y-1">
          <p className="tabular-nums">
            <span className="text-slate-500">
              {datum.profitInr !== null && datum.profitInr < 0 ? 'Net Loss:' : 'Net Profit:'}
            </span>{' '}
            <span
              className={`font-semibold ${
                datum.profitInr !== null && datum.profitInr < 0
                  ? 'text-[#B91C1C]'
                  : 'text-[#0F766E]'
              }`}
            >
              {formatCompactInr(datum.profitInr)}
            </span>{' '}
            <span className="font-mono text-[11px] text-slate-500">
              ({formatInr(datum.profitInr)})
            </span>
          </p>
          {datum.profitMarginPct !== null && (
            <p className="tabular-nums">
              <span className="text-slate-500">Margin:</span> {datum.profitMarginPct.toFixed(2)}%
            </p>
          )}
          {showHypothetical && datum.hypotheticalProfitLakhs !== null && (
            <p className="border-t border-amber-200 pt-1 font-medium text-[#B45309] tabular-nums">
              Unverified Crores Hypothesis: ₹{datum.hypotheticalProfitLakhs.toFixed(2)} L
            </p>
          )}
        </div>
      )}

      {datum.hasAnomaly && (
        <p className="mt-1.5 flex items-start gap-1 text-[11px] font-medium text-[#B45309]">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Flagged unusual scale movement in source filing.</span>
        </p>
      )}
      {datum.isRevised && (
        <p className="mt-1 text-[11px] text-slate-600">Selected from explicitly revised filing.</p>
      )}
    </div>
  );
}

interface CustomDotProps {
  cx?: number;
  cy?: number;
  payload?: ChartDatum;
}

function RevenueDot({ cx, cy, payload }: CustomDotProps) {
  if (cx === undefined || cy === undefined || !payload || payload.reportedRevenueLakhs === null) {
    return null;
  }
  if (payload.hasAnomaly) {
    return (
      <g>
        <circle cx={cx} cy={cy} r={7} fill="#FEF3C7" stroke="#B45309" strokeWidth={2} />
        <circle cx={cx} cy={cy} r={3} fill="#B45309" />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={4} fill="#1E3A5F" stroke="#FFFFFF" strokeWidth={1.5} />;
}

export function FinancialCharts({ ledger, hypothetical }: FinancialChartsProps) {
  const [showHypothetical, setShowHypothetical] = useState(false);
  const [showTable, setShowTable] = useState(true);

  const chartData: ChartDatum[] = useMemo(() => {
    return ledger.map((row) => {
      const isHypTarget = hypothetical !== null && hypothetical.financialYear === row.financialYear;
      const hypRevLakhs = isHypTarget
        ? inrToLakhs(hypothetical.hypotheticalRevenueInr)
        : row.revenueInr !== null
          ? inrToLakhs(row.revenueInr)
          : null;
      const hypProfLakhs = isHypTarget
        ? inrToLakhs(hypothetical.hypotheticalProfitInr)
        : row.profitInr !== null
          ? inrToLakhs(row.profitInr)
          : null;

      return {
        displayLabel: row.displayLabel,
        financialYear: row.financialYear,
        status: row.status,
        reportedRevenueLakhs: row.revenueInr !== null ? inrToLakhs(row.revenueInr) : null,
        reportedProfitLakhs: row.profitInr !== null ? inrToLakhs(row.profitInr) : null,
        hypotheticalRevenueLakhs: showHypothetical && isHypTarget ? hypRevLakhs : null,
        hypotheticalProfitLakhs: showHypothetical && isHypTarget ? hypProfLakhs : null,
        revenueInr: row.revenueInr,
        profitInr: row.profitInr,
        profitMarginPct: row.profitMarginPct,
        revenueGrowthPct: row.revenueGrowthPct,
        revenueGrowthFlagged: row.revenueGrowthFlagged,
        selectedFilingId: row.selectedFilingId,
        hasAnomaly: row.hasAnomaly,
        isRevised: row.isRevised,
      };
    });
  }, [ledger, hypothetical, showHypothetical]);

  const missingLabels = ledger.filter((r) => r.status === 'missing').map((r) => r.displayLabel);
  const flaggedGrowthRows = ledger.filter(
    (r) => r.revenueGrowthFlagged && r.revenueGrowthPct !== null,
  );

  if (ledger.length === 0) {
    return (
      <section
        id="financial-performance"
        aria-labelledby="financial-performance-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          <h2 id="financial-performance-heading" className="text-base font-semibold text-[#0F172A]">
            Financial Performance
          </h2>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          No financial account periods are available in this dataset to chart.
        </p>
      </section>
    );
  }

  return (
    <section
      id="financial-performance"
      aria-labelledby="financial-performance-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2
              id="financial-performance-heading"
              className="text-base font-semibold text-[#0F172A]"
            >
              Financial Performance (Reported Basis)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            All figures normalized to INR and plotted in ₹ Lakhs. Missing periods are left unjoined;
            negative profits indicate reported losses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hypothetical && (
            <button
              type="button"
              onClick={() => setShowHypothetical((prev) => !prev)}
              aria-pressed={showHypothetical}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F] ${
                showHypothetical
                  ? 'border-[#B45309] bg-amber-50 text-amber-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {showHypothetical ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {showHypothetical
                  ? `Hide Unverified FY ${hypothetical.displayLabel} Crores Comparison`
                  : `Compare Unverified FY ${hypothetical.displayLabel} Crores Hypothesis`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            aria-expanded={showTable}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
          >
            <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showTable ? 'Hide Ledger Table' : 'Show Ledger Table'}</span>
          </button>
        </div>
      </div>

      {flaggedGrowthRows.length > 0 && (
        <div
          role="note"
          className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div>
            <span className="font-semibold">Year-over-Year Growth Distortion Warning:</span>{' '}
            <span>
              {flaggedGrowthRows
                .map(
                  (r) =>
                    `FY ${r.displayLabel} (${r.revenueGrowthPct! >= 0 ? '+' : ''}${r.revenueGrowthPct!.toFixed(2)}%)`,
                )
                .join(' and ')}{' '}
              reflect comparison against an anomalous reported period rather than ordinary organic
              expansion.
            </span>
          </div>
        </div>
      )}

      {showHypothetical && hypothetical && (
        <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Unverified Hypothetical Comparison — FY {hypothetical.displayLabel} (
              {hypothetical.filingId})
            </span>
            <span className="rounded border border-amber-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B45309]">
              UNVERIFIED · REPORTED DATA PRESERVED
            </span>
          </div>
          <p className="mt-1.5 leading-relaxed">{hypothetical.rationale}</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded border border-amber-200 bg-white p-2.5">
              <p className="text-[11px] font-medium text-slate-500">
                Authoritative Reported ({hypothetical.reportedUnit})
              </p>
              <p className="mt-1 font-semibold text-[#0F172A] tabular-nums">
                Rev: {formatInr(hypothetical.reportedRevenueInr)} · Profit:{' '}
                {formatInr(hypothetical.reportedProfitInr)}
              </p>
            </div>
            <div className="rounded border border-amber-200 bg-white p-2.5">
              <p className="text-[11px] font-medium text-[#B45309]">
                Hypothetical If Entered In {hypothetical.assumedUnit} (Unverified)
              </p>
              <p className="mt-1 font-semibold text-[#B45309] tabular-nums">
                Rev: {formatInr(hypothetical.hypotheticalRevenueInr)} · Profit:{' '}
                {formatInr(hypothetical.hypotheticalProfitInr)}
                {hypothetical.yoyFromPriorPct !== null && hypothetical.yoyToNextPct !== null
                  ? ` (+${hypothetical.yoyFromPriorPct.toFixed(1)}% then +${hypothetical.yoyToNextPct.toFixed(1)}%)`
                  : ''}
              </p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-amber-900">{hypothetical.uncertainty}</p>
        </div>
      )}

      {/* Charts grid */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Revenue Trend Chart */}
        <div className="min-w-0 rounded-md border border-slate-200 bg-[#F8FAFC]/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0F172A]">Revenue Trend (₹ Lakhs)</h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A5F]" aria-hidden="true" />
                Reported
              </span>
              {ledger.some((r) => r.hasAnomaly) && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" aria-hidden="true" />
                  Anomaly Flagged
                </span>
              )}
            </div>
          </div>

          <div
            className="mt-3 h-64 w-full min-w-0 sm:h-72"
            role="img"
            aria-label="Line chart showing annual reported revenue in INR Lakhs with broken line at missing periods"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="displayLabel"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  angle={-25}
                  textAnchor="end"
                  height={44}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => (v < 0 ? `-₹${Math.abs(v)}L` : `₹${v}L`)}
                  width={60}
                />
                <Tooltip
                  content={<ChartTooltip mode="revenue" showHypothetical={showHypothetical} />}
                />
                {missingLabels.map((lbl) => (
                  <ReferenceLine
                    key={`rev-gap-${lbl}`}
                    x={lbl}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                    label={{
                      value: 'No Accounts',
                      position: 'insideTop',
                      fill: '#64748B',
                      fontSize: 10,
                    }}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="reportedRevenueLakhs"
                  name="Reported Revenue (₹ L)"
                  stroke="#1E3A5F"
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={<RevenueDot />}
                  activeDot={{ r: 6, fill: '#1E3A5F', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                {showHypothetical && (
                  <Line
                    type="monotone"
                    dataKey="hypotheticalRevenueLakhs"
                    name="Unverified Hypothesis (₹ L)"
                    stroke="#B45309"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    connectNulls={false}
                    dot={{ r: 6, fill: '#FEF3C7', stroke: '#B45309', strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Profit & Loss Chart */}
        <div className="min-w-0 rounded-md border border-slate-200 bg-[#F8FAFC]/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Net Profit &amp; Loss (₹ Lakhs)
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1 text-[#0F766E]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0F766E]" aria-hidden="true" />
                Profit (+)
              </span>
              <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#B91C1C]" aria-hidden="true" />
                Loss (−)
              </span>
            </div>
          </div>

          <div
            className="mt-3 h-64 w-full min-w-0 sm:h-72"
            role="img"
            aria-label="Bar chart showing annual net profit and loss in INR Lakhs relative to a zero baseline"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="displayLabel"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  angle={-25}
                  textAnchor="end"
                  height={44}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => (v < 0 ? `-₹${Math.abs(v)}L` : `₹${v}L`)}
                  width={60}
                />
                <Tooltip
                  content={<ChartTooltip mode="profit" showHypothetical={showHypothetical} />}
                />
                <ReferenceLine y={0} stroke="#334155" strokeWidth={1.5} />
                {missingLabels.map((lbl) => (
                  <ReferenceLine
                    key={`prof-gap-${lbl}`}
                    x={lbl}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                  />
                ))}
                <Bar
                  dataKey="reportedProfitLakhs"
                  name="Reported Profit/Loss (₹ L)"
                  isAnimationActive={false}
                >
                  {chartData.map((entry) => {
                    const isNeg =
                      entry.reportedProfitLakhs !== null && entry.reportedProfitLakhs < 0;
                    const fill = entry.hasAnomaly ? '#B45309' : isNeg ? '#B91C1C' : '#0F766E';
                    return <Cell key={`cell-${entry.financialYear}`} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Accessible Ledger Table */}
      {showTable && (
        <div className="mt-5 overflow-x-auto rounded-md border border-slate-200">
          <table
            aria-label="Normalized Financial Ledger"
            className="min-w-full divide-y divide-slate-200 text-left text-xs"
          >
            <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-3 py-2.5">
                  FY
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Filing ID
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Source Reported
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Revenue (INR)
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Profit / Loss (INR)
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Margin
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  YoY Rev
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Audit Note
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {ledger.map((row) => {
                const isLoss = row.profitInr !== null && row.profitInr < 0;
                return (
                  <tr
                    key={row.financialYear}
                    className={
                      row.status === 'missing'
                        ? 'bg-slate-50/70'
                        : row.hasAnomaly
                          ? 'bg-amber-50/40'
                          : ''
                    }
                  >
                    <th
                      scope="row"
                      className="whitespace-nowrap px-3 py-2.5 font-semibold text-[#0F172A] tabular-nums"
                    >
                      FY {row.displayLabel}
                    </th>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-slate-700">
                      {row.selectedFilingId ?? '—'}
                      {row.isRevised && (
                        <span className="ml-1.5 rounded border border-blue-200 bg-blue-50 px-1 py-0.5 font-sans text-[10px] font-medium text-[#1E3A5F]">
                          Revised
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-600 tabular-nums">
                      {row.status === 'available' && row.originalUnit
                        ? `${row.originalRevenue} / ${row.originalProfit} ${row.originalUnit}`
                        : 'Unavailable'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium text-[#0F172A] tabular-nums">
                      {formatInr(row.revenueInr)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2.5 text-right font-medium tabular-nums ${
                        isLoss
                          ? 'text-[#B91C1C]'
                          : row.profitInr !== null
                            ? 'text-[#0F766E]'
                            : 'text-slate-500'
                      }`}
                    >
                      {formatInr(row.profitInr)}
                      {isLoss && (
                        <span className="ml-1 rounded bg-red-50 px-1 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                          Loss
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-slate-700 tabular-nums">
                      {row.profitMarginPct !== null ? `${row.profitMarginPct.toFixed(2)}%` : '—'}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums ${
                        row.revenueGrowthFlagged ? 'font-semibold text-amber-800' : 'text-slate-700'
                      }`}
                    >
                      {row.revenueGrowthPct !== null
                        ? `${row.revenueGrowthPct >= 0 ? '+' : ''}${row.revenueGrowthPct.toFixed(2)}%${row.revenueGrowthFlagged ? ' ⚠' : ''}`
                        : '—'}
                    </td>
                    <td className="min-w-[180px] px-3 py-2.5 text-[11px] text-slate-600">
                      {row.status === 'missing'
                        ? 'Accounts not present in dataset'
                        : row.hasAnomaly
                          ? 'Scale anomaly flagged (reported preserved)'
                          : row.isRevised
                            ? `Supersedes ${row.supersededFilingIds.join(', ')}`
                            : row.status !== 'available'
                              ? row.notes.join(' ')
                              : 'Verified from source unit'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
