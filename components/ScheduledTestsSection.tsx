'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, Loader2, Play, Radio, Trophy } from 'lucide-react';
import type { SanitizedQuizQuestion } from '@/types/neet';

export interface ScheduledTestItem {
  id: string;
  title: string;
  description: string | null;
  mode: 'full_mock' | 'chapter_quiz' | 'multi_chapter';
  chapter_id: string | null;
  chapter_ids?: string[];
  question_count: number;
  duration_sec: number;
  starts_at: string;
  ends_at: string;
  status: 'upcoming' | 'live' | 'ended';
  hasAttempted: boolean;
  attemptId: string | null;
  submitted: boolean;
  myScore: number | null;
  myMaxScore: number | null;
  myAccuracy: number | null;
}

function formatCountdown(targetIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 1000));
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

interface ScheduledTestsSectionProps {
  compact?: boolean;
  onStartLiveTest?: (payload: {
    scheduledTestId: string;
    attemptId: string;
    title: string;
    mode: 'full-mock' | 'chapter';
    chapterId?: string;
    durationSec: number;
    startedAt?: string;
    questions: SanitizedQuizQuestion[];
  }) => void;
}

export function ScheduledTestsSection({ compact = false, onStartLiveTest }: ScheduledTestsSectionProps) {
  const [tests, setTests] = useState<ScheduledTestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [startingId, setStartingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/scheduled-tests')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.tests) {
          setTests(data.tests);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleStart = async (t: ScheduledTestItem) => {
    if (!onStartLiveTest) return;
    setStartingId(t.id);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: t.mode === 'full_mock' ? 'full-mock' : 'chapter',
          scheduledTestId: t.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not start live test.');
        return;
      }
      onStartLiveTest({
        scheduledTestId: t.id,
        attemptId: json.attemptId,
        title: json.title || t.title,
        mode: t.mode === 'full_mock' ? 'full-mock' : 'chapter',
        chapterId: t.chapter_id ?? undefined,
        durationSec: json.durationSec || t.duration_sec,
        startedAt: json.startedAt,
        questions: json.questions || [],
      });
    } catch {
      setErrorMsg('Network error starting live test.');
    } finally {
      setStartingId(null);
    }
  };

  if (loading || tests.length === 0) return null;

  const visibleTests = compact
    ? tests.filter((t) => t.status === 'live' || t.status === 'upcoming').slice(0, 2)
    : tests;

  if (visibleTests.length === 0) return null;

  return (
    <section className="rounded-2xl border border-emerald-500/25 bg-white dark:bg-[#111827] p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <Radio className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              All-India Sunday Live Tests
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Single official attempt • Instant privacy-first peer ranking
            </p>
          </div>
        </div>
        <Link
          href="/leaderboard?tab=live"
          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
        >
          <Trophy className="h-3.5 w-3.5" />
          Live Leaderboards →
        </Link>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleTests.map((t) => {
          const isLive = t.status === 'live';
          const isUpcoming = t.status === 'upcoming';
          const isStarting = startingId === t.id;

          return (
            <div
              key={t.id}
              className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {isLive ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-[11px] font-bold">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      LIVE NOW
                    </span>
                  ) : isUpcoming ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                      <Clock className="h-3 w-3" />
                      Starts in {formatCountdown(t.starts_at, nowMs)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-0.5 text-[11px] font-semibold">
                      Ended
                    </span>
                  )}

                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {t.question_count} Qs • {Math.round(t.duration_sec / 60)} mins
                  </span>
                </div>

                <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t.title}
                </h3>
                {t.description && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {t.description}
                  </p>
                )}

                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3 w-3" />
                  {new Intl.DateTimeFormat('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(t.starts_at))}{' '}
                  IST
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                {t.submitted ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Submitted ({t.myScore}/{t.myMaxScore})
                    </span>
                    <Link
                      href={`/leaderboard?tab=live&testId=${t.id}`}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      View Your Rank
                    </Link>
                  </>
                ) : isLive ? (
                  onStartLiveTest ? (
                    <button
                      onClick={() => handleStart(t)}
                      disabled={isStarting}
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold transition-colors"
                    >
                      {isStarting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                      Start Live Test
                    </button>
                  ) : (
                    <Link
                      href="/mocks"
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold transition-colors"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Go to Live Test
                    </Link>
                  )
                ) : isUpcoming ? (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Opens automatically at scheduled start time
                  </span>
                ) : (
                  <Link
                    href={`/leaderboard?tab=live&testId=${t.id}`}
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    View Live Ranks
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
