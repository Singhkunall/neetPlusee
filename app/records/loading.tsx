import React from 'react';

export default function RecordsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="h-8 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-10 w-40 rounded-xl bg-slate-200 dark:bg-slate-800" />
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5"
          >
            <div className="h-4 w-28 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-3 h-8 w-20 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      {/* Trend & Subject Mastery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
          <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-4 h-64 rounded-xl bg-slate-100 dark:bg-slate-800/50" />
        </div>
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="h-5 w-40 rounded bg-slate-200 dark:bg-slate-800" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
              <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </div>

      {/* Exam History Table */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="h-5 w-36 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 w-full rounded-xl bg-slate-100 dark:bg-slate-800/50" />
          ))}
        </div>
      </div>
    </div>
  );
}
