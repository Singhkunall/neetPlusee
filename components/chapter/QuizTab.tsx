'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Play, Clock, ClipboardCheck, ArrowRight, History } from 'lucide-react';
import { QuizEngine } from '@/components/QuizEngine';
import { useStore } from '@/lib/store';
import type { Chapter, NEETQuestion } from '@/types/neet';

export function QuizTab({ chapter }: { chapter: Chapter }) {
  const { state } = useStore();
  const [selectedCount, setSelectedCount] = useState<15 | 30 | 45>(15);
  const [activeQuiz, setActiveQuiz] = useState<{
    title: string;
    questions: NEETQuestion[];
    durationSec: number;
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

  const startChapterQuiz = (count: number) => {
    if (uniquePool.length < count) return;
    setActiveQuiz({
      title: `${chapter.title} — ${count}Q Timed Quiz`,
      questions: uniquePool.slice(0, count),
      durationSec: count * 60,
    });
  };

  if (activeQuiz) {
    return (
      <QuizEngine
        title={activeQuiz.title}
        mode="chapter"
        questions={activeQuiz.questions}
        durationSeconds={activeQuiz.durationSec}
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

              <button
                type="button"
                onClick={() => startChapterQuiz(selectedCount)}
                disabled={!canStartSelected}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-3 text-sm font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Timed Quiz ({selectedCount} Qs · {selectedCount} mins)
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
                    {new Date(attempt.completedAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-100 ml-3">
                  {attempt.score}/{attempt.maxScore}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
