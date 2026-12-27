'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  Flag,
  RotateCcw,
  Award,
  LayoutGrid,
  X,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  AlertTriangle,
  ShieldAlert,
  Maximize2,
  BookmarkCheck,
} from 'lucide-react';
import { MathText } from '@/components/MathText';
import { NtaInstructionsScreen } from '@/components/exam/NtaInstructionsScreen';
import { ErrorAutopsyPanel } from '@/components/exam/ErrorAutopsyPanel';
import {
  computeErrorAutopsy,
  ERROR_TAG_META,
  type ErrorTag,
} from '@/lib/analytics/errorAutopsy';
import { useExamProctor, type ProctorViolation } from '@/hooks/useExamProctor';
import { useStore } from '@/lib/store';
import { formatDuration, SUBJECT_THEMES } from '@/lib/utils';
import type {
  NEETQuestion,
  SanitizedQuizQuestion,
  ServerGradeResponse,
  SubjectId,
} from '@/types/neet';

interface QuizEngineProps {
  title: string;
  mode: 'chapter' | 'full-mock' | 'mistake-reattempt';
  questions: (NEETQuestion | SanitizedQuizQuestion)[];
  durationSeconds: number;
  startedAt?: string;
  attemptId?: string;
  initialReviewData?: ServerGradeResponse;
  chapterId?: string;
  scheduledTestId?: string;
  subject?: SubjectId;
  onExit?: () => void;
}

type QuestionStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'answered_marked';
type ReviewFilter = 'all' | 'incorrect' | 'unattempted' | 'marked';
type FontScale = 'sm' | 'md' | 'lg';

export function QuizEngine({
  title,
  mode,
  questions,
  durationSeconds,
  startedAt,
  attemptId,
  initialReviewData,
  chapterId,
  scheduledTestId,
  subject,
  onExit,
}: QuizEngineProps) {
  const { state, refreshFromSupabase } = useStore();
  const [peerRank, setPeerRank] = useState<{
    rank: number;
    totalParticipants: number;
    percentile: number;
  } | null>(null);
  const draftKey = `neetpulse_attempt_${attemptId ?? `${mode}_${chapterId ?? 'global'}`}`;
  const [fontScale, setFontScale] = useState<FontScale>('md');

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>(() => {
    if (!initialReviewData) return {};
    const init: Record<number, number> = {};
    initialReviewData.reviewItems.forEach((item, idx) => {
      if (item.selectedIndex !== null && item.selectedIndex !== undefined) {
        init[idx] = item.selectedIndex;
      }
    });
    return init;
  });
  const [statuses, setStatuses] = useState<Record<number, QuestionStatus>>({ 0: 'not_answered' });
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(() => {
    if (startedAt) {
      const endMs = new Date(startedAt).getTime() + durationSeconds * 1000;
      return Math.max(0, Math.floor((endMs - Date.now()) / 1000));
    }
    return durationSeconds;
  });
  const [timePerQ, setTimePerQ] = useState<Record<number, number>>({});
  const [questionTimings, setQuestionTimings] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(Boolean(initialReviewData));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverResult, setServerResult] = useState<ServerGradeResponse | null>(
    initialReviewData ?? null
  );

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [openSolutions, setOpenSolutions] = useState<Record<number, boolean>>({});
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [errorTags, setErrorTags] = useState<Record<string, ErrorTag>>({});

  const isProctored = (mode === 'full-mock' || Boolean(scheduledTestId)) && !initialReviewData;
  const [proctorGatePassed, setProctorGatePassed] = useState(!isProctored);
  const [warningModal, setWarningModal] = useState<{ count: number; detail: string } | null>(null);
  const [proctorFlagged, setProctorFlagged] = useState(false);

  // Restore draft from localStorage if present
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          totalQuestions?: number;
          currentIdx?: number;
          currentIndex?: number;
          answers?: Record<number, number>;
          statuses?: Record<number, QuestionStatus>;
          questionTimings?: Record<string, number>;
          timeLeft?: number;
        };
        if (parsed.totalQuestions === questions.length || parsed.answers) {
          setCurrentIdx(parsed.currentIndex ?? parsed.currentIdx ?? 0);
          setAnswers(parsed.answers ?? {});
          setStatuses(parsed.statuses ?? { 0: 'not_answered' });
          if (parsed.questionTimings) setQuestionTimings(parsed.questionTimings);
          if (!startedAt && typeof parsed.timeLeft === 'number' && parsed.timeLeft > 0) {
            setTimeLeft(parsed.timeLeft);
          }
        }
      }
    } catch {
      // ignore malformed draft
    } finally {
      setDraftLoaded(true);
    }
  }, [draftKey, questions.length]);

  // Persist draft while test is active
  useEffect(() => {
    if (!draftLoaded || submitted) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          totalQuestions: questions.length,
          currentIndex: currentIdx,
          answers,
          statuses,
          questionTimings,
          timeLeft,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [draftLoaded, submitted, draftKey, questions.length, currentIdx, answers, statuses, questionTimings, timeLeft]);

  // Mid-quiz refresh protection
  useEffect(() => {
    if (submitted || questions.length === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [submitted, questions.length]);

  // Sync selectedOption when switching questions
  useEffect(() => {
    setSelectedOption(answers[currentIdx] ?? null);
    setStatuses((prev) => {
      if (prev[currentIdx]) return prev;
      return { ...prev, [currentIdx]: 'not_answered' };
    });
  }, [currentIdx, answers]);

  // Countdown timer (server-synced when startedAt is provided) & per-question time tracker
  useEffect(() => {
    if (submitted || !proctorGatePassed) return;
    const endMs = startedAt ? new Date(startedAt).getTime() + durationSeconds * 1000 : null;
    const timer = setInterval(() => {
      if (endMs) {
        const rem = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
        setTimeLeft(rem);
        if (rem <= 0) clearInterval(timer);
      } else {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }
      setTimePerQ((prev) => ({
        ...prev,
        [currentIdx]: (prev[currentIdx] ?? 0) + 1,
      }));
      const qId = questions[currentIdx]?.id;
      if (qId) {
        setQuestionTimings((prev) => ({
          ...prev,
          [qId]: (prev[qId] ?? 0) + 1,
        }));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [submitted, proctorGatePassed, currentIdx, startedAt, durationSeconds, questions]);

  const navigateTo = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= questions.length) return;
      setStatuses((prev) => {
        if (!prev[idx] || prev[idx] === 'not_visited') {
          return { ...prev, [idx]: 'not_answered' };
        }
        return prev;
      });
      setCurrentIdx(idx);
      setPaletteOpen(false);
    },
    [questions.length]
  );

  const handleSaveAndNext = useCallback(() => {
    if (selectedOption !== null) {
      setAnswers((prev) => ({ ...prev, [currentIdx]: selectedOption }));
      setStatuses((prev) => ({ ...prev, [currentIdx]: 'answered' }));
    } else {
      setStatuses((prev) => ({ ...prev, [currentIdx]: 'not_answered' }));
    }
    if (currentIdx < questions.length - 1) {
      navigateTo(currentIdx + 1);
    }
  }, [selectedOption, currentIdx, questions.length, navigateTo]);

  const handleSaveAndMarkForReview = useCallback(() => {
    if (selectedOption !== null) {
      setAnswers((prev) => ({ ...prev, [currentIdx]: selectedOption }));
      setStatuses((prev) => ({ ...prev, [currentIdx]: 'answered_marked' }));
    } else {
      setStatuses((prev) => ({ ...prev, [currentIdx]: 'marked' }));
    }
    if (currentIdx < questions.length - 1) {
      navigateTo(currentIdx + 1);
    }
  }, [selectedOption, currentIdx, questions.length, navigateTo]);

  const handleMarkForReviewAndNext = useCallback(() => {
    setStatuses((prev) => ({ ...prev, [currentIdx]: 'marked' }));
    if (currentIdx < questions.length - 1) {
      navigateTo(currentIdx + 1);
    }
  }, [currentIdx, questions.length, navigateTo]);

  const handleClearResponse = useCallback(() => {
    setSelectedOption(null);
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[currentIdx];
      return next;
    });
    setStatuses((prev) => ({ ...prev, [currentIdx]: 'not_answered' }));
  }, [currentIdx]);

  // Desktop Keyboard Shortcuts: 1-4 select A-D, Enter Save & Next, M Mark for Review
  useEffect(() => {
    if (submitted || confirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (['1', '2', '3', '4'].includes(e.key)) {
        const optIdx = Number(e.key) - 1;
        if (questions[currentIdx]?.options[optIdx] !== undefined) {
          setSelectedOption(optIdx);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSaveAndNext();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleMarkForReviewAndNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitted, confirmOpen, currentIdx, questions, handleSaveAndNext, handleMarkForReviewAndNext]);

  const analytics = useMemo(() => {
    const breakdown: Record<
      SubjectId,
      { score: number; maxScore: number; correct: number; wrong: number; unattempted: number }
    > = {
      biology: { score: 0, maxScore: 0, correct: 0, wrong: 0, unattempted: 0 },
      chemistry: { score: 0, maxScore: 0, correct: 0, wrong: 0, unattempted: 0 },
      physics: { score: 0, maxScore: 0, correct: 0, wrong: 0, unattempted: 0 },
    };

    if (serverResult) {
      serverResult.reviewItems.forEach((item) => {
        const sub = item.subject ?? subject ?? 'biology';
        breakdown[sub].maxScore += 4;
        if (item.selectedIndex === null || item.selectedIndex === undefined) {
          breakdown[sub].unattempted += 1;
        } else if (item.selectedIndex === item.correctIndex) {
          breakdown[sub].correct += 1;
          breakdown[sub].score += 4;
        } else {
          breakdown[sub].wrong += 1;
          breakdown[sub].score -= 1;
        }
      });

      const a = serverResult.attempt;
      return {
        score: a.score,
        maxScore: a.maxScore,
        correct: a.correct,
        wrong: a.wrong,
        unattempted: a.unattempted,
        attempted: a.correct + a.wrong,
        accuracy: a.accuracy,
        avgTime: a.avgTimePerQuestionSec,
        subjectBreakdown: breakdown,
      };
    }

    let correct = 0;
    let wrong = 0;
    let unattempted = 0;

    questions.forEach((q, idx) => {
      const chosen = answers[idx];
      const sub = q.subject ?? subject ?? 'biology';
      breakdown[sub].maxScore += 4;

      if (chosen === undefined) {
        unattempted += 1;
        breakdown[sub].unattempted += 1;
      } else if (q.correctIndex !== undefined && chosen === q.correctIndex) {
        correct += 1;
        breakdown[sub].correct += 1;
        breakdown[sub].score += 4;
      } else {
        wrong += 1;
        breakdown[sub].wrong += 1;
        breakdown[sub].score -= 1;
      }
    });

    const score = correct * 4 - wrong;
    const maxScore = questions.length * 4;
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    const totalTimeSpent = Object.values(timePerQ).reduce((a, b) => a + b, 0);
    const avgTime = questions.length > 0 ? Math.round(totalTimeSpent / questions.length) : 0;

    return {
      score,
      maxScore,
      correct,
      wrong,
      unattempted,
      attempted,
      accuracy,
      avgTime,
      subjectBreakdown: breakdown,
    };
  }, [serverResult, questions, answers, subject, timePerQ]);

  const handleSubmit = useCallback(async (
    autoReason?: string,
    overrideLogs?: ProctorViolation[]
  ) => {
    if (submitted || submitting) return;
    setSubmitError(null);

    if (!attemptId) {
      setSubmitError('Missing server quiz session. Please exit and restart the test.');
      return;
    }

    setSubmitting(true);
    try {
      const totalTimeSpent = Object.values(timePerQ).reduce((a, b) => a + b, 0);
      const avgTime = questions.length > 0 ? Math.round(totalTimeSpent / questions.length) : 0;
      const logsToSend = overrideLogs ?? [];
      const res = await fetch('/api/quiz/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptId,
          responses: answers,
          avgTimePerQuestionSec: avgTime,
          questionTimings,
          violationCount: logsToSend.length,
          violationLogs: logsToSend,
          autoSubmittedReason: autoReason ?? null,
        }),
      });
      const data = (await res.json()) as ServerGradeResponse & {
        error?: string;
        proctoring?: { isFlagged?: boolean };
      };
      if (!res.ok) {
        setSubmitError(data.error ?? 'Failed to submit test. Please retry.');
        setConfirmOpen(true);
        return;
      }
      if (data.proctoring?.isFlagged || Boolean(autoReason)) {
        setProctorFlagged(true);
      }
      setConfirmOpen(false);
      setWarningModal(null);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setServerResult(data);
      setSubmitted(true);
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      void refreshFromSupabase();
      if (mode === 'full-mock' || mode === 'chapter') {
        const lbParams = new URLSearchParams();
        lbParams.set('mode', mode === 'full-mock' ? 'full_mock' : 'chapter_quiz');
        if (scheduledTestId) lbParams.set('scheduledTestId', scheduledTestId);
        else if (chapterId) lbParams.set('chapterId', chapterId);
        fetch(`/api/leaderboard?${lbParams.toString()}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((lb) => {
            if (lb?.myStanding) {
              setPeerRank({
                rank: lb.myStanding.rank,
                totalParticipants: lb.myStanding.totalParticipants,
                percentile: lb.myStanding.percentile,
              });
            }
          })
          .catch(() => {});
      }
    } catch {
      setSubmitError('Network error while submitting. Please check your connection and retry.');
    } finally {
      setSubmitting(false);
    }
  }, [
    submitted,
    submitting,
    attemptId,
    timePerQ,
    questions.length,
    answers,
    draftKey,
    refreshFromSupabase,
    mode,
    scheduledTestId,
    chapterId,
  ]);

  const { violationCount, violations, enterFullscreen } = useExamProctor({
    enabled: isProctored && proctorGatePassed && !submitted,
    maxViolations: 3,
    onViolation: (v, nextCount) => {
      if (nextCount < 3) {
        setWarningModal({ count: nextCount, detail: v.detail });
      }
    },
    onMaxViolations: (reason, logs) => {
      handleSubmit(reason, logs);
    },
  });

  const handleTagError = useCallback(
    async (questionId: string, tag: ErrorTag) => {
      setErrorTags((prev) => ({ ...prev, [questionId]: tag }));
      if (!attemptId) return;
      try {
        await fetch(`/api/quiz/attempts/${attemptId}/autopsy`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId, tag }),
        });
      } catch {
        // Optimistic state preserved
      }
    },
    [attemptId]
  );

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (timeLeft === 0 && !submitted) {
      handleSubmit();
    }
  }, [timeLeft, submitted, handleSubmit]);

  const paletteCounts = useMemo(() => {
    let answered = 0;
    let notAnswered = 0;
    let marked = 0;
    let answeredMarked = 0;
    let notVisited = 0;
    questions.forEach((_, idx) => {
      const st = statuses[idx] ?? 'not_visited';
      if (st === 'answered') answered++;
      else if (st === 'answered_marked') answeredMarked++;
      else if (st === 'marked') marked++;
      else if (st === 'not_answered') notAnswered++;
      else notVisited++;
    });
    return { answered, notAnswered, marked, answeredMarked, notVisited };
  }, [questions, statuses]);

  // Multi-subject quick-jump tabs (Physics, Chemistry, Biology with live answered count)
  const mockSections = useMemo(() => {
    const subs = new Set(questions.map((item) => item.subject));
    if (mode !== 'full-mock' && subs.size <= 1) return [];
    const defs: { label: string; match: (item: NEETQuestion | SanitizedQuizQuestion) => boolean }[] = [
      { label: 'Physics', match: (item) => item.subject === 'physics' },
      { label: 'Chemistry', match: (item) => item.subject === 'chemistry' },
      { label: 'Biology', match: (item) => item.subject === 'biology' },
    ];
    return defs
      .map((d) => {
        const startIdx = questions.findIndex(d.match);
        let total = 0;
        let done = 0;
        questions.forEach((item, idx) => {
          if (d.match(item)) {
            total++;
            if (answers[idx] !== undefined) done++;
          }
        });
        return { label: d.label, startIdx, total, done };
      })
      .filter((s) => s.startIdx !== -1);
  }, [mode, questions, answers]);

  if (questions.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No questions available for this quiz.
        </p>
      </div>
    );
  }

  // POST-TEST ANALYTICS & SOLUTION REVIEW
  if (submitted) {
    const gradedSource = serverResult ? serverResult.reviewItems : questions;
    const reviewList = gradedSource
      .map((q, idx) => ({
        q,
        idx,
        chosen: serverResult ? serverResult.reviewItems[idx]?.selectedIndex ?? undefined : answers[idx],
        status: statuses[idx] ?? 'not-visited',
      }))
      .filter((item) => {
        if (reviewFilter === 'incorrect') {
          return item.chosen !== undefined && item.chosen !== item.q.correctIndex;
        }
        if (reviewFilter === 'unattempted') {
          return item.chosen === undefined;
        }
        if (reviewFilter === 'marked') {
          return item.status === 'marked';
        }
        return true;
      });

    return (
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-3 py-1 text-xs font-semibold">
              <Award className="h-3.5 w-3.5" />
              {serverResult?.timedOut ? 'Auto-Submitted at Time Limit' : 'Test Completed & Saved'}
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">{title}</h2>
          </div>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Exit Review
            </button>
          )}
        </div>

        {/* Score Summary Bento Row */}
        {proctorFlagged && (
          <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-5 py-4 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-rose-800 dark:text-rose-200">
                Attempt Flagged &amp; Excluded from Leaderboard
              </p>
              <p className="mt-0.5 text-xs text-rose-700 dark:text-rose-300">
                This exam was auto-submitted after 3 proctoring violations (tab-switching, exiting fullscreen, or restricted shortcuts). Your score is saved for personal review only.
              </p>
            </div>
          </div>
        )}

        {peerRank && !proctorFlagged && (
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/25 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Award className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                Your Rank: #{peerRank.rank} / {peerRank.totalParticipants} •{' '}
                <span className="text-emerald-600 dark:text-emerald-400">
                  {peerRank.percentile}%ile
                </span>
              </p>
            </div>
            <a
              href={
                scheduledTestId
                  ? `/leaderboard?tab=live&testId=${scheduledTestId}`
                  : mode === 'full-mock'
                  ? '/leaderboard?tab=full_mock'
                  : `/leaderboard?tab=chapter_quiz${chapterId ? `&chapterId=${chapterId}` : ''}`
              }
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 text-xs font-semibold transition-colors"
            >
              View Leaderboard →
            </a>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="col-span-2 lg:col-span-1 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Total Score
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-indigo-900 dark:text-white">
              {analytics.score}{' '}
              <span className="text-sm font-medium opacity-70">/ {analytics.maxScore}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Accuracy
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {analytics.accuracy}%
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Correct (+4)
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {analytics.correct}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Incorrect (-1)
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
              {analytics.wrong}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Avg Time / Q
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {analytics.avgTime}s{' '}
              <span className="text-xs font-medium text-slate-400">
                ({analytics.unattempted} skipped)
              </span>
            </p>
          </div>
        </div>

        {/* Error Autopsy (Root-Cause Marks Analysis) */}
        <ErrorAutopsyPanel
          report={computeErrorAutopsy(
            analytics.score,
            analytics.maxScore,
            questions.map((item, idx) => {
              const reviewMatch = serverResult?.reviewItems[idx];
              return {
                id: item.id,
                selectedIndex: reviewMatch?.selectedIndex ?? answers[idx],
                correctIndex: reviewMatch?.correctIndex ?? (item as NEETQuestion).correctIndex,
                secondsSpent: questionTimings[item.id] ?? timePerQ[idx] ?? 0,
              };
            }),
            errorTags
          )}
        />

        {/* Subject-wise Time Split & Time Traps Card */}
        {(() => {
          const timeBySub: Record<SubjectId, { sec: number; count: number }> = {
            biology: { sec: 0, count: 0 },
            chemistry: { sec: 0, count: 0 },
            physics: { sec: 0, count: 0 },
          };
          const traps: { idx: number; qId: string; topic: string; sec: number; status: 'Wrong' | 'Skipped' }[] = [];

          questions.forEach((item, idx) => {
            const sub = item.subject ?? subject ?? 'biology';
            const sec = questionTimings[item.id] ?? timePerQ[idx] ?? 0;
            timeBySub[sub].sec += sec;
            timeBySub[sub].count += 1;

            const reviewMatch = serverResult?.reviewItems[idx];
            const chosen = reviewMatch?.selectedIndex ?? answers[idx];
            const correctIdx = reviewMatch?.correctIndex ?? (item as NEETQuestion).correctIndex;
            const isWrong = chosen !== null && chosen !== undefined && chosen !== correctIdx;
            const isSkipped = chosen === null || chosen === undefined;
            if (sec > 120 && (isWrong || isSkipped)) {
              traps.push({
                idx,
                qId: item.id,
                topic: item.topic,
                sec,
                status: isWrong ? 'Wrong' : 'Skipped',
              });
            }
          });
          traps.sort((a, b) => b.sec - a.sec);
          const activeSubs = (['biology', 'chemistry', 'physics'] as SubjectId[]).filter(
            (s) => timeBySub[s].count > 0
          );

          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {activeSubs.length > 0 && (
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Subject-wise Time Split
                  </h3>
                  <div className="grid grid-cols-3 gap-3">
                    {activeSubs.map((s) => {
                      const info = timeBySub[s];
                      const mins = Math.round(info.sec / 60);
                      const avg = info.count > 0 ? Math.round(info.sec / info.count) : 0;
                      return (
                        <div
                          key={s}
                          className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3"
                        >
                          <p className="text-xs font-bold capitalize text-slate-700 dark:text-slate-200">
                            {s}
                          </p>
                          <p className="mt-1 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                            {mins}m
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {avg}s / Q avg
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-white dark:bg-[#111827] p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  Time Traps (&gt; 120s &amp; Wrong/Skipped)
                </h3>
                {traps.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Great pacing! You had zero questions over 2 minutes that were wrong or skipped.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {traps.slice(0, 5).map((t) => (
                      <div
                        key={t.idx}
                        className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            Q{t.idx + 1}
                          </span>{' '}
                          <span className="text-slate-600 dark:text-slate-300 truncate">
                            • {t.topic}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold tabular-nums text-amber-700 dark:text-amber-300">
                            {Math.floor(t.sec / 60)}m {t.sec % 60}s ({t.status})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewFilter('all');
                              setOpenSolutions((prev) => ({ ...prev, [t.idx]: true }));
                            }}
                            className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-2 py-1 text-[10px] font-semibold"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Subject-wise Score Breakdown (Full Mocks) */}
        {mode === 'full-mock' && (
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Subject-wise Score Breakdown
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['biology', 'chemistry', 'physics'] as SubjectId[]).map((sub) => {
                const sb = analytics.subjectBreakdown[sub];
                const pct = sb.maxScore > 0 ? Math.max(0, Math.round((sb.score / sb.maxScore) * 100)) : 0;
                const theme = SUBJECT_THEMES[sub];
                return (
                  <div key={sub} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {theme.label}
                      </span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {sb.score} / {sb.maxScore}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${theme.buttonBg}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {sb.correct}✓ · {sb.wrong}✗ · {sb.unattempted} skipped
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Question-by-Question Solution Review */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Solution Review ({reviewList.length})
            </h3>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: 'all', label: `All (${questions.length})` },
                  { id: 'incorrect', label: `Incorrect (${analytics.wrong})` },
                  { id: 'unattempted', label: `Unattempted (${analytics.unattempted})` },
                  { id: 'marked', label: `Marked (${paletteCounts.marked})` },
                ] as { id: ReviewFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setReviewFilter(f.id)}
                  className={`min-h-[38px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    reviewFilter === f.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {reviewList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-xs text-slate-500">
              No questions in this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {reviewList.map(({ q, idx, chosen }) => {
                const isCorrect = chosen === q.correctIndex;
                const isUnattempted = chosen === undefined;
                const isOpen = !!openSolutions[idx];

                return (
                  <div
                    key={`${q.id}-${idx}`}
                    className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-400">Q{idx + 1}</span>
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-medium text-slate-700 dark:text-slate-300">
                          {q.topic}
                        </span>
                      </div>
                      {isUnattempted ? (
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-semibold text-slate-500">
                          Unattempted (0)
                        </span>
                      ) : isCorrect ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Correct (+4)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/12 px-2.5 py-0.5 font-semibold text-rose-700 dark:text-rose-300">
                          <XCircle className="h-3.5 w-3.5" />
                          Incorrect (-1)
                        </span>
                      )}
                    </div>

                    <div className="text-sm leading-relaxed text-slate-900 dark:text-slate-100 overflow-x-auto">
                      <MathText text={q.question} />
                    </div>

                    {/* Side-by-side Your Answer vs Correct Answer */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div
                        className={`rounded-xl border p-3 ${
                          isUnattempted
                            ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40'
                            : isCorrect
                            ? 'border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/20'
                            : 'border-rose-500/40 bg-rose-50/60 dark:bg-rose-950/20'
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Your Answer
                        </p>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {isUnattempted ? (
                            'Not Attempted'
                          ) : (
                            <>
                              {String.fromCharCode(65 + chosen)}. <MathText text={q.options[chosen]} />
                            </>
                          )}
                        </p>
                      </div>

                      <div className="rounded-xl border border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/20 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                          Correct Answer
                        </p>
                        <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                          {q.correctIndex !== undefined ? (
                            <>
                              {String.fromCharCode(65 + q.correctIndex)}.{' '}
                              <MathText text={q.options[q.correctIndex]} />
                            </>
                          ) : (
                            '—'
                          )}
                        </p>
                      </div>
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => setOpenSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {isOpen ? 'Hide Explanation' : 'Step-by-Step Explanation & NCERT Ref'}
                        {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      {isOpen && (
                        <div className="mt-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                          <MathText text={q.explanation ?? 'Explanation unavailable.'} />
                          <p className="text-[11px] font-semibold text-slate-400">
                            NCERT Ref: {q.ncertRef ?? 'NCERT'}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* 1-Tap Error Autopsy Tagging for Wrong or Skipped Questions */}
                    {(!isCorrect || isUnattempted) && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/70 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                          Why did you miss this?
                        </span>
                        {(Object.keys(ERROR_TAG_META) as ErrorTag[]).map((tagKey) => {
                          const meta = ERROR_TAG_META[tagKey];
                          const active = errorTags[q.id] === tagKey;
                          return (
                            <button
                              key={tagKey}
                              type="button"
                              onClick={() => handleTagError(q.id, tagKey)}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                active
                                  ? `${meta.badgeClass} ring-1 ring-offset-1`
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {meta.emoji} {meta.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isProctored && !proctorGatePassed && !submitted) {
    return (
      <NtaInstructionsScreen
        title={title}
        totalQuestions={questions.length}
        durationSeconds={durationSeconds}
        proctored={isProctored}
        onCancel={onExit}
        onBegin={async () => {
          await enterFullscreen();
          setProctorGatePassed(true);
        }}
      />
    );
  }

  // ACTIVE DISTRACTION-FREE FULL-SCREEN CBT EXAM LAYOUT
  const q = questions[currentIdx];
  const isRedPulse = timeLeft <= 10 * 60;
  const isAmberWarn = timeLeft > 10 * 60 && timeLeft <= 30 * 60;

  const paletteContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Question Palette
          </h3>
          <button
            type="button"
            onClick={() => setPaletteOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
            aria-label="Close palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-emerald-500 shrink-0" />
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Answered ({paletteCounts.answered})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-rose-500 shrink-0" />
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Not Answered ({paletteCounts.notAnswered})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-purple-600 shrink-0" />
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Marked ({paletteCounts.marked})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="relative h-3 w-3 rounded bg-purple-600 shrink-0">
              <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </span>
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Ans &amp; Marked ({paletteCounts.answeredMarked})
            </span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-slate-300 dark:bg-slate-700 shrink-0" />
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Not Visited ({paletteCounts.notVisited})
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-5 gap-2">
          {questions.map((_, idx) => {
            const st = statuses[idx] ?? 'not_visited';
            const isCurrent = idx === currentIdx;
            let bg =
              'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent';
            if (st === 'answered') bg = 'bg-emerald-500 text-white border-emerald-600';
            else if (st === 'not_answered') bg = 'bg-rose-500 text-white border-rose-600';
            else if (st === 'marked' || st === 'answered_marked')
              bg = 'bg-purple-600 text-white border-purple-700';

            return (
              <button
                key={idx}
                type="button"
                onClick={() => navigateTo(idx)}
                className={`relative h-9 rounded-lg border text-xs font-bold tabular-nums transition-all ${bg} ${
                  isCurrent ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-[#111827]' : ''
                }`}
              >
                {idx + 1}
                {st === 'answered_marked' && (
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border border-white dark:border-[#111827]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="hidden lg:block p-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400">
        Shortcuts: <span className="font-mono">1–4</span> Option •{' '}
        <span className="font-mono">↵</span> Save &amp; Next •{' '}
        <span className="font-mono">M</span> Mark
      </div>
    </div>
  );

  return (
    <div className={`fixed inset-0 z-50 flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F19] ${isProctored ? 'select-none' : ''}`}>
      {/* Top Exam Bar */}
      <header className="h-16 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 md:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onExit && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0"
              title="Exit / Submit"
              aria-label="Exit exam"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
              {state.user?.name && (
                <span className="hidden md:inline font-normal text-slate-500 dark:text-slate-400">
                  {' '}
                  • {state.user.name}
                </span>
              )}
            </h2>
            {mockSections.length > 0 && (
              <div className="hidden md:flex items-center gap-1 mt-0.5">
                {mockSections.map((sec) => {
                  const activeSub =
                    (sec.label === 'Physics' && q.subject === 'physics') ||
                    (sec.label === 'Chemistry' && q.subject === 'chemistry') ||
                    (sec.label === 'Biology' && q.subject === 'biology');
                  return (
                    <button
                      key={sec.label}
                      type="button"
                      onClick={() => navigateTo(sec.startIdx)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors tabular-nums ${
                        activeSub
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {sec.label} ({sec.done}/{sec.total})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Font Size Toggle */}
          <div className="hidden sm:inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
            {(['sm', 'md', 'lg'] as FontScale[]).map((sz, idx) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                className={`rounded-lg px-2 py-1 ${
                  fontScale === sz
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {idx === 0 ? 'A-' : idx === 1 ? 'A' : 'A+'}
              </button>
            ))}
          </div>
          {isProctored && (
            <span
              className={`hidden sm:inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold tabular-nums ${
                violationCount > 0
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              }`}
              title="Proctoring active — 3 warnings auto-submits the test"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {violationCount}/3
            </span>
          )}
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold tabular-nums ${
              isRedPulse
                ? 'animate-pulse bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                : isAmberWarn
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatDuration(timeLeft)}
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="lg:hidden min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            aria-label="Open Question Palette"
          >
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden sm:inline">Palette</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition-colors"
          >
            Submit Test
          </button>
        </div>
      </header>

      {/* Responsive Exam Body: 75% Question Pane + 25% Persistent Palette (lg+) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Question Pane */}
        <div className="flex-1 lg:w-3/4 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-2.5 py-1 font-bold tabular-nums">
                    Q {currentIdx + 1} / {questions.length}
                  </span>
                  <span className="rounded-md bg-slate-200/70 dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-300">
                    {q.topic}
                  </span>
                  <span className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                    {q.format}
                  </span>
                </div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  +4 / -1
                </span>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5">
                <div
                  className={`leading-[1.65] text-slate-900 dark:text-slate-100 overflow-x-auto ${
                    fontScale === 'sm' ? 'text-sm' : fontScale === 'lg' ? 'text-lg' : 'text-[16px]'
                  }`}
                >
                  <MathText text={q.question} />
                </div>

                <div className="space-y-2.5">
                  {q.options.map((opt, idx) => {
                    const isSelected = selectedOption === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedOption(idx)}
                        className={`w-full min-h-12 flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                          fontScale === 'sm' ? 'text-xs' : fontScale === 'lg' ? 'text-base' : 'text-sm'
                        } ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100 ring-1 ring-indigo-500/30'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span
                          className={`h-6 w-6 rounded-full border text-xs font-bold flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="min-w-0 flex-1 overflow-x-auto">
                          <MathText text={opt} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Fixed Bottom Action Bar */}
          <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 md:px-8 py-3">
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearResponse}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear Response
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndMarkForReview}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Save &amp; Mark for Review</span>
                  <span className="sm:hidden">Save &amp; Mark</span>
                </button>
                <button
                  type="button"
                  onClick={handleMarkForReviewAndNext}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-purple-500/30 bg-purple-500/10 px-3.5 py-2 text-xs font-semibold text-purple-700 dark:text-purple-300 hover:bg-purple-500/20"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Mark for Review &amp; Next</span>
                  <span className="sm:hidden">Mark &amp; Next</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveAndNext}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2 text-xs font-bold hover:opacity-90 transition-opacity"
              >
                Save &amp; Next
              </button>
            </div>
          </div>
        </div>

        {/* Right Persistent Question Palette (lg+) */}
        <aside className="hidden lg:flex lg:w-1/4 flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
          {paletteContent}
        </aside>
      </div>

      {/* Mobile / Portrait Tablet Question Palette Slide-Over Drawer */}
      {paletteOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-80 max-w-[85vw] h-full bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-slate-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {paletteContent}
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Submit {mode === 'full-mock' ? 'NEET Mock' : 'Quiz'}?
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Review your question status summary before finalizing your score.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center text-xs">
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5">
                <p className="font-extrabold text-base tabular-nums text-slate-900 dark:text-white">
                  {questions.length}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Questions</p>
              </div>
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-2.5">
                <p className="font-extrabold text-base tabular-nums text-emerald-700 dark:text-emerald-300">
                  {paletteCounts.answered}
                </p>
                <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">Answered</p>
              </div>
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-2.5">
                <p className="font-extrabold text-base tabular-nums text-rose-700 dark:text-rose-300">
                  {paletteCounts.notAnswered}
                </p>
                <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80">Not Answered</p>
              </div>
              <div className="rounded-xl bg-purple-500/10 border border-purple-500/20 p-2.5">
                <p className="font-extrabold text-base tabular-nums text-purple-700 dark:text-purple-300">
                  {paletteCounts.marked}
                </p>
                <p className="text-[11px] text-purple-700/80 dark:text-purple-300/80">Marked</p>
              </div>
              <div className="rounded-xl bg-purple-500/10 border border-emerald-500/30 p-2.5">
                <p className="font-extrabold text-base tabular-nums text-purple-700 dark:text-purple-300">
                  {paletteCounts.answeredMarked}
                </p>
                <p className="text-[11px] text-purple-700/80 dark:text-purple-300/80">
                  Ans &amp; Marked
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5">
                <p className="font-extrabold text-base tabular-nums text-slate-700 dark:text-slate-200">
                  {paletteCounts.notVisited}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Not Visited</p>
              </div>
            </div>

            {submitError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                {submitError}
              </p>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                Resume Test
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(undefined, violations)}
                className="min-h-11 flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {submitting ? 'Grading...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proctoring Warning Modal (Warnings 1 & 2) */}
      {warningModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#111827] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-rose-700 dark:text-rose-300">
                  Warning {warningModal.count}/3: Proctoring Violation
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {warningModal.detail} Leaving the exam or repeating this again will auto-submit your test and exclude your attempt from the leaderboard.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await enterFullscreen();
                setWarningModal(null);
              }}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              <Maximize2 className="h-4 w-4" />
              Return to Fullscreen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
