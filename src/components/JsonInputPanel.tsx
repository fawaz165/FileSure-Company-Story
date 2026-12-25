import { AlertTriangle, CheckCircle2, FileUp, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { MAX_INPUT_BYTES, validateInputByteSize } from '../engine';

interface JsonInputPanelProps {
  isCustomDataset: boolean;
  onLoadJsonText: (jsonText: string, sourceLabel: string) => void;
  onResetToSample: () => void;
  onReportClientError: (message: string) => void;
}

export function JsonInputPanel({
  isCustomDataset,
  onLoadJsonText,
  onResetToSample,
  onReportClientError,
}: JsonInputPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [localHint, setLocalHint] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const sizeCheck = validateInputByteSize(file.size);
    if (!sizeCheck.valid) {
      setLocalHint(sizeCheck.error);
      onReportClientError(sizeCheck.error);
      event.target.value = '';
      return;
    }

    try {
      const text = await file.text();
      setLocalHint(`Loaded "${file.name}" locally (${(file.size / 1024).toFixed(1)} KB).`);
      onLoadJsonText(text, file.name);
      setIsOpen(false);
    } catch {
      const msg = `Could not read local file "${file.name}".`;
      setLocalHint(msg);
      onReportClientError(msg);
    } finally {
      event.target.value = '';
    }
  };

  const handlePasteSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const byteLength = new TextEncoder().encode(pasteText).length;
    const sizeCheck = validateInputByteSize(byteLength);
    if (!sizeCheck.valid) {
      setLocalHint(sizeCheck.error);
      onReportClientError(sizeCheck.error);
      return;
    }
    setLocalHint(null);
    onLoadJsonText(pasteText, 'Pasted JSON');
    setIsOpen(false);
  };

  return (
    <div className="mt-4 border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
          <span>Processed locally in your browser. Files are never sent to external servers.</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            {isOpen ? 'Close JSON Loader' : 'Load Custom JSON'}
          </button>

          {isCustomDataset && (
            <button
              type="button"
              onClick={() => {
                setLocalHint(null);
                setPasteText('');
                onResetToSample();
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#1E3A5F] bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#162d4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset to Sample
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Inspect Another Company Filings JSON
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Upload a `.json` file or paste JSON below (max{' '}
                {(MAX_INPUT_BYTES / (1024 * 1024)).toFixed(0)} MB). Invalid, empty, or oversized
                inputs are handled safely on-device.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close JSON loader"
              className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1E3A5F]">
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Choose .json File</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Upload JSON dataset file"
              />
            </label>

            {localHint && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-700">
                {localHint.includes('exceeds') || localHint.includes('Could not') ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                )}
                {localHint}
              </span>
            )}
          </div>

          <form onSubmit={handlePasteSubmit} className="mt-3">
            <label htmlFor="custom-json-input" className="block text-xs font-medium text-slate-700">
              Or paste raw JSON
            </label>
            <textarea
              id="custom-json-input"
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='{"company": "Example Pvt Ltd", "filings": []}'
              className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[36px] items-center rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#162d4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
              >
                Analyze Pasted JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  setPasteText('');
                  setLocalHint(null);
                }}
                className="inline-flex min-h-[36px] items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
              >
                Clear
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
