'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Layers, BookmarkX } from 'lucide-react';
import { MathText } from '@/components/MathText';
import { useStore } from '@/lib/store';
import type { Chapter, PracticeLevel } from '@/types/neet';

const LEVEL_INFO: Record<PracticeLevel, { shortLabel: string; label: string }> = {
  1: { shortLabel: 'Level 1: NCERT Direct', label: 'Level 1: NCERT Direct' },
  2: { shortLabel: 'Level 2: Conceptual', label: 'Level 2: Conceptual & Numerical' },
  3: { shortLabel: 'Level 3: Rank Booster', label: 'Level 3: NEET Rank Booster' },
};

export function PracticeTab({ chapter }: { chapter: Chapter }) {
  const { addMistake } = useStore();
  const [levelFilter, setLevelFilter] = useState<PracticeLevel | 'all'>('all');
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return chapter.practicePool.filter(
      (q) => levelFilter === 'all' || q.level === levelFilter
    );
  }, [chapter.practicePool, levelFilter]);

  const solvedCount = useMemo(
    () => filtered.filter((q) => selected[q.id] !== undefined).length,
    [filtered, selected]
  );

  const progressPct =
    filtered.length > 0 ? Math.round((solvedCount / filtered.length) * 100) : 0;

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2600);
  };

  if (chapter.practicePool.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center">
        <Layers className="h-9 w-9 text-slate-400 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          Untimed Practice Sets for this unit are coming soon
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      {/* 3-Level Segmented Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setLevelFilter('all')}
          className={`min-h-[42px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
            levelFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400'
          }`}
        >
          All ({chapter.practicePool.length})
        </button>
        {([1, 2, 3] as PracticeLevel[]).map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setLevelFilter(lvl)}
            className={`min-h-[42px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
              levelFilter === lvl
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400'
            }`}
          >
            {LEVEL_INFO[lvl].shortLabel} ({chapter.practicePool.filter((q) => q.level === lvl).length})
          </button>
        ))}
      </div>

      {/* Slim Live Progress Strip */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] px-4 py-3 flex items-center gap-4">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
          {solvedCount} / {filtered.length} solved
        </span>
        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
          {progressPct}%
        </span>
      </div>

      {/* Practice Cards */}
      <div className="space-y-4">
        {filtered.map((q, idx) => {
          const chosen = selected[q.id];
          const isAnswered = chosen !== undefined;
          const lvl = (q.level ?? 1) as PracticeLevel;

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-slate-400">#{idx + 1}</span>
                  <span className="rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 font-semibold">
                    {LEVEL_INFO[lvl].label}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">• {q.topic}</span>
                </div>
                <span className="text-[11px] text-slate-400">Instant Feedback • Untimed</span>
              </div>

              <div className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 overflow-x-auto">
                <MathText text={q.question} />
              </div>

              <div className="space-y-2.5">
                {q.options.map((opt, optIdx) => {
                  const isRight = optIdx === q.correctIndex;
                  const isChosen = optIdx === chosen;
                  let cls =
                    'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700';

                  if (isAnswered) {
                    if (isRight) {
                      cls =
                        'border-emerald-500 bg-emerald-50/75 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200';
                    } else if (isChosen) {
                      cls =
                        'border-rose-500 bg-rose-50/75 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => {
                        setSelected((prev) => ({ ...prev, [q.id]: optIdx }));
                        if (optIdx !== q.correctIndex) {
                          addMistake({
                            question: q,
                            subject: chapter.subject,
                            subPart: chapter.subPart,
                            chapterId: chapter.id,
                            chapterTitle: chapter.title,
                            source: 'practice',
                          });
                          triggerToast('Added to Mistake Notebook');
                        }
                      }}
                      className={`w-full min-h-12 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${cls}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="font-bold mr-2">{String.fromCharCode(65 + optIdx)}.</span>
                        <MathText text={opt} />
                      </span>
                      {isAnswered && isRight && <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />}
                      {isAnswered && isChosen && !isRight && <XCircle className="h-4 w-4 text-rose-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-slate-100">Explanation</span>
                    {chosen !== q.correctIndex && (
                      <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        Saved to Mistake Notebook
                      </span>
                    )}
                  </div>
                  <MathText text={q.explanation} />
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Ref: {q.ncertRef}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle Non-Blocking Toast */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold shadow-lg">
          <BookmarkX className="h-3.5 w-3.5 text-rose-400 dark:text-rose-600" />
          {toastMsg}
        </div>
      )}
    </div>
  );
}
