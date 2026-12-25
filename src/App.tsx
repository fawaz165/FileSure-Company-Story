import { lazy, Suspense, useMemo, useState } from 'react';
import rawDefaultFilings from '../filings.json';
import { CompanyHeader } from './components/CompanyHeader';
import { CompanyJourney } from './components/CompanyJourney';
import { DataQualityPanel } from './components/DataQualityPanel';
import {
  EmptyDatasetCard,
  FatalErrorBanner,
  PartialRecoveryBanner,
} from './components/ErrorAndEmptyStates';
import { ExecutiveSummary } from './components/ExecutiveSummary';
import { KpiGrid } from './components/KpiGrid';
import { analyzeCompanyFilings } from './engine';

const FinancialCharts = lazy(() =>
  import('./components/FinancialCharts').then((m) => ({ default: m.FinancialCharts })),
);
const FilingExplorer = lazy(() =>
  import('./components/FilingExplorer').then((m) => ({ default: m.FilingExplorer })),
);

function SectionLoadingFallback({
  label,
  minHeightClass,
}: {
  label: string;
  minHeightClass: string;
}) {
  return (
    <div
      className={`rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500 ${minHeightClass}`}
    >
      {label}
    </div>
  );
}

export function App() {
  const [datasetInput, setDatasetInput] = useState<unknown>(rawDefaultFilings);
  const [sourceLabel, setSourceLabel] = useState<string>('filings.json (sample)');
  const [isCustomDataset, setIsCustomDataset] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const analysis = useMemo(() => analyzeCompanyFilings(datasetInput), [datasetInput]);

  const handleLoadJsonText = (jsonText: string, label: string) => {
    setClientError(null);
    setDatasetInput(jsonText);
    setSourceLabel(label);
    setIsCustomDataset(true);
  };

  const handleResetToSample = () => {
    setClientError(null);
    setDatasetInput(rawDefaultFilings);
    setSourceLabel('filings.json (sample)');
    setIsCustomDataset(false);
  };

  const handleReportClientError = (message: string) => {
    setClientError(message);
  };

  const activeFatalMessage =
    clientError ?? (analysis.isFatal ? (analysis.fatalError ?? 'Invalid dataset.') : null);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#1E3A5F] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#1E3A5F] font-mono text-xs font-semibold text-white">
              FS
            </span>
            <span className="text-sm font-semibold tracking-tight text-[#0F172A]">
              FileSure Company Story
            </span>
          </div>
          <span className="text-xs text-slate-500">Client-side corporate filing brief</span>
        </div>
      </div>

      <main
        id="main-content"
        className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
      >
        <CompanyHeader
          overview={activeFatalMessage ? null : analysis.overview}
          ledger={activeFatalMessage ? [] : analysis.ledger}
          isCustomDataset={isCustomDataset || clientError !== null}
          sourceLabel={sourceLabel}
          onLoadJsonText={handleLoadJsonText}
          onResetToSample={handleResetToSample}
          onReportClientError={handleReportClientError}
        />

        {activeFatalMessage ? (
          <FatalErrorBanner message={activeFatalMessage} onResetToSample={handleResetToSample} />
        ) : analysis.overview ? (
          <>
            <PartialRecoveryBanner errors={analysis.recoverableErrors} />

            {analysis.overview.rawRecordCount === 0 ? (
              <EmptyDatasetCard
                companyName={analysis.overview.companyName}
                isCustomDataset={isCustomDataset}
                onResetToSample={handleResetToSample}
              />
            ) : (
              <>
                {analysis.narrative && <ExecutiveSummary narrative={analysis.narrative} />}

                <KpiGrid overview={analysis.overview} ledger={analysis.ledger} />

                <Suspense
                  fallback={
                    <SectionLoadingFallback
                      label="Loading financial charts…"
                      minHeightClass="min-h-[780px]"
                    />
                  }
                >
                  <FinancialCharts ledger={analysis.ledger} hypothetical={analysis.hypothetical} />
                </Suspense>

                <CompanyJourney ledger={analysis.ledger} timeline={analysis.timeline} />

                <DataQualityPanel diagnostics={analysis.diagnostics} />

                <Suspense
                  fallback={
                    <SectionLoadingFallback
                      label="Loading filing explorer…"
                      minHeightClass="min-h-[460px]"
                    />
                  }
                >
                  <FilingExplorer filings={analysis.normalizedFilings} />
                </Suspense>
              </>
            )}
          </>
        ) : null}
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>
            Independent corporate intelligence interface · All figures derived dynamically from
            source filings.
          </span>
          <span>No uploaded files leave your browser.</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
