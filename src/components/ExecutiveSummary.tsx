import { FileText } from 'lucide-react';
import type { CompanyNarrative } from '../engine';

interface ExecutiveSummaryProps {
  narrative: CompanyNarrative;
}

export function ExecutiveSummary({ narrative }: ExecutiveSummaryProps) {
  const wordCount = narrative.fullText.trim().split(/\s+/).filter(Boolean).length;

  return (
    <section
      aria-labelledby="executive-summary-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          <h2 id="executive-summary-heading" className="text-base font-semibold text-[#0F172A]">
            One-Minute Executive Summary
          </h2>
        </div>
        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
          {wordCount} words · Deterministic brief
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-[15px]">
        {narrative.fullText}
      </p>

      <nav
        aria-label="Quick section jump links"
        className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs"
      >
        <a
          href="#financial-performance"
          className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-[#1E3A5F] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
        >
          Financial Charts &amp; Ledger
        </a>
        <a
          href="#company-journey"
          className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-[#1E3A5F] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
        >
          Year-by-Year Journey
        </a>
        <a
          href="#data-quality"
          className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-[#1E3A5F] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
        >
          Data Quality Register
        </a>
        <a
          href="#filing-explorer"
          className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-[#1E3A5F] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
        >
          Filing Explorer
        </a>
      </nav>
    </section>
  );
}
