import { AlertTriangle, CalendarClock, ChevronDown, ChevronRight, History } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCompactInr, formatFinancialYearDisplay, mapIsoDateToIndianFy } from '../engine';
import type { CorporateEvent, FinancialYearRow } from '../engine';

interface CompanyJourneyProps {
  ledger: FinancialYearRow[];
  timeline: CorporateEvent[];
}

interface JourneyChapter {
  key: string;
  label: string;
  ledgerRow: FinancialYearRow | null;
  events: CorporateEvent[];
}

export function CompanyJourney({ ledger, timeline }: CompanyJourneyProps) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  const chapters: JourneyChapter[] = useMemo(() => {
    const ledgerByFy = new Map(ledger.map((r) => [r.financialYear, r]));
    const eventsByKey = new Map<string, CorporateEvent[]>();

    for (const fy of ledger.map((r) => r.financialYear)) {
      eventsByKey.set(fy, []);
    }

    const ungrouped: CorporateEvent[] = [];

    for (const ev of timeline) {
      let targetFy: string | null = ev.financialYear;
      if (!targetFy && ev.filingDate) {
        targetFy = mapIsoDateToIndianFy(ev.filingDate);
      }

      if (targetFy && eventsByKey.has(targetFy)) {
        eventsByKey.get(targetFy)!.push(ev);
      } else if (targetFy) {
        const list = eventsByKey.get(targetFy);
        if (list) list.push(ev);
        else eventsByKey.set(targetFy, [ev]);
      } else {
        ungrouped.push(ev);
      }
    }

    const sortedKeys = [...eventsByKey.keys()].sort();
    const list: JourneyChapter[] = sortedKeys.map((fy) => ({
      key: fy,
      label: `FY ${formatFinancialYearDisplay(fy)}`,
      ledgerRow: ledgerByFy.get(fy) ?? null,
      events: eventsByKey.get(fy) ?? [],
    }));

    if (ungrouped.length > 0) {
      list.push({
        key: 'undated',
        label: 'Undated or Invalid-Date Filings',
        ledgerRow: null,
        events: ungrouped,
      });
    }

    return list;
  }, [ledger, timeline]);

  const toggleKey = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => setExpandedKeys(new Set(chapters.map((c) => c.key)));
  const collapseAll = () => setExpandedKeys(new Set());

  return (
    <section
      id="company-journey"
      aria-labelledby="company-journey-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2 id="company-journey-heading" className="text-base font-semibold text-[#0F172A]">
              Year-by-Year Company Journey
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Financial reporting periods (April–March) separated from filing dates. Expand any year
            to inspect underlying filings, including superseded accounts and same-day events.
          </p>
        </div>

        {chapters.length > 0 && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={expandAll}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
            >
              Collapse All
            </button>
          </div>
        )}
      </div>

      {chapters.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">No chronological company events to display.</p>
      ) : (
        <ol className="mt-5 space-y-3">
          {chapters.map((chapter) => {
            const isExpanded = expandedKeys.has(chapter.key);
            const row = chapter.ledgerRow;
            const isMissing = row?.status === 'missing';
            const isLoss =
              row?.profitInr !== null && row?.profitInr !== undefined && row.profitInr < 0;

            return (
              <li
                key={chapter.key}
                className={`rounded-md border ${
                  isMissing
                    ? 'border-dashed border-slate-300 bg-slate-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleKey(chapter.key)}
                  aria-expanded={isExpanded}
                  className="flex w-full items-start justify-between gap-3 p-3.5 text-left hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F] sm:items-center sm:p-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
                    {isExpanded ? (
                      <ChevronDown
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 sm:mt-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 sm:mt-0"
                        aria-hidden="true"
                      />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F172A] tabular-nums">
                          {chapter.label}
                        </span>

                        {isMissing && (
                          <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                            Accounts Unavailable
                          </span>
                        )}
                        {row?.hasAnomaly && (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                            <AlertTriangle className="h-3 w-3 text-[#B45309]" aria-hidden="true" />
                            Scale Anomaly
                          </span>
                        )}
                        {row?.isRevised && (
                          <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-[#1E3A5F]">
                            Revised Accounts
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          {chapter.events.length} filing{chapter.events.length === 1 ? '' : 's'}
                        </span>
                      </div>

                      {row && row.status === 'available' ? (
                        <p className="mt-1 text-xs text-slate-600 tabular-nums">
                          Revenue:{' '}
                          <span className="font-medium text-[#0F172A]">
                            {formatCompactInr(row.revenueInr)}
                          </span>{' '}
                          · {isLoss ? 'Net Loss' : 'Net Profit'}:{' '}
                          <span
                            className={`font-medium ${
                              isLoss ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                            }`}
                          >
                            {formatCompactInr(row.profitInr)}
                          </span>
                        </p>
                      ) : isMissing ? (
                        <p className="mt-1 text-xs text-slate-600">
                          No financial accounts present for this period.
                        </p>
                      ) : null}
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-200 bg-[#F8FAFC]/60 px-4 py-3">
                    {chapter.events.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        No corporate or financial filings recorded in this period.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {chapter.events.map((ev) => (
                          <li
                            key={ev.eventKey}
                            className={`rounded border bg-white p-3 text-xs ${
                              ev.isSuperseded
                                ? 'border-slate-200 bg-slate-50/70'
                                : ev.hasDataFlag
                                  ? 'border-amber-200'
                                  : 'border-slate-200'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#1E3A5F]">
                                  {ev.filingId}
                                </span>
                                <span className="font-semibold text-[#0F172A]">{ev.title}</span>
                                {ev.isSameDayGroup && (
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                    Same-day filing
                                  </span>
                                )}
                                {ev.duplicateCount > 1 && (
                                  <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                    Deduplicated (×{ev.duplicateCount})
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-600 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <CalendarClock
                                    className="h-3 w-3 text-slate-400"
                                    aria-hidden="true"
                                  />
                                  Filed: {ev.filingDate ?? ev.originalFiled}
                                </span>
                                <span className="text-slate-400">|</span>
                                <span>
                                  Period:{' '}
                                  {ev.financialYear
                                    ? `FY ${formatFinancialYearDisplay(ev.financialYear)}`
                                    : 'Event (FY: null)'}
                                </span>
                              </div>
                            </div>
                            <p className="mt-1.5 text-slate-700">{ev.summary}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
