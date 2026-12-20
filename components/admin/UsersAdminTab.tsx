'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Search,
  ShieldAlert,
  ShieldCheck,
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
  flaggedAttempts: number;
  createdAt: string;
}

export function UsersAdminTab() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalRegistered, setTotalRegistered] = useState(0);
  const [activeTodayCount, setActiveTodayCount] = useState(0);
  const [adminCount, setAdminCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '50',
      });
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Failed to load users.');
        return;
      }
      setUsers(json.users ?? []);
      setTotalCount(json.totalCount ?? 0);
      setTotalRegistered(json.totalRegistered ?? 0);
      setActiveTodayCount(json.activeTodayCount ?? 0);
      setAdminCount(json.adminCount ?? 0);
      setTotalPages(json.totalPages ?? 1);
    } catch {
      setErrorMsg('Network error loading users.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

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
      'Role',
      'Current Streak',
      'Tests Taken',
      'Flagged Attempts',
      'Joined Date (IST)',
    ];
    const rows = users.map((u) => [
      u.fullName,
      u.email,
      u.studentClass,
      u.targetYear,
      u.role,
      String(u.currentStreak),
      String(u.totalAttempts),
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
    a.download = `neetpulse-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Registered Students
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalRegistered}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Active Today (IST)
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {activeTodayCount}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Admins</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {adminCount}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Search + Export CSV */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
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

          <button
            type="button"
            onClick={exportCsv}
            disabled={users.length === 0}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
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
                <th className="py-2.5 pr-4 font-semibold">Name &amp; Email</th>
                <th className="py-2.5 pr-4 font-semibold">Class / Target</th>
                <th className="py-2.5 pr-4 font-semibold">Streak</th>
                <th className="py-2.5 pr-4 font-semibold">Tests Taken</th>
                <th className="py-2.5 pr-4 font-semibold">Role</th>
                <th className="py-2.5 font-semibold">Joined (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Loading registered users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No users matched your search.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {u.fullName}
                      </p>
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
                        {u.totalAttempts}
                      </span>
                      {u.flaggedAttempts > 0 && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 text-[10px] font-bold">
                          <ShieldAlert className="h-3 w-3" />
                          {u.flaggedAttempts} flagged
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          u.role === 'admin'
                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 whitespace-nowrap text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Intl.DateTimeFormat('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      }).format(new Date(u.createdAt))}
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
