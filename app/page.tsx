'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Play,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  BookmarkX,
  ClipboardCheck,
  Edit3,
  BookOpen,
  Zap,
  Bookmark,
  Dna,
  FlaskConical,
  Atom,
  Target,
  Flame,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import { loadFullMockQuestions, getAllChapters, getChapterById } from '@/lib/syllabus';
import { SUBJECT_THEMES } from '@/lib/utils';
import { QuizEngine } from '@/components/QuizEngine';
import {
  DailyRevisionCard,
  type DailyRevisionQueueData,
  type RevisionStreak,
} from '@/components/dashboard/DailyRevisionCard';
import { ScheduledTestsSection } from '@/components/ScheduledTestsSection';
import type { NEETQuestion, SubjectId } from '@/types/neet';

function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { state, setTargetExamDate } = useStore();
  const [editingDate, setEditingDate] = useState(false);
  const [daysRemaining, setDaysRemaining] = useState<number>(0);
  const [greeting, setGreeting] = useState<string>('Welcome back');
  const [sprintQuestions, setSprintQuestions] = useState<NEETQuestion[] | null>(null);
  const [loadingSprint, setLoadingSprint] = useState(false);
  const [revisionData, setRevisionData] = useState<DailyRevisionQueueData | null>(null);
  const [loadingRevision, setLoadingRevision] = useState(false);
  const [activeDrill, setActiveDrill] = useState<{
    attemptId: string;
    title: string;
    durationSec: number;
    questions: NEETQuestion[];
  } | null>(null);

  const fetchRevisionQueue = React.useCallback(async () => {
    setLoadingRevision(true);
    try {
      const res = await fetch('/api/revision/today');
      if (res.ok) {
        const json = (await res.json()) as DailyRevisionQueueData;
        setRevisionData(json);
      }
    } catch {
      // Non-blocking
    } finally {
      setLoadingRevision(false);
    }
  }, []);

  useEffect(() => {
    fetchRevisionQueue();
  }, [fetchRevisionQueue]);

  const allChapters = useMemo(() => getAllChapters(), []);

  useEffect(() => {
    setGreeting(getGreetingForHour(new Date().getHours()));
    const target = new Date(state.targetExamDate + 'T09:00:00');
    const now = new Date();
    const diff = target.getTime() - now.getTime();
    setDaysRemaining(Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24))));
  }, [state.targetExamDate]);

  const subjectMastery = useMemo(() => {
    const calc = (sub: SubjectId) => {
      const chs = allChapters.filter((c) => c.subject === sub);
      const completed = chs.filter((c) => state.completedChapters.includes(c.id)).length;
      const pct = chs.length > 0 ? Math.round((completed / chs.length) * 100) : 0;
      return { completed, total: chs.length, pct };
    };
    return {
      biology: calc('biology'),
      chemistry: calc('chemistry'),
      physics: calc('physics'),
    };
  }, [allChapters, state.completedChapters]);

  const weakChapters = useMemo(() => {
    return Object.entries(state.chapterAccuracy)
      .map(([chapterId, stats]) => {
        const ch = getChapterById(chapterId);
        if (!ch || !stats || stats.total <= 0) return null;
        const accuracy = Math.round((stats.correct / stats.total) * 100);
        if (!Number.isFinite(accuracy) || accuracy >= 60) return null;
        return { chapter: ch, accuracy, total: stats.total };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [state.chapterAccuracy]);

  const user = state.user?.isAuthenticated ? state.user : null;
  const focusSubject: SubjectId = user?.focusSubject ?? 'biology';

  const recentChapter = useMemo(() => {
    if (state.recentActivity) {
      return getChapterById(state.recentActivity.chapterId);
    }
    return (
      allChapters.find((c) => c.subject === focusSubject && c.hasFullContent) ??
      allChapters.find((c) => c.hasFullContent) ??
      allChapters[0]
    );
  }, [state.recentActivity, allChapters, focusSubject]);

  const firstBookmarkHref = useMemo(() => {
    const first = state.bookmarkedSections[0];
    if (!first) return '/subjects';
    const [chId] = first.split(':');
    const ch = getChapterById(chId);
    return ch ? `/subjects/${ch.subject}/${ch.slug}?tab=study` : '/subjects';
  }, [state.bookmarkedSections]);

  const mistakeCount = Object.keys(state.mistakes).length;
  const totalCompleted = state.completedChapters.length;
  const bookmarkCount = state.bookmarkedSections.length;

  const startDailySprint = async () => {
    setLoadingSprint(true);
    try {
      const pool = await loadFullMockQuestions();
      // Pick 15 evenly spaced questions across Physics, Chemistry, Botany, Zoology
      const step = Math.max(1, Math.floor(pool.length / 15));
      const picked: NEETQuestion[] = [];
      for (let i = 0; i < pool.length && picked.length < 15; i += step) {
        picked.push(pool[i]);
      }
      setSprintQuestions(picked);
    } finally {
      setLoadingSprint(false);
    }
  };

  if (activeDrill) {
    return (
      <QuizEngine
        title={activeDrill.title}
        mode="mistake-reattempt"
        attemptId={activeDrill.attemptId}
        questions={activeDrill.questions}
        durationSeconds={activeDrill.durationSec}
        onExit={() => {
          setActiveDrill(null);
          fetchRevisionQueue();
        }}
      />
    );
  }

  if (sprintQuestions) {
    return (
      <QuizEngine
        title="Daily 15Q Mixed Sprint (PCB)"
        mode="chapter"
        questions={sprintQuestions}
        durationSeconds={15 * 60}
        onExit={() => setSprintQuestions(null)}
      />
    );
  }

  const streakInfo: RevisionStreak = revisionData?.streak ?? {
    currentStreak: state.studyStreak ?? 0,
    longestStreak: state.studyStreak ?? 0,
    studiedToday: false,
  };

  return (
    <div className="space-y-6">
      {/* TOP ROW — Hero & Countdown (12-col Bento) */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
        {/* Personalized Welcome + Resume Learning Card (8 cols) */}
        <div className="md:col-span-2 lg:col-span-8 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-3 py-1 text-xs font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                NMC / NTA 720-Mark Pattern
              </span>
              {user && (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-3 py-1 text-xs font-semibold">
                  <Target className="h-3 w-3" />
                  Target: {user.targetScore}
                </span>
              )}
              {user && (
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 text-xs font-medium">
                  {user.studentClass}
                </span>
              )}
              <span
                title={`Best: ${streakInfo.longestStreak} ${streakInfo.longestStreak === 1 ? 'Day' : 'Days'}`}
                className={
                  streakInfo.studiedToday
                    ? 'inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 px-3 py-1 text-xs font-semibold tabular-nums'
                    : 'inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 px-3 py-1 text-xs font-medium tabular-nums'
                }
              >
                <Flame
                  className={`h-3.5 w-3.5 ${
                    streakInfo.studiedToday ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                  }`}
                />
                {streakInfo.currentStreak} Day Streak
                {!streakInfo.studiedToday && (
                  <span className="hidden sm:inline text-[11px] text-slate-400 font-normal">
                    • Complete 1 drill or revision to keep your streak
                  </span>
                )}
              </span>
            </div>

            <h1 className="mt-3.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {greeting}, {user ? user.name.split(' ')[0] : 'NEET Aspirant'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              {state.recentActivity
                ? 'Pick up your NCERT revision, PYQ drills, and CBT mocks right where you left off.'
                : 'Start with line-by-line NCERT study sheets, labeled diagrams, and instant feedback practice.'}
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
            {recentChapter && (
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${SUBJECT_THEMES[recentChapter.subject].badgeBg} ${SUBJECT_THEMES[recentChapter.subject].badgeText}`}
                >
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {state.recentActivity ? 'Resume Learning' : `Focus: ${SUBJECT_THEMES[focusSubject].label}`}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {recentChapter.title}
                  </p>
                </div>
              </div>
            )}

            {recentChapter && (
              <Link
                href={
                  state.recentActivity
                    ? `/subjects/${recentChapter.subject}/${recentChapter.slug}?tab=${state.recentActivity.tab}`
                    : `/subjects/${focusSubject}`
                }
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
              >
                <Play className="h-4 w-4 fill-current" />
                {state.recentActivity
                  ? 'Continue Studying'
                  : `Start ${SUBJECT_THEMES[focusSubject].label}`}
              </Link>
            )}
          </div>
        </div>

        {/* NEET Countdown Card (4 cols) */}
        <div className="md:col-span-2 lg:col-span-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Calendar className="h-4 w-4 text-indigo-500" />
              {user ? user.targetYear : 'NEET Countdown'}
            </div>
            <button
              onClick={() => setEditingDate((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {editingDate ? 'Done' : 'Edit'}
            </button>
          </div>

          <div className="my-4">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {daysRemaining}
              </span>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Days Left
              </span>
            </div>
            {editingDate ? (
              <input
                type="date"
                value={state.targetExamDate}
                onChange={(e) => setTargetExamDate(e.target.value)}
                className="mt-3 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            ) : (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Target Date:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {state.targetExamDate}
                </span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800/80 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 px-3 py-2">
              <p className="text-slate-500 dark:text-slate-400">Completed</p>
              <p className="font-bold text-slate-900 dark:text-slate-100 text-sm tabular-nums">
                {totalCompleted} / {allChapters.length}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 px-3 py-2">
              <p className="text-slate-500 dark:text-slate-400">Mistakes</p>
              <p className="font-bold text-rose-600 dark:text-rose-400 text-sm tabular-nums">
                {mistakeCount} flagged
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* TODAY'S REVISION & 10-Q MISTAKE DRILL */}
      <DailyRevisionCard
        data={revisionData}
        loading={loadingRevision}
        onStartDrill={(payload) => setActiveDrill(payload)}
        onRevisionComplete={(nextStreak, chapterId) => {
          setRevisionData((prev) =>
            prev
              ? {
                  ...prev,
                  streak: nextStreak,
                  dueChapters: prev.dueChapters.filter((c) => c.chapterId !== chapterId),
                }
              : prev
          );
        }}
      />

      {/* ALL-INDIA SUNDAY LIVE TESTS */}
      <ScheduledTestsSection compact />

      {/* MIDDLE ROW — Subject Mastery Grid (3 equal cards) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Subject Mastery
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump straight into a subject or filter by branch
            </p>
          </div>
          <Link
            href="/subjects"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            All {allChapters.length} Units <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Biology Card (Emerald) */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <Link href="/subjects/biology" className="flex items-center gap-2.5 group">
                  <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    <Dna className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      Biology
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      50% Weightage • 360 Marks
                    </p>
                  </div>
                </Link>
                <span className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {subjectMastery.biology.pct}%
                </span>
              </div>

              <div className="mt-4 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${subjectMastery.biology.pct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {subjectMastery.biology.completed} of {subjectMastery.biology.total} units completed
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <Link
                href="/subjects/biology?part=botany"
                className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
              >
                Botany
              </Link>
              <Link
                href="/subjects/biology?part=zoology"
                className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
              >
                Zoology
              </Link>
            </div>
          </div>

          {/* Chemistry Card (Indigo) */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <Link href="/subjects/chemistry" className="flex items-center gap-2.5 group">
                  <div className="p-2 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                    <FlaskConical className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      Chemistry
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      25% Weightage • 180 Marks
                    </p>
                  </div>
                </Link>
                <span className="text-lg font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {subjectMastery.chemistry.pct}%
                </span>
              </div>

              <div className="mt-4 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                  style={{ width: `${subjectMastery.chemistry.pct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {subjectMastery.chemistry.completed} of {subjectMastery.chemistry.total} units completed
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <Link
                href="/subjects/chemistry?part=physical"
                className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 transition-colors"
              >
                Physical
              </Link>
              <Link
                href="/subjects/chemistry?part=organic"
                className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 transition-colors"
              >
                Organic
              </Link>
              <Link
                href="/subjects/chemistry?part=inorganic"
                className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 transition-colors"
              >
                Inorganic
              </Link>
            </div>
          </div>

          {/* Physics Card (Amber) */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <Link href="/subjects/physics" className="flex items-center gap-2.5 group">
                  <div className="p-2 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                    <Atom className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                      Physics
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      25% Weightage • 180 Marks
                    </p>
                  </div>
                </Link>
                <span className="text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                  {subjectMastery.physics.pct}%
                </span>
              </div>

              <div className="mt-4 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${subjectMastery.physics.pct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {subjectMastery.physics.completed} of {subjectMastery.physics.total} units completed
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <Link
                href="/subjects/physics?part=physics-11"
                className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                Class 11
              </Link>
              <Link
                href="/subjects/physics?part=physics-12"
                className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                Class 12
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* BOTTOM ROW — Actionable Insights (2 cards) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Weak Chapters & Mistakes Card */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Weak Chapters &amp; Mistakes
                </h2>
              </div>
              <span className="rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                {mistakeCount} pending
              </span>
            </div>

            {weakChapters.length === 0 && mistakeCount === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Clean slate — zero weak chapters yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Take a chapter quiz or daily sprint. Chapters under 60% accuracy and wrong answers will appear here automatically.
                </p>
              </div>
            ) : weakChapters.length === 0 ? (
              <div className="rounded-xl border border-rose-200/70 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 p-5">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  You have {mistakeCount} saved {mistakeCount === 1 ? 'mistake' : 'mistakes'} to review
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Re-attempt them in a custom quiz and answer each correctly twice in a row to clear it.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {weakChapters.slice(0, 3).map(({ chapter, accuracy, total }) => (
                  <Link
                    key={chapter.id}
                    href={`/subjects/${chapter.subject}/${chapter.slug}?tab=practice`}
                    className="flex items-center justify-between rounded-xl border border-amber-200/70 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 px-4 py-3 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {chapter.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {chapter.subject.toUpperCase()} • {total} Qs attempted
                      </p>
                    </div>
                    <span className="rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-1 text-xs font-bold tabular-nums shrink-0 ml-3">
                      {accuracy}%
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/mistakes"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <BookmarkX className="h-4 w-4 text-rose-500" />
            Fix Mistakes Now
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Quick Launchpad Card */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-indigo-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Quick Launchpad
                </h2>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                1-Click Practice
              </span>
            </div>

            <div className="space-y-2.5">
              <Link
                href="/mocks"
                className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 hover:border-indigo-500/40 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                    <ClipboardCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Start 180Q Full NEET Mock
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      3 Hours • 720 Marks • +4 / -1 NTA CBT
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </Link>

              <button
                type="button"
                onClick={startDailySprint}
                disabled={loadingSprint}
                className="w-full flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 text-left hover:border-emerald-500/40 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 disabled:opacity-60 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {loadingSprint ? 'Loading 15Q Sprint...' : 'Daily 15Q Mixed Sprint'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      15 Minutes • Physics, Chemistry &amp; Biology
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </button>

              <Link
                href="/bookmarks"
                className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 hover:border-amber-500/40 hover:bg-amber-50/40 dark:hover:bg-amber-950/20 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
                    <Bookmark className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Bookmarked Notes
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {bookmarkCount === 0
                        ? 'Bookmark key NCERT sections while reading'
                        : `${bookmarkCount} saved NCERT ${bookmarkCount === 1 ? 'section' : 'sections'}`}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
