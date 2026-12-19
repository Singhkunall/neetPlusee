'use client';

import React, { useMemo, useState } from 'react';
import { BookmarkX, Play, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { useStore } from '@/lib/store';
import { MathText } from '@/components/MathText';
import { SUBJECT_THEMES, SUBPART_LABELS } from '@/lib/utils';
import { QuizEngine } from '@/components/QuizEngine';
import type { NEETQuestion, SubjectId } from '@/types/neet';

export default function MistakesPage() {
  const { state, removeMistake } = useStore();
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectId>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reattemptQuestions, setReattemptQuestions] = useState<NEETQuestion[] | null>(null);

  const entries = useMemo(() => {
    return Object.values(state.mistakes)
      .filter((m) => subjectFilter === 'all' || m.subject === subjectFilter)
      .sort((a, b) => b.lastAttemptedAt.localeCompare(a.lastAttemptedAt));
  }, [state.mistakes, subjectFilter]);

  const startReattempt = () => {
    if (entries.length === 0) return;
    const qs: NEETQuestion[] = entries.map((e) => ({
      ...e.question,
      subject: e.subject,
      subPart: e.subPart,
      chapterId: e.chapterId,
      chapterTitle: e.chapterTitle,
    }));
    setReattemptQuestions(qs);
  };

  if (reattemptQuestions) {
    return (
      <QuizEngine
        title={`Mistake Notebook Re-attempt (${reattemptQuestions.length} Qs)`}
        mode="mistake-reattempt"
        questions={reattemptQuestions}
        durationSeconds={reattemptQuestions.length * 60}
        onExit={() => setReattemptQuestions(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 text-rose-700 dark:text-rose-300 px-3 py-1 text-[11px] font-semibold tabular-nums">
            <BookmarkX className="h-3.5 w-3.5" />
            {entries.length} Pending {entries.length === 1 ? 'Mistake' : 'Mistakes'}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Mistake Notebook
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Answer a question correctly 2 times in a row during re-attempts to auto-master and clear it.
          </p>
        </div>

        <button
          type="button"
          onClick={startReattempt}
          disabled={entries.length === 0}
          className="min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-40 hover:opacity-90 transition-opacity shrink-0"
        >
          <Play className="h-4 w-4 fill-current" />
          Re-attempt Mistakes as Custom Quiz ({entries.length})
        </button>
      </div>

      {/* Subject Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(['all', 'biology', 'chemistry', 'physics'] as const).map((sub) => (
          <button
            key={sub}
            type="button"
            onClick={() => setSubjectFilter(sub)}
            className={`min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-xs font-semibold border transition-colors ${
              subjectFilter === sub
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400'
            }`}
          >
            {sub === 'all' ? 'All Subjects' : SUBJECT_THEMES[sub].label}
          </button>
        ))}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Your Mistake Notebook is Clear!
          </h2>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Wrong attempts in Practice Sets, Chapter Quizzes, and Full Mocks—as well as flagged PYQs—will automatically appear here for targeted mastery.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {entries.map((entry) => {
            const theme = SUBJECT_THEMES[entry.subject];
            const isExpanded = expandedId === entry.questionId;
            return (
              <div
                key={entry.questionId}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-md px-2 py-0.5 font-semibold ${theme.badgeBg} ${theme.badgeText}`}>
                      {SUBPART_LABELS[entry.subPart]}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {entry.chapterTitle}
                    </span>
                    <span className="text-slate-400">• {entry.question.topic}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-rose-500/12 text-rose-700 dark:text-rose-300 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                      Missed {entry.wrongCount}x
                    </span>
                    <span className="rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                      {entry.correctStreak}/2 correct to master
                    </span>
                    <button
                      type="button"
                      onClick={() => removeMistake(entry.questionId)}
                      className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                      title="Mark Mastered"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Mastered
                    </button>
                  </div>
                </div>

                <div className="text-sm leading-relaxed text-slate-900 dark:text-slate-100 overflow-x-auto">
                  <MathText text={entry.question.question} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    Correct Answer: {String.fromCharCode(65 + entry.question.correctIndex)}.{' '}
                    <MathText text={entry.question.options[entry.question.correctIndex]} />
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : entry.questionId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {isExpanded ? 'Hide Solution' : 'View Solution'}
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {isExpanded && (
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300 space-y-1">
                    <MathText text={entry.question.explanation} />
                    <p className="text-[11px] font-semibold text-slate-400">
                      Ref: {entry.question.ncertRef}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
