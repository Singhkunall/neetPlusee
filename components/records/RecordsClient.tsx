'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Target,
  BookCheck,
  BookmarkX,
  TrendingUp,
  AlertTriangle,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { QuizEngine } from '@/components/QuizEngine';
import { SUBJECT_THEMES } from '@/lib/utils';
import { predictNeetRank } from '@/lib/rankPredictor';
import { ERROR_TAG_META, type ErrorTag } from '@/lib/analytics/errorAutopsy';
import type { ServerGradeResponse, SubjectId } from '@/types/neet';

export interface DashboardSummary {
  kpis: {
    totalTests: number;
    overallAccuracy: number;
    bestMockScore: number;
    chaptersCompleted: number;
    totalChapters: number;
    activeMistakes: number;
  };
  subjectBreakdown: {
    subject: SubjectId;
    totalChapters: number;
    completedChapters: number;
    completionPct: number;
    avgAccuracy: number;
  }[];
  scoreTrend: {
    id: string;
    title: string;
    date: string;
    score: number;
    maxScore: number;
    scorePct: number;
    accuracyPct: number;
    mode: string;
  }[];
  weakChapters: {
    chapterId: string;
    slug: string;
    title: string;
    subject: SubjectId;
    accuracyPct: number | null;
    lastVisitedAt: string;
    needsRevision: boolean;
  }[];
}

export interface ExamRecord {
  id: string;
  title: string;
  mode: 'chapter' | 'full-mock' | 'mistake-reattempt';
  chapter_id: string | null;
  subject: SubjectId | null;
  score: number;
  max_score: number;
  correct: number;
  wrong: number;
  unattempted: number;
  total_questions: number;
  accuracy: number;
  avg_time_sec: number;
  error_tags?: Record<string, ErrorTag>;
  submitted_at: string;
}

const MODE_LABELS: Record<ExamRecord['mode'], string> = {
  chapter: 'Chapter Quiz',
  'full-mock': 'Full Mock',
  'mistake-reattempt': 'Mistake Quiz',
};

interface RecordsClientProps {
  initialSummary: DashboardSummary;
  initialRecords: ExamRecord[];
  initialTotal: number;
  initialTotalPages: number;
}

export function RecordsClient({
  initialSummary,
  initialRecords,
  initialTotal,
  initialTotalPages,
}: RecordsClientProps) {
  const [records, setRecords] = useState<ExamRecord[]>(initialRecords);
  const [totalRecords, setTotalRecords] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const [modeFilter, setModeFilter] = useState<'all' | 'chapter_quiz' | 'full_mock' | 'mistake_quiz'>('all');
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [reviewData, setReviewData] = useState<ServerGradeResponse | null>(null);
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);
  const isInitialMount = useRef(true);

  const fetchRecords = useCallback(async () => {
    setLoadingRecords(true);
    try {
      const params = new URLSearchParams({
        mode: modeFilter,
        subject: subjectFilter,
        search: searchQuery,
        page: String(page),
      });
      const res = await fetch(`/api/dashboard/records?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setRecords(data.records ?? []);
        setTotalRecords(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      }
    } finally {
      setLoadingRecords(false);
    }
  }, [modeFilter, subjectFilter, searchQuery, page]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    fetchRecords();
  }, [fetchRecords]);

  const openReview = async (attemptId: string) => {
    setLoadingReviewId(attemptId);
    try {
      const res = await fetch(`/api/quiz/${attemptId}/review`);
      if (res.ok) {
        const data = (await res.json()) as ServerGradeResponse;
        setReviewData(data);
      }
    } finally {
      setLoadingReviewId(null);
    }
  };

  if (reviewData) {
    return (
      <QuizEngine
        title={reviewData.attempt.title}
        mode={reviewData.attempt.mode}
        questions={reviewData.reviewItems}
        durationSeconds={reviewData.attempt.totalQuestions * 60}
        attemptId={reviewData.attempt.id}
        initialReviewData={reviewData}
        onExit={() => setReviewData(null)}
      />
    );
  }

  const { kpis, subjectBreakdown, scoreTrend, weakChapters } = initialSummary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Student Records &amp; Analytics
          </h1>
        </div>
        <Link
          href="/mocks"
          className="min-h-[40px] inline-flex items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold self-start sm:self-auto"
        >
          Take a Timed Mock →
        </Link>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-indigo-500/25 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Best Mock Score</span>
            <Award className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {kpis.bestMockScore}{' '}
            <span className="text-sm font-medium text-slate-400">/ 720</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Overall Accuracy</span>
            <Target className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {kpis.overallAccuracy}%
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Syllabus Progress</span>
            <BookCheck className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {kpis.chaptersCompleted}{' '}
            <span className="text-sm font-medium text-slate-400">/ {kpis.totalChapters}</span>
          </p>
        </div>

        <Link
          href="/mistakes"
          className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 hover:border-rose-400/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Active Mistakes</span>
            <BookmarkX className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
            {kpis.activeMistakes}
          </p>
        </Link>
      </div>

      {/* NEET Rank & Score Predictor Strip */}
      {kpis.totalTests > 0 && (() => {
        const tagTotals: Record<ErrorTag, number> = {
          silly_mistake: 0,
          misread_question: 0,
          conceptual_gap: 0,
          formula_forgotten: 0,
          time_pressure: 0,
        };
        let totalTagged = 0;
        for (const r of initialRecords.slice(0, 10)) {
          const tags = r.error_tags ?? {};
          for (const t of Object.values(tags)) {
            if (t && tagTotals[t] !== undefined) {
              tagTotals[t] += 1;
              totalTagged += 1;
            }
          }
        }
        if (totalTagged === 0) return null;
        const sortedTags = (Object.keys(tagTotals) as ErrorTag[])
          .filter((k) => tagTotals[k] > 0)
          .sort((a, b) => tagTotals[b] - tagTotals[a]);
        const top1 = sortedTags[0];
        const top2 = sortedTags[1];
        const pct1 = Math.round((tagTotals[top1] / totalTagged) * 100);
        const pct2 = top2 ? Math.round((tagTotals[top2] / totalTagged) * 100) : 0;

        return (
          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Your Top Marks Leak (Last 10 Tests)
              </p>
              <p className="mt-0.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                {pct1}% of your tagged lost marks come from{' '}
                <strong>
                  {ERROR_TAG_META[top1].emoji} {ERROR_TAG_META[top1].label}
                </strong>
                {top2 && (
                  <>
                    , {pct2}% from{' '}
                    <strong>
                      {ERROR_TAG_META[top2].emoji} {ERROR_TAG_META[top2].label}
                    </strong>
                  </>
                )}
                .
              </p>
            </div>
            <Link
              href="/mistakes"
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 text-xs font-semibold"
            >
              Fix in Mistake Notebook →
            </Link>
          </div>
        );
      })()}

      {kpis.totalTests > 0 && (() => {
        const basisScore =
          kpis.bestMockScore > 0
            ? kpis.bestMockScore
            : Math.round((kpis.overallAccuracy / 100) * 720);
        const pred = predictNeetRank(basisScore);
        return (
          <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                NEET (UG) Rank Predictor •{' '}
                {kpis.bestMockScore > 0 ? 'Based on Best Full Mock' : 'Projected from Overall Accuracy'}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                Projected Score: <span className="tabular-nums">{pred.projectedScore720} / 720</span>{' '}
                <span className="text-slate-400 font-normal">•</span>{' '}
                <span className={pred.tierColorClass}>{pred.tierLabel}</span>
              </p>
            </div>
            <div className="flex items-center gap-6 text-right">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Est. AIR Band</p>
                <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {pred.airRange}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Percentile</p>
                <p className="text-base font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {pred.percentile}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Score &amp; Accuracy Trend (Last 10 Tests)
            </h2>
          </div>

          {scoreTrend.length === 0 ? (
            <div className="h-64 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center p-6">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No completed tests yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                Complete any Chapter Timed Quiz or Full Mock to visualize your score and accuracy progression here.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="scorePct" name="Score %" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3.5 }} />
                  <Line type="monotone" dataKey="accuracyPct" name="Accuracy %" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-5">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Subject Mastery</h2>
            {subjectBreakdown.map((sub) => {
              const theme = SUBJECT_THEMES[sub.subject];
              return (
                <div key={sub.subject} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {theme.label}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {sub.completedChapters}/{sub.totalChapters} ch · {sub.avgAccuracy}% acc
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${theme.buttonBg}`}
                      style={{ width: `${sub.completionPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              Needs Revision
            </div>
            {weakChapters.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No weak chapters flagged right now (&lt;60% accuracy or &gt;7d stale).
              </p>
            ) : (
              <div className="space-y-1.5">
                {weakChapters.map((wc) => (
                  <Link
                    key={wc.chapterId}
                    href={`/subjects/${wc.subject}/${wc.slug}`}
                    className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-500/8 px-3 py-2 text-xs hover:bg-amber-500/15 transition-colors"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {wc.title}
                    </span>
                    <span className="shrink-0 ml-2 font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      {wc.accuracyPct !== null ? `${wc.accuracyPct}%` : 'Revise'}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full Exam Records Table */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Exam History ({totalRecords})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search tests..."
                className="w-full sm:w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 pl-8 pr-3 py-2 text-xs"
              />
            </div>

            <select
              value={modeFilter}
              onChange={(e) => {
                setModeFilter(e.target.value as typeof modeFilter);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Modes</option>
              <option value="chapter_quiz">Chapter Quiz</option>
              <option value="full_mock">Full Mock</option>
              <option value="mistake_quiz">Mistake Quiz</option>
            </select>

            <select
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value as typeof subjectFilter);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Subjects</option>
              <option value="biology">Biology</option>
              <option value="chemistry">Chemistry</option>
              <option value="physics">Physics</option>
            </select>
          </div>
        </div>

        {loadingRecords ? (
          <p className="text-xs text-slate-400 py-8 text-center">Updating exam records...</p>
        ) : records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No exam records match your filter
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Start a timed quiz or full mock to build your verified exam history.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Test / Chapter</th>
                  <th className="py-2.5 pr-3">Mode</th>
                  <th className="py-2.5 pr-3">Score</th>
                  <th className="py-2.5 pr-3">Accuracy</th>
                  <th className="py-2.5 pr-3">Avg Time</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-3 whitespace-nowrap text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Intl.DateTimeFormat('en-US', {
                        timeZone: 'UTC',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      }).format(new Date(r.submitted_at))}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[220px] truncate">
                      {r.title}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {MODE_LABELS[r.mode]}
                      </span>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {r.score} / {r.max_score}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {r.accuracy}%
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-slate-500 dark:text-slate-400 tabular-nums">
                      {r.avg_time_sec}s/Q
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openReview(r.id)}
                        disabled={loadingReviewId === r.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/50 disabled:opacity-50"
                      >
                        <Eye className="h-3 w-3" />
                        {loadingReviewId === r.id ? 'Loading...' : 'Review Solutions'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
