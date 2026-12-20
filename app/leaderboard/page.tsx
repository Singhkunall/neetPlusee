'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Award, Lock, Medal, Trophy, Users } from 'lucide-react';
import { getAllChapters } from '@/lib/syllabus';

interface LeaderboardEntry {
  rank: number;
  displayName: string;
  isCurrentUser: boolean;
}

interface MyStanding {
  rank: number;
  totalParticipants: number;
  percentile: number;
  score: number;
  maxScore: number;
  accuracyPct: number;
  displayName: string;
}

interface ScheduledTestOption {
  id: string;
  title: string;
  status: 'upcoming' | 'live' | 'ended';
}

type LeaderboardTab = 'live' | 'full_mock' | 'chapter_quiz';

function LeaderboardContent() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const initialTestId = searchParams.get('testId');
  const initialChapterId = searchParams.get('chapterId');

  const allChapters = useMemo(() => getAllChapters().filter((c) => c.hasFullContent), []);

  const [tab, setTab] = useState<LeaderboardTab>(
    initialTabParam === 'live'
      ? 'live'
      : initialTabParam === 'chapter_quiz'
      ? 'chapter_quiz'
      : 'full_mock'
  );
  const [liveTests, setLiveTests] = useState<ScheduledTestOption[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string>(initialTestId || '');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialChapterId || allChapters[0]?.id || ''
  );

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myStanding, setMyStanding] = useState<MyStanding | null>(null);
  const [totalParticipants, setTotalParticipants] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetch('/api/scheduled-tests')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const list = (data?.tests ?? []) as ScheduledTestOption[];
        setLiveTests(list);
        if (!selectedTestId && list.length > 0) {
          setSelectedTestId(list[0].id);
        }
      })
      .catch(() => {});
  }, [selectedTestId]);

  const fetchLeaderboard = useCallback(async () => {
    if (tab === 'live' && !selectedTestId) {
      setEntries([]);
      setMyStanding(null);
      setTotalParticipants(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (tab === 'live') {
        params.set('mode', 'full_mock');
        params.set('scheduledTestId', selectedTestId);
      } else if (tab === 'chapter_quiz') {
        params.set('mode', 'chapter_quiz');
        if (selectedChapterId) params.set('chapterId', selectedChapterId);
      } else {
        params.set('mode', 'full_mock');
      }

      const res = await fetch(`/api/leaderboard?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setEntries(json.entries ?? []);
        setMyStanding(json.myStanding ?? null);
        setTotalParticipants(json.totalParticipants ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [tab, selectedTestId, selectedChapterId]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const myRowInTop = entries.some((e) => e.isCurrentUser);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Peer Ranking &amp; Leaderboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            First-attempt fair rankings with NEET tie-breaking. Other students&apos; marks are kept private.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-1 self-start">
          {(
            [
              { id: 'live', label: 'Sunday Live Mocks' },
              { id: 'full_mock', label: 'Full Mocks' },
              { id: 'chapter_quiz', label: 'Chapter-wise' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-selector for Live Tests or Chapter-wise */}
      {tab === 'live' && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Select Live Test:
          </label>
          {liveTests.length === 0 ? (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              No scheduled Sunday Live Tests published yet.
            </span>
          ) : (
            <select
              value={selectedTestId}
              onChange={(e) => setSelectedTestId(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              {liveTests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.status.toUpperCase()})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {tab === 'chapter_quiz' && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Select Chapter:
          </label>
          <select
            value={selectedChapterId}
            onChange={(e) => setSelectedChapterId(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            {allChapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.subject.toUpperCase()} — {c.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Your Standing Card */}
      <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-white dark:bg-[#111827] p-5">
        {myStanding ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Your Official Standing (First Attempt)
                </p>
                <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  Rank #{myStanding.rank}{' '}
                  <span className="text-sm font-medium text-slate-400">
                    / {myStanding.totalParticipants}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Percentile</p>
                <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {myStanding.percentile}%ile
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Your Score</p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {myStanding.score} / {myStanding.maxScore}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Accuracy</p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {myStanding.accuracyPct}%
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Award className="h-5 w-5 text-slate-400" />
              <p className="text-sm text-slate-600 dark:text-slate-300">
                You haven&apos;t submitted an attempt for this leaderboard yet.
              </p>
            </div>
            <Link
              href="/mocks"
              className="rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-2 text-xs font-semibold"
            >
              Take a Test →
            </Link>
          </div>
        )}
      </div>

      {/* Privacy-First 2-Column Rankings Table */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
            <Users className="h-4 w-4 text-indigo-500" />
            Top {entries.length} of {totalParticipants} Aspirants
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Lock className="h-3 w-3" />
            Other students&apos; marks are kept private.
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-2.5 animate-pulse">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No ranked submissions yet for this selection.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-5 font-semibold w-28">Rank</th>
                <th className="py-2.5 px-5 font-semibold">Student Name</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {entries.map((entry, idx) => (
                <tr
                  key={`${entry.rank}-${idx}`}
                  className={
                    entry.isCurrentUser
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/30 font-bold'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                  }
                >
                  <td className="py-3 px-5 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      {entry.rank === 1 ? (
                        <Medal className="h-4 w-4 text-amber-500" />
                      ) : entry.rank === 2 ? (
                        <Medal className="h-4 w-4 text-slate-400" />
                      ) : entry.rank === 3 ? (
                        <Medal className="h-4 w-4 text-amber-700" />
                      ) : null}
                      <span className="text-slate-900 dark:text-slate-100">#{entry.rank}</span>
                    </span>
                  </td>
                  <td className="py-3 px-5 text-slate-800 dark:text-slate-200">
                    {entry.displayName}
                    {entry.isCurrentUser && (
                      <span className="ml-2 rounded-full bg-indigo-600 text-white px-2 py-0.5 text-[10px] font-semibold">
                        You
                      </span>
                    )}
                  </td>
                </tr>
              ))}

              {myStanding && !myRowInTop && (
                <tr className="bg-indigo-50/70 dark:bg-indigo-950/30 font-bold border-t-2 border-indigo-200 dark:border-indigo-800">
                  <td className="py-3 px-5 tabular-nums text-slate-900 dark:text-slate-100">
                    #{myStanding.rank}
                  </td>
                  <td className="py-3 px-5 text-slate-800 dark:text-slate-200">
                    {myStanding.displayName}
                    <span className="ml-2 rounded-full bg-indigo-600 text-white px-2 py-0.5 text-[10px] font-semibold">
                      You
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800/40 animate-pulse" />
      }
    >
      <LeaderboardContent />
    </Suspense>
  );
}
