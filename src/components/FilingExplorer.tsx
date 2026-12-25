import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCompactInr, formatFinancialYearDisplay, formatInr } from '../engine';
import type { NormalizedFiling } from '../engine';

interface FilingExplorerProps {
  filings: NormalizedFiling[];
}

const PAGE_SIZE = 10;

function summarizePayload(f: NormalizedFiling): string {
  switch (f.form) {
    case 'Accounts':
      return `Rev ${formatCompactInr(f.revenueInr)} · Profit ${formatCompactInr(f.profitInr)} (src: ${f.rawRevenue ?? '—'} / ${f.rawProfit ?? '—'} ${f.originalUnit ?? 'n/a'})`;
    case 'Incorporation':
      return `Directors: ${f.directors?.join(', ') ?? '—'} · Capital ${formatInr(f.capitalInr)}`;
    case 'Annual return':
      return `Shareholders: ${f.shareholders ?? '—'}`;
    case 'Share allotment':
      return `${f.shares?.toLocaleString('en-IN') ?? '—'} shares · Raised ${formatInr(f.raisedInr)}`;
    case 'Loan registered':
    case 'Loan repaid':
      return `${f.lender ?? '—'} · ${formatInr(f.amountInr)}`;
    case 'Director left':
    case 'Director joined':
      return f.directorName ?? '—';
    default:
      return JSON.stringify(f.rawRecord);
  }
}

export function FilingExplorer({ filings }: FilingExplorerProps) {
  const [query, setQuery] = useState('');
  const [formFilter, setFormFilter] = useState('all');
  const [fyFilter, setFyFilter] = useState('all');
  const [page, setPage] = useState(1);

  const formOptions = useMemo(() => [...new Set(filings.map((f) => f.form))].sort(), [filings]);
  const fyOptions = useMemo(
    () =>
      [
        ...new Set(filings.map((f) => f.financialYear).filter((v): v is string => v !== null)),
      ].sort(),
    [filings],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return filings.filter((f) => {
      if (formFilter !== 'all' && f.form !== formFilter) return false;
      if (fyFilter === 'null' && f.financialYear !== null) return false;
      if (fyFilter !== 'all' && fyFilter !== 'null' && f.financialYear !== fyFilter) return false;
      if (q) {
        const hay =
          `${f.id} ${f.form} ${f.originalFiled} ${f.financialYear ?? ''} ${f.note ?? ''} ${summarizePayload(f)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [filings, formFilter, fyFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section
      id="filing-explorer"
      aria-labelledby="filing-explorer-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="filing-explorer-heading" className="text-base font-semibold text-[#0F172A]">
            Source Filing Explorer
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Filter canonical records by filing ID, form type, or reporting period.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-600 tabular-nums">
          Showing {filtered.length} of {filings.length} canonical records
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="relative">
          <label htmlFor="explorer-search" className="sr-only">
            Search filing ID or details
          </label>
          <Search
            className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="explorer-search"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID (e.g. S1171) or keyword..."
            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          />
        </div>

        <div>
          <label htmlFor="explorer-form-filter" className="sr-only">
            Filter by filing type
          </label>
          <select
            id="explorer-form-filter"
            value={formFilter}
            onChange={(e) => {
              setFormFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#1E3A5F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <option value="all">All Filing Types</option>
            {formOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="explorer-fy-filter" className="sr-only">
            Filter by financial year
          </label>
          <select
            id="explorer-fy-filter"
            value={fyFilter}
            onChange={(e) => {
              setFyFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#1E3A5F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <option value="all">All Financial Years</option>
            <option value="null">Event (FY: null)</option>
            {fyOptions.map((fy) => (
              <option key={fy} value={fy}>
                FY {formatFinancialYearDisplay(fy)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
            <tr>
              <th scope="col" className="px-3 py-2">
                ID
              </th>
              <th scope="col" className="px-3 py-2">
                Form
              </th>
              <th scope="col" className="px-3 py-2">
                Filed Date
              </th>
              <th scope="col" className="px-3 py-2">
                Period
              </th>
              <th scope="col" className="px-3 py-2">
                Details
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                  No matching filings found.
                </td>
              </tr>
            ) : (
              pageItems.map((f) => (
                <tr key={`${f.id}-${f.rawIndex}`}>
                  <td className="whitespace-nowrap px-3 py-2 font-mono font-medium text-[#1E3A5F]">
                    {f.id}
                    {f.duplicateCount > 1 && (
                      <span className="ml-1 text-[10px] text-[#B45309]">×{f.duplicateCount}</span>
                    )}
                    {f.hasIdConflict && (
                      <span className="ml-1 text-[10px] font-semibold text-[#B91C1C]">!</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-900">
                    {f.form}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-600 tabular-nums">
                    {f.normalizedFiled ?? f.originalFiled}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600 tabular-nums">
                    {f.financialYear ? `FY ${formatFinancialYearDisplay(f.financialYear)}` : 'null'}
                  </td>
                  <td className="min-w-[220px] px-3 py-2 text-slate-700">{summarizePayload(f)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-600">
          <span className="tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
