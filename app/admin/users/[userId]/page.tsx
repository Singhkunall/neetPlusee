'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  BookmarkX,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  ShieldAlert,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { useStore } from '@/lib/store';

interface ViolationLogEntry {
  type?: string;
  timestamp?: string;
  detail?: string;
}

interface StudentAttempt {
  id: string;
  mode: string;
  testTitle: string;
  score: number;
  max_score: number;
  accuracy_pct: number;
  time_taken_sec: number;
  submitted_at: string;
  violation_count: number;
  violation_logs: ViolationLogEntry[];
  is_flagged: boolean;
  auto_submitted_reason: string | null;
}

interface Student360Response {
  profile: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    studentClass: string;
    targetYear: string;
    targetScore: string;
    focusSubject: string;
    currentStreak: number;
    longestStreak: number;
    createdAt: string;
    lastSignInAt: string | null;
  };
  stats: {
    totalTests: number;
    avgAccuracy: number;
    bestMockScore: number;
    unmasteredMistakes: number;
    totalViolations: number;
  };
  attempts: StudentAttempt[];
}

function formatDurationShort(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

export default function AdminStudentDetailPage() {
  const params = useParams<{ userId: string }>();
  const userId = params?.userId;
  const { state, hydrated } = useStore();
  const isAdmin = hydrated && state.user?.role === 'admin';

  const [data, setData] = useState<Student360Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [updatingAttemptId, setUpdatingAttemptId] = useState<string | null>(null);

  const loadStudent = useCallback(async () => {
    if (!userId || !isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Failed to load student profile.');
        return;
      }
      setData(json as Student360Response);
    } catch {
      setErrorMsg('Network error loading student profile.');
    } finally {
      setLoading(false);
    }
  }, [userId, isAdmin]);

  useEffect(() => {
    loadStudent();
  }, [loadStudent]);

  const toggleFlag = async (attempt: StudentAttempt) => {
    setUpdatingAttemptId(attempt.id);
    try {
      const nextFlag = !attempt.is_flagged;
      const res = await fetch(`/api/admin/attempts/${attempt.id}/flag`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_flagged: nextFlag }),
      });
      if (res.ok) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                attempts: prev.attempts.map((a) =>
                  a.id === attempt.id ? { ...a, is_flagged: nextFlag } : a
                ),
              }
            : prev
        );
      }
    } finally {
      setUpdatingAttemptId(null);
    }
  };

  if (hydrated && !isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-[#111827] p-8 text-center space-y-3">
        <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">403 — Admin Access Required</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          You do not have permission to view student records.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold"
        >
          ← Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-800/50" />
          <div className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800/50" />
          <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800/50" />
        </div>
      ) : errorMsg || !data ? (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/20 p-6 text-sm text-rose-700 dark:text-rose-300">
          {errorMsg || 'Student not found.'}
        </div>
      ) : (
        <>
          {/* Profile Header Card */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  {data.profile.fullName}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    data.profile.role === 'admin'
                      ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {data.profile.role}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{data.profile.email}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-medium">
                  {data.profile.studentClass}
                </span>
                <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-medium">
                  {data.profile.targetYear} • Goal: {data.profile.targetScore}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300 px-2.5 py-1 font-semibold tabular-nums">
                  <Flame className="h-3.5 w-3.5" />
                  {data.profile.currentStreak}d Streak (Best: {data.profile.longestStreak}d)
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 sm:text-right">
              <p>
                Joined:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {new Intl.DateTimeFormat('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }).format(new Date(data.profile.createdAt))}
                </strong>
              </p>
              {data.profile.lastSignInAt && (
                <p>
                  Last Sign-In:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {new Intl.DateTimeFormat('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(data.profile.lastSignInAt))}{' '}
                    IST
                  </strong>
                </p>
              )}
            </div>
          </div>

          {/* Performance Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Total Tests
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {data.stats.totalTests}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-emerald-500" /> Avg Accuracy
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                {data.stats.avgAccuracy}%
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Award className="h-3.5 w-3.5 text-indigo-500" /> Best Mock
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {data.stats.bestMockScore}{' '}
                <span className="text-xs font-normal text-slate-400">/ 720</span>
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <BookmarkX className="h-3.5 w-3.5 text-amber-500" /> Active Mistakes
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {data.stats.unmasteredMistakes}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-500" /> Violations
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                {data.stats.totalViolations}
              </p>
            </div>
          </div>

          {/* Complete Test Marks & Proctoring History Table */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Complete Test Marks &amp; Proctoring History ({data.attempts.length})
            </h2>

            {data.attempts.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                This student has not submitted any timed tests yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">Test / Chapter</th>
                      <th className="py-2.5 pr-4 font-semibold">Mode</th>
                      <th className="py-2.5 pr-4 font-semibold">Score</th>
                      <th className="py-2.5 pr-4 font-semibold">Accuracy</th>
                      <th className="py-2.5 pr-4 font-semibold">Time</th>
                      <th className="py-2.5 pr-4 font-semibold">Date (IST)</th>
                      <th className="py-2.5 pr-4 font-semibold">Proctoring</th>
                      <th className="py-2.5 font-semibold text-right">Logs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {data.attempts.map((a) => {
                      const isExpanded = expandedId === a.id;
                      const isUpdating = updatingAttemptId === a.id;
                      return (
                        <React.Fragment key={a.id}>
                          <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100 max-w-[220px] truncate">
                              {a.testTitle}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap capitalize text-slate-500 dark:text-slate-400">
                              {a.mode.replace(/[_-]/g, ' ')}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap font-bold tabular-nums text-slate-900 dark:text-white">
                              {a.score} / {a.max_score}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
                              {a.accuracy_pct}%
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap tabular-nums text-slate-500 dark:text-slate-400">
                              {formatDurationShort(a.time_taken_sec)}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap tabular-nums text-slate-500 dark:text-slate-400">
                              {new Intl.DateTimeFormat('en-IN', {
                                timeZone: 'Asia/Kolkata',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              }).format(new Date(a.submitted_at))}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              {a.is_flagged ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 px-2 py-0.5 text-[11px] font-bold">
                                  <ShieldAlert className="h-3 w-3" />
                                  Flagged ({a.violation_count})
                                </span>
                              ) : a.violation_count > 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[11px] font-semibold">
                                  {a.violation_count} Warnings
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-semibold">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Clean
                                </span>
                              )}
                            </td>
                            <td className="py-3 whitespace-nowrap text-right">
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : a.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                View Logs
                                {isExpanded ? (
                                  <ChevronUp className="h-3 w-3" />
                                ) : (
                                  <ChevronDown className="h-3 w-3" />
                                )}
                              </button>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-slate-50/80 dark:bg-slate-900/50">
                              <td colSpan={8} className="p-4">
                                <div className="flex flex-wrap items-start justify-between gap-4">
                                  <div className="space-y-2 flex-1 min-w-[240px]">
                                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                      Proctoring Violation Inspector
                                    </p>
                                    {a.auto_submitted_reason && (
                                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                        Auto-Submitted Reason: {a.auto_submitted_reason}
                                      </p>
                                    )}
                                    {a.violation_logs.length === 0 ? (
                                      <p className="text-xs text-slate-500 dark:text-slate-400">
                                        No proctoring violations recorded for this attempt.
                                      </p>
                                    ) : (
                                      <ul className="space-y-1.5">
                                        {a.violation_logs.map((log, i) => (
                                          <li
                                            key={i}
                                            className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                                          >
                                            <Clock className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                                            <span className="font-mono text-[11px] text-slate-500">
                                              {log.timestamp
                                                ? new Intl.DateTimeFormat('en-IN', {
                                                    timeZone: 'Asia/Kolkata',
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    second: '2-digit',
                                                  }).format(new Date(log.timestamp))
                                                : '—'}
                                            </span>
                                            <span className="font-semibold text-rose-700 dark:text-rose-300">
                                              {log.type || 'violation'}
                                            </span>
                                            {log.detail && (
                                              <span className="text-slate-500 dark:text-slate-400">
                                                — {log.detail}
                                              </span>
                                            )}
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>

                                  <div className="shrink-0">
                                    <button
                                      type="button"
                                      disabled={isUpdating}
                                      onClick={() => toggleFlag(a)}
                                      className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                                        a.is_flagged
                                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                          : 'bg-rose-600 hover:bg-rose-700 text-white'
                                      }`}
                                    >
                                      <ShieldCheck className="h-4 w-4" />
                                      {a.is_flagged
                                        ? 'Clear Flag (Reinstate Rank)'
                                        : 'Flag & Disqualify'}
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
