'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  Flame,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  studentClass: string;
  targetYear: string;
  role: 'student' | 'admin';
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  totalAttempts: number;
  avgAccuracy: number;
  totalViolations: number;
  flaggedAttempts: number;
  createdAt: string;
}

interface UsersSummary {
  totalStudents: number;
  activeToday: number;
  totalTestsTaken: number;
  totalFlaggedAttempts: number;
}

export function UsersAdminTab() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [summary, setSummary] = useState<UsersSummary>({
    totalStudents: 0,
    activeToday: 0,
    totalTestsTaken: 0,
    totalFlaggedAttempts: 0,
  });
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'flagged' | 'active_today'>('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '50',
        filter,
      });
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Failed to load students.');
        return;
      }
      setUsers(json.users ?? []);
      if (json.summary) setSummary(json.summary);
      setTotalCount(json.totalCount ?? 0);
      setTotalPages(json.totalPages ?? 1);
    } catch {
      setErrorMsg('Network error loading students.');
    } finally {
      setLoading(false);
    }
  }, [page, search, filter]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadUsers();
    }, 200);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const exportCsv = () => {
    const header = [
      'Name',
      'Email',
      'Class',
      'Target Year',
      'Streak',
      'Tests Taken',
      'Avg Accuracy %',
      'Flagged Count',
      'Joined Date (IST)',
    ];
    const rows = users.map((u) => [
      u.fullName,
      u.email,
      u.studentClass,
      u.targetYear,
      String(u.currentStreak),
      String(u.totalAttempts),
      String(u.avgAccuracy),
      String(u.flaggedAttempts),
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(u.createdAt)),
    ]);

    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neetpulse-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top 4-Column KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Students
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {summary.totalStudents}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Active Today
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {summary.activeToday}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Tests Submitted
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {summary.totalTestsTaken}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <ClipboardCheck className="h-5 w-5" />
          </div>
        </div>

        <div
          className={`rounded-2xl border p-4 flex items-center justify-between ${
            summary.totalFlaggedAttempts > 0
              ? 'border-rose-300 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/25'
              : 'border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827]'
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Flagged Alerts
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold tabular-nums ${
                summary.totalFlaggedAttempts > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {summary.totalFlaggedAttempts}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Controls Bar + Table */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by student name or email..."
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-1">
              {(
                [
                  { id: 'all', label: 'All Students' },
                  { id: 'flagged', label: 'Flagged / Violations' },
                  { id: 'active_today', label: 'Active Today' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFilter(f.id);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    filter === f.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={exportCsv}
              disabled={users.length === 0}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/12 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Student</th>
                <th className="py-2.5 pr-4 font-semibold">Class / Target</th>
                <th className="py-2.5 pr-4 font-semibold">Streak</th>
                <th className="py-2.5 pr-4 font-semibold">Tests &amp; Accuracy</th>
                <th className="py-2.5 pr-4 font-semibold">Proctoring Status</th>
                <th className="py-2.5 pr-4 font-semibold">Joined (IST)</th>
                <th className="py-2.5 font-semibold text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Loading students...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No students matched this filter.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {u.fullName}
                        </p>
                        {u.role === 'admin' && (
                          <span className="rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {u.studentClass} • {u.targetYear}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          u.studiedToday
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Flame className="h-3 w-3" />
                        {u.currentStreak}d
                      </span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {u.totalAttempts} {u.totalAttempts === 1 ? 'test' : 'tests'}
                      </span>
                      <span className="text-slate-400 mx-1">•</span>
                      <span className="text-slate-600 dark:text-slate-300">{u.avgAccuracy}%</span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {u.flaggedAttempts > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 px-2.5 py-0.5 text-[11px] font-bold">
                          <ShieldAlert className="h-3 w-3" />
                          {u.flaggedAttempts} Flagged
                        </span>
                      ) : u.totalViolations > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 text-[11px] font-semibold">
                          {u.totalViolations} Warnings
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-[11px] font-semibold">
                          <CheckCircle2 className="h-3 w-3" />
                          Clean
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Intl.DateTimeFormat('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      }).format(new Date(u.createdAt))}
                    </td>
                    <td className="py-3 whitespace-nowrap text-right">
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                      >
                        View Profile
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Showing {users.length} of {totalCount}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="tabular-nums font-semibold">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
