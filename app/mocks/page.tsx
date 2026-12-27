'use client';

import React, { useMemo, useState } from 'react';
import { ClipboardCheck, Play, Clock, Award, Layers, History, Calendar } from 'lucide-react';
import { PYQ_PAPER_YEARS } from '@/lib/syllabus';
import { useStore } from '@/lib/store';
import { QuizEngine } from '@/components/QuizEngine';
import { ScheduledTestsSection } from '@/components/ScheduledTestsSection';
import { predictNeetRank } from '@/lib/rankPredictor';
import type { NEETQuestion, SanitizedQuizQuestion, ServerGradeResponse } from '@/types/neet';

export default function MocksPage() {
  const { state, userId } = useStore();
  const [activeQuestions, setActiveQuestions] = useState<(NEETQuestion | SanitizedQuizQuestion)[] | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | undefined>(undefined);
  const [activeReviewData, setActiveReviewData] = useState<ServerGradeResponse | undefined>(undefined);
  const [activeTitle, setActiveTitle] = useState<string>('Full-Length NEET (UG) Mock Test — 720 Marks');
  const [activeDuration, setActiveDuration] = useState<number>(180 * 60);
  const [activeStartedAt, setActiveStartedAt] = useState<string | undefined>(undefined);
  const [activeMode, setActiveMode] = useState<'full-mock' | 'chapter'>('full-mock');
  const [activeChapterId, setActiveChapterId] = useState<string | undefined>(undefined);
  const [activeScheduledTestId, setActiveScheduledTestId] = useState<string | undefined>(undefined);
  const [loadingMock, setLoadingMock] = useState(false);
  const [mockError, setMockError] = useState<string | null>(null);

  const mockHistory = useMemo(
    () => state.quizHistory.filter((q) => q.mode === 'full-mock'),
    [state.quizHistory]
  );

  const startFullMock = async () => {
    setMockError(null);
    setLoadingMock(true);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'full-mock', count: 180 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMockError(data.error ?? 'Failed to start Full-Length Mock. Please retry.');
        return;
      }
      setActiveAttemptId(data.attemptId);
      setActiveReviewData(undefined);
      setActiveTitle(data.title);
      setActiveDuration(data.durationSec);
      setActiveStartedAt(data.startedAt);
      setActiveQuestions(data.questions);
    } catch {
      setMockError('Network error preparing mock test. Please check your connection and retry.');
    } finally {
      setLoadingMock(false);
    }
  };

  const startYearPyqPaper = async (year: number) => {
    setMockError(null);
    setLoadingMock(true);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'chapter', year }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMockError(data.error ?? `No PYQ paper available for ${year}.`);
        return;
      }
      setActiveAttemptId(data.attemptId);
      setActiveReviewData(undefined);
      setActiveTitle(data.title);
      setActiveDuration(data.durationSec);
      setActiveStartedAt(data.startedAt);
      setActiveQuestions(data.questions);
    } catch {
      setMockError('Network error loading PYQ paper. Please retry.');
    } finally {
      setLoadingMock(false);
    }
  };

  const openMockReview = async (attemptId: string) => {
    setMockError(null);
    setLoadingMock(true);
    try {
      const res = await fetch(`/api/quiz/${attemptId}/review`);
      const data = (await res.json()) as ServerGradeResponse & { error?: string };
      if (!res.ok) {
        setMockError(data.error ?? 'Failed to load mock review.');
        return;
      }
      setActiveAttemptId(data.attempt.id);
      setActiveReviewData(data);
      setActiveTitle(data.attempt.title);
      setActiveDuration(data.attempt.totalQuestions * 60);
      setActiveQuestions(data.reviewItems);
    } catch {
      setMockError('Network error loading mock review.');
    } finally {
      setLoadingMock(false);
    }
  };

  if (activeQuestions) {
    return (
      <QuizEngine
        title={activeTitle}
        mode={activeTitle.includes('Year-Wise') ? 'chapter' : activeMode}
        chapterId={activeChapterId}
        scheduledTestId={activeScheduledTestId}
        questions={activeQuestions}
        durationSeconds={activeDuration}
        startedAt={activeStartedAt}
        attemptId={activeAttemptId}
        initialReviewData={activeReviewData}
        onExit={() => {
          setActiveQuestions(null);
          setActiveAttemptId(undefined);
          setActiveReviewData(undefined);
          setActiveScheduledTestId(undefined);
          setActiveChapterId(undefined);
          setActiveStartedAt(undefined);
          setActiveMode('full-mock');
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <ScheduledTestsSection
          onStartLiveTest={(payload) => {
            setActiveScheduledTestId(payload.scheduledTestId);
            setActiveAttemptId(payload.attemptId);
            setActiveTitle(payload.title);
            setActiveMode(payload.mode);
            setActiveChapterId(payload.chapterId);
            setActiveDuration(payload.durationSec);
            setActiveStartedAt(payload.startedAt);
            setActiveQuestions(payload.questions);
          }}
        />
      </div>

      <div>
        <span className="inline-block rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-3 py-1 text-[11px] font-semibold">
          Official NTA CBT Simulation
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Full-Length NEET (UG) Mock Tests
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          180 compulsory MCQs · 180 minutes (3 hours) · 720 Marks (+4 / -1 / 0)
        </p>
      </div>

      {mockError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
          {mockError}
        </div>
      )}

      {/* Hero NTA Exam Card */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 flex-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-3 py-1 text-xs font-semibold">
              <ClipboardCheck className="h-3.5 w-3.5" />
              NTA Standard Paper Pattern
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              All-India NEET (UG) Grand Mock
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/8 px-3.5 py-2.5 text-xs">
                <p className="text-amber-700 dark:text-amber-300 font-medium">Physics</p>
                <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">45 Qs · 180 M</p>
              </div>
              <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/8 px-3.5 py-2.5 text-xs">
                <p className="text-indigo-700 dark:text-indigo-300 font-medium">Chemistry</p>
                <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">45 Qs · 180 M</p>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-3.5 py-2.5 text-xs">
                <p className="text-emerald-700 dark:text-emerald-300 font-medium">Botany</p>
                <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">45 Qs · 180 M</p>
              </div>
              <div className="rounded-xl border border-teal-500/20 bg-teal-500/8 px-3.5 py-2.5 text-xs">
                <p className="text-teal-700 dark:text-teal-300 font-medium">Zoology</p>
                <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">45 Qs · 180 M</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch lg:items-end gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> 180 Minutes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" /> 180 Compulsory
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5" /> 720 Marks
              </span>
            </div>
            <button
              type="button"
              onClick={startFullMock}
              disabled={loadingMock}
              className="min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-6 py-3 text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              <Play className="h-4 w-4 fill-current" />
              {loadingMock ? 'Preparing 180 Questions...' : 'Launch Full-Length CBT Mock'}
            </button>
          </div>
        </div>
      </div>

      {/* Year-Wise NEET PYQ Papers */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Year-Wise NEET PYQ Papers (CBT Mode)
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Curated PCB PYQs • 1 min / Q • +4 / -1
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {PYQ_PAPER_YEARS.map((yr) => (
            <button
              key={yr}
              type="button"
              disabled={loadingMock}
              onClick={() => startYearPyqPaper(yr)}
              className="min-h-[72px] flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 hover:border-emerald-500/50 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 disabled:opacity-50 transition-colors"
            >
              <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                NEET {yr}
              </span>
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <Play className="h-3 w-3 fill-current" />
                Start Paper
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Past Full Mocks */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6">
        <div className="flex items-center gap-2 mb-4">
          <History className="h-4 w-4 text-indigo-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Past Mock Test History
          </h3>
        </div>
        {mockHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No full-length mocks completed yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Launch the 720-mark simulation above to generate subject-wise score analytics.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {mockHistory.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3"
              >
                <div className="space-y-6">
        <ScheduledTestsSection
          onStartLiveTest={(payload) => {
            setActiveScheduledTestId(payload.scheduledTestId);
            setActiveAttemptId(payload.attemptId);
            setActiveTitle(payload.title);
            setActiveMode(payload.mode);
            setActiveChapterId(payload.chapterId);
            setActiveDuration(payload.durationSec);
            setActiveStartedAt(payload.startedAt);
            setActiveQuestions(payload.questions);
          }}
        />
      </div>

      <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {new Intl.DateTimeFormat('en-US', {
                      timeZone: 'UTC',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    }).format(new Date(m.completedAt))} • {m.correct}✓ {m.wrong}✗ {m.unattempted}– •{' '}
                    {m.accuracy}% accuracy
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="hidden sm:inline-flex rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    Est. AIR {predictNeetRank(m.score).airRange}
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                    {m.score} / {m.maxScore}
                  </span>
                  {userId && /^[0-9a-f-]{36}$/i.test(m.id) && (
                    <button
                      type="button"
                      onClick={() => openMockReview(m.id)}
                      className="min-h-[38px] rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/50"
                    >
                      Review Solutions
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={startFullMock}
                    className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Retake
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
