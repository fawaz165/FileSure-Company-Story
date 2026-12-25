import { Building2 } from 'lucide-react';
import rawFilings from '../filings.json';

export function App() {
  const companyName = rawFilings.company;
  const recordCount = rawFilings.filings.length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <header className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2 text-slate-700">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                FileSure Corporate Intelligence — Foundation Shell
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                {companyName}
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Loaded <span className="font-mono font-medium tabular-nums">{recordCount}</span> raw
                filing records from the preserved source dataset.
              </p>
            </div>
          </div>
        </header>
      </main>
    </div>
  );
}

export default App;
