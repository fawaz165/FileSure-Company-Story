import { AlertCircle, AlertTriangle, FileX2, RotateCcw } from 'lucide-react';
import type { RecoverableRecordError } from '../engine';

interface FatalErrorBannerProps {
  message: string;
  onResetToSample: () => void;
}

export function FatalErrorBanner({ message, onResetToSample }: FatalErrorBannerProps) {
  return (
    <section
      role="alert"
      aria-labelledby="fatal-error-heading"
      className="rounded-lg border border-red-200 bg-red-50 p-5 text-red-950"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="fatal-error-heading" className="text-base font-semibold text-[#B91C1C]">
            Unable to Parse Company Dataset
          </h2>
          <p className="mt-1 break-words text-sm text-red-900">{message}</p>
          <button
            type="button"
            onClick={onResetToSample}
            className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#162d4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to Sample Dataset
          </button>
        </div>
      </div>
    </section>
  );
}

interface PartialRecoveryBannerProps {
  errors: RecoverableRecordError[];
}

export function PartialRecoveryBanner({ errors }: PartialRecoveryBannerProps) {
  if (errors.length === 0) return null;

  return (
    <div
      role="status"
      className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
        <div>
          <p className="font-semibold">
            Partial Record Recovery: {errors.length} malformed record(s) skipped; remaining valid
            filings processed.
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-amber-900">
            {errors.slice(0, 5).map((err) => (
              <li key={err.rawIndex}>
                Row {err.rawIndex + 1}
                {err.filingId ? ` (${err.filingId})` : ''}: {err.reason}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

interface EmptyDatasetCardProps {
  companyName: string;
  onResetToSample?: () => void;
  isCustomDataset: boolean;
}

export function EmptyDatasetCard({
  companyName,
  onResetToSample,
  isCustomDataset,
}: EmptyDatasetCardProps) {
  return (
    <section
      aria-labelledby="empty-dataset-heading"
      className="rounded-lg border border-slate-200 bg-white p-8 text-center"
    >
      <FileX2 className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
      <h2 id="empty-dataset-heading" className="mt-3 text-base font-semibold text-[#0F172A]">
        No Filing Records Available for {companyName}
      </h2>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
        The supplied JSON contains an empty filings array. No financial metrics, charts, or
        corporate events can be derived without source filings.
      </p>
      {isCustomDataset && onResetToSample && (
        <button
          type="button"
          onClick={onResetToSample}
          className="mt-4 inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#162d4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Restore Tarangini Packaging Sample
        </button>
      )}
    </section>
  );
}
