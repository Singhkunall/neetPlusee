'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Play, Clock, ClipboardCheck, ArrowRight, History } from 'lucide-react';
import { QuizEngine } from '@/components/QuizEngine';
import { useStore } from '@/lib/store';
import type { Chapter, NEETQuestion, SanitizedQuizQuestion, ServerGradeResponse } from '@/types/neet';

export function QuizTab({ chapter }: { chapter: Chapter }) {
  const { state, userId } = useStore();
  const [selectedCount, setSelectedCount] = useState<15 | 30 | 45>(15);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<{
    attemptId?: string;
    title: string;
    questions: (NEETQuestion | SanitizedQuizQuestion)[];
    durationSec: number;
    startedAt?: string;
    initialReviewData?: ServerGradeResponse;
  } | null>(null);

  const uniquePool: NEETQuestion[] = useMemo(() => {
    const seen = new Set<string>();
    const list: NEETQuestion[] = [];
    for (const q of [...chapter.quizPool, ...chapter.practicePool, ...chapter.pyqs]) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      list.push({
        ...q,
        subject: chapter.subject,
        subPart: chapter.subPart,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
      });
    }
    return list;
  }, [chapter]);

  const chapterHistory = useMemo(
    () => state.quizHistory.filter((q) => q.chapterId === chapter.id),
    [state.quizHistory, chapter.id]
  );

  const startChapterQuiz = async (count: number) => {
    if (uniquePool.length < count) return;
    setStartError(null);
    setStarting(true);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'chapter',
          chapterId: chapter.id,
          count,
          subject: chapter.subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStartError(data.error ?? 'Failed to start server-graded quiz. Please retry.');
        return;
      }
      setActiveQuiz({
        attemptId: data.attemptId,
        title: data.title,
        questions: data.questions,
        durationSec: data.durationSec,
        startedAt: data.startedAt,
      });
    } catch {
      setStartError('Network error starting quiz. Please check your connection and retry.');
    } finally {
      setStarting(false);
    }
  };

  const openAttemptReview = async (attemptId: string) => {
    setStartError(null);
    setStarting(true);
    try {
      const res = await fetch(`/api/quiz/${attemptId}/review`);
      const data = (await res.json()) as ServerGradeResponse & { error?: string };
      if (!res.ok) {
        setStartError(data.error ?? 'Could not load solution review.');
        return;
      }
      setActiveQuiz({
        attemptId: data.attempt.id,
        title: data.attempt.title,
        questions: data.reviewItems,
        durationSec: data.attempt.totalQuestions * 60,
        initialReviewData: data,
      });
    } catch {
      setStartError('Network error loading solution review.');
    } finally {
      setStarting(false);
    }
  };

  if (activeQuiz) {
    return (
      <QuizEngine
        title={activeQuiz.title}
        mode="chapter"
        questions={activeQuiz.questions}
        durationSeconds={activeQuiz.durationSec}
        startedAt={activeQuiz.startedAt}
        attemptId={activeQuiz.attemptId}
        initialReviewData={activeQuiz.initialReviewData}
        chapterId={chapter.id}
        subject={chapter.subject}
        onExit={() => setActiveQuiz(null)}
      />
    );
  }

  const canStartSelected = uniquePool.length >= selectedCount;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chapter Timed Quiz Launcher */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-3 py-1 text-xs font-semibold">
                <Clock className="h-3.5 w-3.5" />
                1 min / Q
              </span>
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                +4 Correct · -1 Incorrect · 0 Unattempted
              </span>
            </div>

            <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-100">
              Chapter Timed Quiz (CBT Mode)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Draws unique, non-repeating questions from this chapter&apos;s pool ({uniquePool.length} unique Qs available).
            </p>
          </div>

          {uniquePool.length === 0 ? (
            <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
              Question pool for this chapter is being populated. Try one of our full-content chapters or launch the 180-Q Full Mock!
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                {([15, 30, 45] as const).map((cnt) => {
                  const available = uniquePool.length >= cnt;
                  const active = selectedCount === cnt && available;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => available && setSelectedCount(cnt)}
                      disabled={!available}
                      className={`min-h-[68px] flex flex-col items-center justify-center rounded-xl border py-3 px-2 transition-all ${
                        active
                          ? 'border-indigo-600 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/30'
                          : available
                          ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200 hover:border-indigo-400'
                          : 'border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <span className="text-base font-extrabold tabular-nums">{cnt} Qs</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {available ? `${cnt} mins` : `Need ${cnt} Qs`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {startError && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {startError}
                </p>
              )}

              <button
                type="button"
                onClick={() => startChapterQuiz(selectedCount)}
                disabled={!canStartSelected || starting}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-3 text-sm font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity"
              >
                <Play className="h-4 w-4 fill-current" />
                {starting
                  ? 'Starting Timed Quiz...'
                  : `Start Timed Quiz (${selectedCount} Qs · ${selectedCount} mins)`}
              </button>
            </div>
          )}
        </div>

        {/* Full-Length NEET Mock Launcher */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-3 py-1 text-xs font-semibold">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Full NEET (UG) Pattern
            </span>
            <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-100">
              180-Question Full-Length Mock Test
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Exact NTA CBT simulation: 45 Physics, 45 Chemistry, 45 Botany, and 45 Zoology compulsory MCQs in 180 minutes (720 max marks).
            </p>
          </div>

          <Link
            href="/mocks"
            className="min-h-12 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 px-5 py-3 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Go to Full-Length Mock Hub
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Recent Chapter Attempts */}
      {chapterHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <History className="h-4 w-4 text-indigo-500" />
            Recent Chapter Attempts
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {chapterHistory.slice(0, 6).map((attempt) => (
              <div
                key={attempt.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 flex items-center justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {attempt.totalQuestions} Qs • {attempt.accuracy}% acc
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {new Intl.DateTimeFormat('en-US', {
                      timeZone: 'UTC',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    }).format(new Date(attempt.completedAt))}
                  </p>
                </div>
                <div className="flex items-center gap-2 ml-3">
                  <span className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                    {attempt.score}/{attempt.maxScore}
                  </span>
                  {userId && /^[0-9a-f-]{36}$/i.test(attempt.id) && (
                    <button
                      type="button"
                      onClick={() => openAttemptReview(attempt.id)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                    >
                      Review
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
