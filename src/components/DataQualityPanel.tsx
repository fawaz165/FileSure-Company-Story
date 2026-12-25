import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import type { DiagnosticIssue } from '../engine';

interface DataQualityPanelProps {
  diagnostics: DiagnosticIssue[];
}

interface DiagnosticGroup {
  key: string;
  title: string;
  description: string;
  items: DiagnosticIssue[];
}

function getBadgeStyle(issue: DiagnosticIssue): { label: string; className: string } {
  if (issue.category === 'source-limitation') {
    return {
      label: 'Source Note',
      className: 'border-slate-200 bg-slate-100 text-slate-700',
    };
  }
  if (issue.category === 'suspected-anomaly') {
    return {
      label: 'Suspected Anomaly',
      className: 'border-amber-200 bg-amber-50 text-[#B45309]',
    };
  }
  if (issue.severity === 'error') {
    return {
      label: 'Error',
      className: 'border-red-200 bg-red-50 text-[#B91C1C]',
    };
  }
  if (issue.severity === 'warning') {
    return {
      label: 'Confirmed Issue',
      className: 'border-amber-200 bg-amber-50 text-[#B45309]',
    };
  }
  return {
    label: 'Normalized',
    className: 'border-blue-200 bg-blue-50 text-[#1E3A5F]',
  };
}

function IssueIcon({ issue }: { issue: DiagnosticIssue }) {
  if (issue.severity === 'error') {
    return <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />;
  }
  if (issue.severity === 'warning' || issue.category === 'suspected-anomaly') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />;
  }
  return <Info className="h-4 w-4 shrink-0 text-[#1E3A5F]" aria-hidden="true" />;
}

export function DataQualityPanel({ diagnostics }: DataQualityPanelProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const confirmed = diagnostics.filter(
    (d) =>
      d.category === 'confirmed-issue' ||
      d.category === 'record-error' ||
      d.category === 'fatal-error',
  );
  const suspected = diagnostics.filter((d) => d.category === 'suspected-anomaly');
  const limitations = diagnostics.filter((d) => d.category === 'source-limitation');

  const groups: DiagnosticGroup[] = [
    {
      key: 'confirmed',
      title: 'Confirmed Data Issues & Normalizations',
      description:
        'Verified structural differences, missing periods, duplicates, and revisions resolved deterministically.',
      items: confirmed,
    },
    {
      key: 'suspected',
      title: 'Suspected Anomalies',
      description:
        'Unusual figures or inverted dates preserved unchanged without speculative correction.',
      items: suspected,
    },
    {
      key: 'limitations',
      title: 'Source Limitations',
      description:
        'Observations about dataset scope that do not establish statutory non-compliance.',
      items: limitations,
    },
  ].filter((g) => g.items.length > 0);

  const toggleIssue = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section
      id="data-quality"
      aria-labelledby="data-quality-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          <h2 id="data-quality-heading" className="text-base font-semibold text-[#0F172A]">
            Data Quality &amp; Transparency Register
          </h2>
        </div>
        <span className="font-mono text-xs text-slate-600 tabular-nums">
          {diagnostics.length} item{diagnostics.length === 1 ? '' : 's'} detected
        </span>
      </div>

      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">No data quality issues detected.</p>
      ) : (
        <div className="mt-5 space-y-6">
          {groups.map((group) => (
            <div key={group.key}>
              <div className="border-b border-slate-200 pb-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  {group.title}{' '}
                  <span className="font-mono text-xs font-normal text-slate-500">
                    ({group.items.length})
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">{group.description}</p>
              </div>

              <ul className="mt-3 space-y-2.5">
                {group.items.map((issue) => {
                  const isOpen = expandedIds.has(issue.id);
                  const badge = getBadgeStyle(issue);

                  return (
                    <li key={issue.id} className="rounded-md border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => toggleIssue(issue.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-start justify-between gap-3 p-3.5 text-left hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <IssueIcon issue={issue} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[#0F172A] sm:text-sm">
                                {issue.title}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            {issue.affectedFilingIds.length > 0 && (
                              <p className="mt-1 font-mono text-[11px] text-slate-500">
                                Filings: {issue.affectedFilingIds.join(', ')}
                              </p>
                            )}
                          </div>
                        </div>

                        {isOpen ? (
                          <ChevronDown
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {isOpen && (
                        <dl className="space-y-2.5 border-t border-slate-100 bg-[#F8FAFC] p-3.5 text-xs">
                          <div>
                            <dt className="font-semibold text-slate-700">
                              What Was Found &amp; Why It Matters
                            </dt>
                            <dd className="mt-0.5 leading-relaxed text-slate-700">
                              {issue.explanation}
                            </dd>
                          </div>

                          <div>
                            <dt className="font-semibold text-slate-700">How Handled</dt>
                            <dd className="mt-0.5 leading-relaxed text-slate-700">
                              {issue.handlingDecision}
                            </dd>
                          </div>

                          {issue.originalValues.length > 0 && (
                            <div>
                              <dt className="font-semibold text-slate-700">
                                Original Source Values
                              </dt>
                              <dd className="mt-1 space-y-1">
                                {issue.originalValues.map((val, idx) => (
                                  <div
                                    key={`${issue.id}-orig-${idx}`}
                                    className="break-words rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-700"
                                  >
                                    {val}
                                  </div>
                                ))}
                              </dd>
                            </div>
                          )}

                          <div>
                            <dt className="font-semibold text-slate-700">Remaining Uncertainty</dt>
                            <dd className="mt-0.5 text-slate-600">{issue.remainingUncertainty}</dd>
                          </div>
                        </dl>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
