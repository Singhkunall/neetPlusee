'use client';

import React from 'react';
import { Flame, Hourglass, MinusCircle, Sparkles, TrendingUp } from 'lucide-react';
import { ERROR_TAG_META, type ErrorAutopsyReport } from '@/lib/analytics/errorAutopsy';

export function ErrorAutopsyPanel({ report }: { report: ErrorAutopsyReport }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 flex-1 min-w-[240px]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Error Autopsy — Root-Cause Marks Analysis
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {report.headline}
          </p>
        </div>

        {/* Actual vs Potential Score */}
        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 shrink-0">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Actual
            </p>
            <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
              {report.actualScore}
            </p>
          </div>
          <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Potential
            </p>
            <p className="text-base font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
              {report.potentialScore}{' '}
              <span className="text-[11px] font-semibold">/ {report.maxScore}</span>
            </p>
          </div>
        </div>
      </div>

      {/* 3-Card Auto-Diagnostics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300">
            <span>Rushed Blunders (&lt;15s)</span>
            <Flame className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
            {report.rushedBlundersCount}{' '}
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              ({report.rushedBlundersMarksLost} marks lost)
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-orange-200/80 dark:border-orange-900/50 bg-orange-50/50 dark:bg-orange-950/20 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-orange-800 dark:text-orange-300">
            <span>Time Traps (&gt;2m)</span>
            <Hourglass className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
            {report.timeTrapsCount}{' '}
            <span className="text-xs font-semibold text-orange-700 dark:text-orange-300">
              ({report.timeTrapsMinutesWasted}m wasted)
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-800 dark:text-rose-300">
            <span>Negative Marking Drain</span>
            <MinusCircle className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
            -{report.negativeDrainMarks}{' '}
            <span className="text-xs font-semibold">marks</span>
          </p>
        </div>
      </div>

      {/* Root-Cause Breakdown Stacked Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Root-Cause Breakdown (Tagged Lost Marks)
          </span>
          <span className="text-slate-400 tabular-nums">
            {report.totalTaggedLostMarks} marks tagged
          </span>
        </div>

        {report.totalTaggedLostMarks === 0 ? (
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" />
        ) : (
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {report.tagBreakdown.map((item) =>
              item.pct > 0 ? (
                <div
                  key={item.tag}
                  style={{ width: `${item.pct}%` }}
                  className={`${ERROR_TAG_META[item.tag].barColor} h-full transition-all`}
                  title={`${ERROR_TAG_META[item.tag].label}: ${item.marksLost} marks (${item.pct}%)`}
                />
              ) : null
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-300">
          {report.tagBreakdown.map((item) => (
            <span key={item.tag} className="inline-flex items-center gap-1.5 tabular-nums">
              <span className={`h-2 w-2 rounded-full ${ERROR_TAG_META[item.tag].barColor}`} />
              {ERROR_TAG_META[item.tag].emoji} {ERROR_TAG_META[item.tag].shortLabel}:{' '}
              <strong>{item.marksLost}m</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
