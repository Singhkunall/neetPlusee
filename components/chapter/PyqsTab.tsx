'use client';

import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileQuestion,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { MathText } from '@/components/MathText';
import { useStore } from '@/lib/store';
import type { Chapter, Difficulty, QuestionFormat } from '@/types/neet';

export function PyqsTab({ chapter }: { chapter: Chapter }) {
  const { state, addMistake } = useStore();
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [diffFilter, setDiffFilter] = useState<'all' | Difficulty>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | QuestionFormat>('all');
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({});
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const years = useMemo(() => {
    const ys = Array.from(new Set(chapter.pyqs.map((q) => q.year).filter((y): y is number => !!y)));
    return ys.sort((a, b) => b - a);
  }, [chapter.pyqs]);

  const filtered = useMemo(() => {
    return chapter.pyqs.filter((q) => {
      if (yearFilter !== 'all' && String(q.year) !== yearFilter) return false;
      if (diffFilter !== 'all' && q.difficulty !== diffFilter) return false;
      if (formatFilter !== 'all' && q.format !== formatFilter) return false;
      return true;
    });
  }, [chapter.pyqs, yearFilter, diffFilter, formatFilter]);

  const activeFilterCount =
    (yearFilter !== 'all' ? 1 : 0) +
    (diffFilter !== 'all' ? 1 : 0) +
    (formatFilter !== 'all' ? 1 : 0);

  if (chapter.pyqs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center">
        <FileQuestion className="h-9 w-9 text-slate-400 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          PYQs for this unit are being curated
        </p>
      </div>
    );
  }

  const filterSelects = (
    <>
      <select
        value={yearFilter}
        onChange={(e) => setYearFilter(e.target.value)}
        className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
      >
        <option value="all">All Years</option>
        {years.map((y) => (
          <option key={y} value={String(y)}>
            NEET {y}
          </option>
        ))}
      </select>

      <select
        value={diffFilter}
        onChange={(e) => setDiffFilter(e.target.value as 'all' | Difficulty)}
        className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
      >
        <option value="all">All Difficulties</option>
        <option value="Easy">Easy</option>
        <option value="Medium">Medium</option>
        <option value="Hard">Hard</option>
      </select>

      <select
        value={formatFilter}
        onChange={(e) => setFormatFilter(e.target.value as 'all' | QuestionFormat)}
        className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
      >
        <option value="all">All Formats</option>
        <option value="Standard MCQ">Standard MCQ</option>
        <option value="Assertion-Reason">Assertion-Reason</option>
        <option value="Statement I & II">Statement I &amp; II</option>
        <option value="Match the Following">Match the Following</option>
        <option value="Diagram-Based">Diagram-Based</option>
      </select>
    </>
  );

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Desktop/Tablet Inline Sticky Filter Bar */}
      <div className="hidden md:flex items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] px-4 py-3 sticky top-48 z-10">
        {filterSelects}
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setYearFilter('all');
              setDiffFilter('all');
              setFormatFilter('all');
            }}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Reset
          </button>
        )}
        <span className="ml-auto text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Showing {filtered.length} of {chapter.pyqs.length} PYQs
        </span>
      </div>

      {/* Mobile Compact Filter Trigger */}
      <div className="flex md:hidden items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] px-4 py-3">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-indigo-600 text-white px-1.5 py-0.5 text-[10px] font-bold">
              {activeFilterCount}
            </span>
          )}
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {filtered.length} / {chapter.pyqs.length} PYQs
        </span>
      </div>

      {/* Mobile Filter Bottom Sheet */}
      {mobileFiltersOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-xs"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Filter PYQs</h3>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                aria-label="Close filters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-3">{filterSelects}</div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setYearFilter('all');
                  setDiffFilter('all');
                  setFormatFilter('all');
                }}
                className="min-h-12 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="min-h-12 flex-1 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
              >
                Show {filtered.length} PYQs
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PYQ Cards */}
      <div className="space-y-4">
        {filtered.map((q) => {
          const chosen = selectedOptions[q.id];
          const isAnswered = chosen !== undefined;
          const isFlagged = !!state.mistakes[q.id];
          const isSolutionOpen = !!openSolutions[q.id];

          const diffBadge =
            q.difficulty === 'Easy'
              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              : q.difficulty === 'Medium'
              ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
              : 'bg-rose-500/12 text-rose-700 dark:text-rose-300';

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4"
            >
              {/* Top Meta Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {q.year && (
                    <span className="rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 font-bold">
                      NEET {q.year}
                    </span>
                  )}
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 font-medium">
                    {q.topic}
                  </span>
                  <span className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {q.format}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${diffBadge}`}>
                    {q.difficulty}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    addMistake({
                      question: q,
                      subject: chapter.subject,
                      subPart: chapter.subPart,
                      chapterId: chapter.id,
                      chapterTitle: chapter.title,
                      source: 'pyq',
                    })
                  }
                  className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isFlagged
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  {isFlagged ? 'In Mistake Notebook' : 'Save to Mistakes'}
                </button>
              </div>

              <div className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 overflow-x-auto">
                <MathText text={q.question} />
              </div>

              {/* Full-Width Clickable Option Cards (min-h-12) */}
              <div className="space-y-2.5">
                {q.options.map((opt, idx) => {
                  const isRight = idx === q.correctIndex;
                  const isChosen = idx === chosen;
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
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedOptions((prev) => ({ ...prev, [q.id]: idx }));
                        if (idx !== q.correctIndex) {
                          addMistake({
                            question: q,
                            subject: chapter.subject,
                            subPart: chapter.subPart,
                            chapterId: chapter.id,
                            chapterTitle: chapter.title,
                            source: 'pyq',
                          });
                        }
                      }}
                      className={`w-full min-h-12 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${cls}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                        <MathText text={opt} />
                      </span>
                      {isAnswered && isRight && <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />}
                      {isAnswered && isChosen && !isRight && <XCircle className="h-4 w-4 text-rose-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenSolutions((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {isSolutionOpen
                    ? 'Hide Step-by-Step Solution'
                    : 'Step-by-Step Solution & NCERT Ref'}
                  {isSolutionOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {isSolutionOpen && (
                  <div className="mt-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300 space-y-1.5">
                    <MathText text={q.explanation} />
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      NCERT Ref: {q.ncertRef}
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
