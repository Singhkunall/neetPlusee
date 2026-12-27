'use client';

import React, { useMemo, useState } from 'react';
import { BookmarkX, Play, CheckCircle2, ChevronDown, ChevronUp, CalendarClock } from 'lucide-react';
import { useStore } from '@/lib/store';
import { MathText } from '@/components/MathText';
import { SUBJECT_THEMES, SUBPART_LABELS } from '@/lib/utils';
import { ERROR_TAG_META, type ErrorTag } from '@/lib/analytics/errorAutopsy';
import { QuizEngine } from '@/components/QuizEngine';
import type { NEETQuestion, SanitizedQuizQuestion, SubjectId } from '@/types/neet';

type ReviewTab = 'all' | 'due' | 'upcoming';

export default function MistakesPage() {
  const { state, userId, removeMistake } = useStore();
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectId>('all');
  const [tagFilter, setTagFilter] = useState<'all' | ErrorTag>('all');
  const [reviewTab, setReviewTab] = useState<ReviewTab>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [reattemptSession, setReattemptSession] = useState<{
    attemptId?: string;
    title: string;
    questions: (NEETQuestion | SanitizedQuizQuestion)[];
    durationSec: number;
  } | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const allForSubject = useMemo(() => {
    return Object.values(state.mistakes)
      .filter((m) => subjectFilter === 'all' || m.subject === subjectFilter)
      .filter((m) => tagFilter === 'all' || m.lastErrorTag === tagFilter)
      .sort((a, b) => b.lastAttemptedAt.localeCompare(a.lastAttemptedAt));
  }, [state.mistakes, subjectFilter, tagFilter]);

  const dueEntries = useMemo(
    () => allForSubject.filter((m) => !m.nextReviewAt || m.nextReviewAt <= today),
    [allForSubject, today]
  );

  const entries = useMemo(() => {
    if (reviewTab === 'due') return dueEntries;
    if (reviewTab === 'upcoming') {
      return allForSubject.filter((m) => m.nextReviewAt && m.nextReviewAt > today);
    }
    return allForSubject;
  }, [allForSubject, dueEntries, reviewTab, today]);

  const startReattempt = async (targetEntries = entries) => {
    if (targetEntries.length === 0) return;
    if (userId) {
      setStartingQuiz(true);
      try {
        const res = await fetch('/api/quiz/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'mistake-reattempt',
            subject: subjectFilter === 'all' ? undefined : subjectFilter,
            count: targetEntries.length,
          }),
        });
        const data = await res.json();
        if (res.ok && data.questions?.length > 0) {
          setReattemptSession({
            attemptId: data.attemptId,
            title: data.title,
            questions: data.questions,
            durationSec: data.durationSec,
          });
          return;
        }
      } catch {
        // Fallback to local snapshot if network unavailable
      } finally {
        setStartingQuiz(false);
      }
    }

    const qs: NEETQuestion[] = targetEntries.map((e) => ({
      ...e.question,
      subject: e.subject,
      subPart: e.subPart,
      chapterId: e.chapterId,
      chapterTitle: e.chapterTitle,
    }));
    setReattemptSession({
      title: `Mistake Notebook Review (${qs.length} Qs)`,
      questions: qs,
      durationSec: qs.length * 60,
    });
  };

  if (reattemptSession) {
    return (
      <QuizEngine
        title={reattemptSession.title}
        mode="mistake-reattempt"
        questions={reattemptSession.questions}
        durationSeconds={reattemptSession.durationSec}
        attemptId={reattemptSession.attemptId}
        onExit={() => setReattemptSession(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 text-rose-700 dark:text-rose-300 px-3 py-1 text-[11px] font-semibold tabular-nums">
              <BookmarkX className="h-3.5 w-3.5" />
              {allForSubject.length} Pending
            </span>
            {dueEntries.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 px-3 py-1 text-[11px] font-semibold tabular-nums">
                <CalendarClock className="h-3.5 w-3.5" />
                {dueEntries.length} Due Today
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Mistake Notebook
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Spaced-repetition queue (1d → 3d → 7d). Answer correctly 2 times in a row to auto-master.
          </p>
        </div>

        <button
          type="button"
          onClick={() => startReattempt(dueEntries.length > 0 ? dueEntries : entries)}
          disabled={entries.length === 0 || startingQuiz}
          className="min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-40 hover:opacity-90 transition-opacity shrink-0"
        >
          <Play className="h-4 w-4 fill-current" />
          {startingQuiz
            ? 'Preparing Review...'
            : dueEntries.length > 0
            ? `Review Due Mistakes (${dueEntries.length})`
            : `Re-attempt Mistakes as Custom Quiz (${entries.length})`}
        </button>
      </div>

      {/* Subject & Spaced-Repetition Queue Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-1 self-start">
          {(
            [
              { id: 'all', label: `All (${allForSubject.length})` },
              { id: 'due', label: `Due Today (${dueEntries.length})` },
              { id: 'upcoming', label: `Scheduled (${allForSubject.length - dueEntries.length})` },
            ] as { id: ReviewTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReviewTab(t.id)}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                reviewTab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error Autopsy Tag Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTagFilter('all')}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            tagFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400'
          }`}
        >
          All Error Tags
        </button>
        {(Object.keys(ERROR_TAG_META) as ErrorTag[]).map((tk) => {
          const meta = ERROR_TAG_META[tk];
          const active = tagFilter === tk;
          return (
            <button
              key={tk}
              type="button"
              onClick={() => setTagFilter(tk)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                active
                  ? `${meta.badgeClass} ring-1`
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              {meta.emoji} {meta.shortLabel}
            </button>
          );
        })}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {reviewTab === 'due'
              ? 'All caught up for today!'
              : 'Your Mistake Notebook is Clear!'}
          </h2>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Wrong attempts in Practice Sets, Chapter Quizzes, and Full Mocks—as well as flagged PYQs—will automatically appear here for spaced-repetition mastery.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {entries.map((entry) => {
            const theme = SUBJECT_THEMES[entry.subject];
            const isExpanded = expandedId === entry.questionId;
            const isDue = !entry.nextReviewAt || entry.nextReviewAt <= today;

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
                    {entry.lastErrorTag && ERROR_TAG_META[entry.lastErrorTag as ErrorTag] && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          ERROR_TAG_META[entry.lastErrorTag as ErrorTag].badgeClass
                        }`}
                      >
                        {ERROR_TAG_META[entry.lastErrorTag as ErrorTag].emoji}{' '}
                        {ERROR_TAG_META[entry.lastErrorTag as ErrorTag].shortLabel}
                      </span>
                    )}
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
                      {entry.correctStreak}/2 streak
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        isDue
                          ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {isDue ? 'Due Today' : `Next: ${entry.nextReviewAt}`}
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
