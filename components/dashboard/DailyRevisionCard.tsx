'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { SUBJECT_THEMES } from '@/lib/utils';
import type { NEETQuestion, SubjectId } from '@/types/neet';

export interface RevisionStreak {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
}

export interface DueRevisionChapter {
  chapterId: string;
  slug: string;
  title: string;
  subject: SubjectId;
  avgAccuracy: number | null;
  daysSinceRevised: number;
}

export interface DailyRevisionQueueData {
  streak: RevisionStreak;
  dueChapters: DueRevisionChapter[];
  mistakeDrill: {
    unmasteredCount: number;
    drillSize: number;
  };
}

interface DailyRevisionCardProps {
  data: DailyRevisionQueueData | null;
  loading?: boolean;
  onStartDrill: (payload: {
    attemptId: string;
    title: string;
    durationSec: number;
    questions: NEETQuestion[];
  }) => void;
  onRevisionComplete: (nextStreak: RevisionStreak, chapterId: string) => void;
}

export function DailyRevisionCard({
  data,
  loading,
  onStartDrill,
  onRevisionComplete,
}: DailyRevisionCardProps) {
  const [startingDrill, setStartingDrill] = useState(false);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const handleStartDrill = async () => {
    setStartingDrill(true);
    setDrillError(null);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'mistake_quiz', count: 10 }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDrillError(json.error || 'Unable to start mistake drill.');
        return;
      }
      onStartDrill({
        attemptId: json.attemptId,
        title: json.title || '10-Question Mistake Drill',
        durationSec: json.durationSec || 600,
        questions: json.questions || [],
      });
    } catch {
      setDrillError('Network error starting mistake drill. Please retry.');
    } finally {
      setStartingDrill(false);
    }
  };

  const handleMarkRevised = async (chapterId: string) => {
    setMarkingId(chapterId);
    try {
      const res = await fetch('/api/revision/mark-revised', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapterId }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.streak) {
          onRevisionComplete(json.streak, chapterId);
        }
      }
    } finally {
      setMarkingId(null);
    }
  };

  const unmasteredCount = data?.mistakeDrill.unmasteredCount ?? 0;
  const drillSize = data?.mistakeDrill.drillSize ?? 0;
  const dueChapters = data?.dueChapters ?? [];

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Today&apos;s Revision
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clear 10 mistakes or revise a due chapter to keep your daily streak alive
            </p>
          </div>
        </div>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
          <div className="lg:col-span-5 h-36 rounded-xl bg-slate-100 dark:bg-slate-800/50" />
          <div className="lg:col-span-7 h-36 rounded-xl bg-slate-100 dark:bg-slate-800/50" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: 10-Question Mistake Drill */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  10-Q Mistake Drill
                </span>
                <span className="rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                  {unmasteredCount} waiting
                </span>
              </div>

              {unmasteredCount > 0 ? (
                <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {unmasteredCount} {unmasteredCount === 1 ? 'mistake' : 'mistakes'} waiting — Clear{' '}
                  {drillSize} today
                </p>
              ) : (
                <div className="mt-3 flex items-start gap-2.5">
                  <Sparkles className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    All mistakes mastered! Take a chapter quiz to test yourself.
                  </p>
                </div>
              )}

              {drillError && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{drillError}</p>
              )}
            </div>

            <div className="mt-4">
              {unmasteredCount > 0 ? (
                <button
                  onClick={handleStartDrill}
                  disabled={startingDrill}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold transition-colors"
                >
                  {startingDrill ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  Start {drillSize}-Q Mistake Drill
                </button>
              ) : (
                <Link
                  href="/subjects"
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
                >
                  Browse Chapters →
                </Link>
              )}
            </div>
          </div>

          {/* Right: Spaced Revision Queue */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <RotateCcw className="h-3.5 w-3.5" />
                Spaced Revision Queue
              </span>
              <span className="text-[11px] text-slate-400">
                {dueChapters.length} due
              </span>
            </div>

            {dueChapters.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 py-6 px-4 text-center">
                <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto mb-1.5" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  All caught up on revisions
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chapters not revised in 7+ days or under 60% accuracy appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {dueChapters.map((ch) => {
                  const theme = SUBJECT_THEMES[ch.subject] ?? SUBJECT_THEMES.biology;
                  const isMarking = markingId === ch.chapterId;
                  return (
                    <div
                      key={ch.chapterId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize ${theme.badgeBg} ${theme.badgeText}`}
                          >
                            {ch.subject}
                          </span>
                          <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {ch.title}
                          </p>
                        </div>
                        <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {ch.avgAccuracy !== null && (
                            <span
                              className={
                                ch.avgAccuracy < 60
                                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                  : ''
                              }
                            >
                              {ch.avgAccuracy}% accuracy
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Revised {ch.daysSinceRevised}d ago
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/subjects/${ch.subject}/${ch.slug}`}
                          className="min-h-[34px] inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          Revise
                        </Link>
                        <button
                          onClick={() => handleMarkRevised(ch.chapterId)}
                          disabled={isMarking}
                          className="min-h-[34px] inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-2.5 py-1 text-xs font-semibold transition-colors"
                          title="Mark chapter as revised today"
                        >
                          {isMarking ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Mark Revised
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
