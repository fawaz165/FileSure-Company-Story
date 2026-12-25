import { Building2, Calendar, Info, Users } from 'lucide-react';
import { formatFinancialYearDisplay } from '../engine';
import type { FinancialOverview, FinancialYearRow } from '../engine';
import { JsonInputPanel } from './JsonInputPanel';

interface CompanyHeaderProps {
  overview: FinancialOverview | null;
  ledger: FinancialYearRow[];
  isCustomDataset: boolean;
  sourceLabel: string;
  onLoadJsonText: (jsonText: string, sourceLabel: string) => void;
  onResetToSample: () => void;
  onReportClientError: (message: string) => void;
}

export function CompanyHeader({
  overview,
  ledger,
  isCustomDataset,
  sourceLabel,
  onLoadJsonText,
  onResetToSample,
  onReportClientError,
}: CompanyHeaderProps) {
  const firstFy = ledger[0]?.financialYear;
  const lastFy = ledger[ledger.length - 1]?.financialYear;
  const reportingPeriod =
    firstFy && lastFy
      ? `FY ${formatFinancialYearDisplay(firstFy)} to FY ${formatFinancialYearDisplay(lastFy)}`
      : 'No financial reporting periods recorded';

  return (
    <header className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="shrink-0 rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 text-[#1E3A5F]">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-[#1E3A5F] uppercase">
                Corporate Filing Story
              </span>
              <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                Source: {sourceLabel}
              </span>
            </div>
            <h1 className="mt-1 break-words text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">
              {overview?.companyName ?? 'Invalid or Unloaded Company Dataset'}
            </h1>
          </div>
        </div>
      </div>

      {overview?.datasetNote && (
        <div
          role="note"
          className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div>
            <span className="font-semibold">Fictional Dataset Disclosure:</span>{' '}
            <span>{overview.datasetNote}</span>
          </div>
        </div>
      )}

      {overview && (
        <dl className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Incorporation Date
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium text-[#0F172A] tabular-nums">
              {overview.incorporationDate ?? 'Not recorded'}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs font-medium text-slate-500">Financial Reporting Period</dt>
            <dd className="mt-1 text-sm font-medium text-[#0F172A] tabular-nums">
              {reportingPeriod}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Founding Directors
            </dt>
            <dd className="mt-1 break-words text-sm font-medium text-[#0F172A]">
              {overview.foundingDirectors.length > 0
                ? overview.foundingDirectors.join(', ')
                : 'Not recorded'}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs font-medium text-slate-500">
              Latest Recorded Directors (per filings)
            </dt>
            <dd className="mt-1 break-words text-sm font-medium text-[#0F172A]">
              {overview.currentDirectors.length > 0
                ? overview.currentDirectors.join(', ')
                : 'Not recorded'}
            </dd>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Derived from available filings; not independently verified against live MCA records.
            </p>
          </div>
        </dl>
      )}

      <JsonInputPanel
        isCustomDataset={isCustomDataset}
        onLoadJsonText={onLoadJsonText}
        onResetToSample={onResetToSample}
        onReportClientError={onReportClientError}
      />
    </header>
  );
}
