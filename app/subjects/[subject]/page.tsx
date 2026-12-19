'use client';

import React, { Suspense, use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  BookOpen,
  FileQuestion,
  ClipboardCheck,
  Search,
  Clock,
  X,
} from 'lucide-react';
import { getSubjectData } from '@/lib/syllabus';
import { useStore } from '@/lib/store';
import { SUBJECT_THEMES, SUBPART_LABELS } from '@/lib/utils';
import type { ClassLevel, SubjectId, SubPartId } from '@/types/neet';

type StatusFilter = 'all' | 'incomplete' | 'completed' | 'weak';

function SubjectDetailInner({ subject }: { subject: SubjectId }) {
  const searchParams = useSearchParams();
  const initialPart = searchParams.get('part') as SubPartId | null;

  const subjectData = getSubjectData(subject);
  const theme = SUBJECT_THEMES[subject];
  const { state, hydrated, toggleChapterComplete } = useStore();

  const [classFilter, setClassFilter] = useState<'all' | ClassLevel>('all');
  const [partFilter, setPartFilter] = useState<'all' | SubPartId>(initialPart ?? 'all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const userSyncedRef = useRef(false);

  useEffect(() => {
    if (!hydrated || userSyncedRef.current) return;
    userSyncedRef.current = true;
    if (state.user?.isAuthenticated) {
      if (state.user.studentClass === 'Class 11') setClassFilter('11');
      else if (state.user.studentClass === 'Class 12') setClassFilter('12');
      else setClassFilter('all');
    }
  }, [hydrated, state.user]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjectData.chapters.filter((ch) => {
      if (classFilter !== 'all' && ch.classLevel !== classFilter) return false;
      if (partFilter !== 'all' && ch.subPart !== partFilter) return false;

      const isCompleted = state.completedChapters.includes(ch.id);
      const accStats = state.chapterAccuracy[ch.id];
      const accPct =
        accStats && accStats.total > 0
          ? Math.round((accStats.correct / accStats.total) * 100)
          : null;

      if (statusFilter === 'completed' && !isCompleted) return false;
      if (statusFilter === 'incomplete' && isCompleted) return false;
      if (statusFilter === 'weak' && (accPct === null || accPct >= 60)) return false;

      if (q) {
        const unitStr = `unit ${ch.unitNumber} ${String(ch.unitNumber).padStart(2, '0')}`;
        const matches =
          ch.title.toLowerCase().includes(q) ||
          unitStr.includes(q) ||
          SUBPART_LABELS[ch.subPart].toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [
    subjectData.chapters,
    classFilter,
    partFilter,
    statusFilter,
    searchQuery,
    state.completedChapters,
    state.chapterAccuracy,
  ]);

  const completedInSubject = subjectData.chapters.filter((c) =>
    state.completedChapters.includes(c.id)
  ).length;

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Link
            href="/subjects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Subjects
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {subjectData.title}
            </h1>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${theme.badgeBg} ${theme.badgeText}`}
            >
              {subjectData.weightage}
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {completedInSubject} / {subjectData.chapters.length} Chapters Completed ·{' '}
            {subjectData.totalQuestions} Qs / {subjectData.totalMarks} Marks
          </p>
        </div>
      </div>

      {/* Compact Sticky Filter Bar */}
      <div className="sticky top-16 z-20 -mx-4 md:-mx-8 px-4 md:px-8 py-3 bg-[#F8FAFC]/95 dark:bg-[#0B0F19]/95 backdrop-blur-md border-y border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Search + Class Pills */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0 sm:max-w-xs">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chapter or unit #..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Class Filter Pills */}
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-1 self-start shrink-0">
              {(['all', '11', '12'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setClassFilter(lvl)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    classFilter === lvl
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {lvl === 'all' ? 'All' : `Class ${lvl}`}
                </button>
              ))}
            </div>
          </div>

          {/* Status Filter Toggle */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'incomplete', label: 'Incomplete' },
                { id: 'completed', label: 'Completed' },
                { id: 'weak', label: 'Weak (<60%)' },
              ] as { id: StatusFilter; label: string }[]
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`min-h-[44px] shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === st.id
                    ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sub-part Pills (Horizontally scrollable on mobile) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setPartFilter('all')}
            className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
              partFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            All Parts ({subjectData.chapters.length})
          </button>
          {subjectData.parts.map((part) => (
            <button
              key={part.id}
              type="button"
              onClick={() => setPartFilter(part.id)}
              className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                partFilter === part.id
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {part.title} ({part.unitsCount})
            </button>
          ))}
        </div>
      </div>

      {/* Chapter Cards Grid (1 col mobile, 2 cols tablet, 3 cols desktop) */}
      {filteredChapters.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No chapters match these filters
          </p>
          <button
            type="button"
            onClick={() => {
              setClassFilter('all');
              setPartFilter('all');
              setStatusFilter('all');
              setSearchQuery('');
            }}
            className="mt-3 min-h-[44px] inline-flex items-center rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredChapters.map((ch) => {
            const isCompleted = state.completedChapters.includes(ch.id);
            const accStats = state.chapterAccuracy[ch.id];
            const accPct =
              accStats && accStats.total > 0
                ? Math.round((accStats.correct / accStats.total) * 100)
                : null;
            const isReady = ch.hasFullContent || ch.notes.length > 0;
            const figCount = ch.quickRef?.figures?.length ?? 0;

            const accBarColor =
              accPct === null
                ? ''
                : accPct >= 75
                ? 'bg-emerald-500'
                : accPct >= 60
                ? 'bg-amber-500'
                : 'bg-rose-500';

            const accTextColor =
              accPct === null
                ? ''
                : accPct >= 75
                ? 'text-emerald-600 dark:text-emerald-400'
                : accPct >= 60
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400';

            return (
              <div
                key={ch.id}
                className={`group rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                  isReady
                    ? 'border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                    : 'border-slate-200/60 dark:border-slate-800/60 bg-slate-50/70 dark:bg-[#111827]/50 opacity-85'
                }`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300">
                        Unit {String(ch.unitNumber).padStart(2, '0')}
                      </span>
                      <span className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {ch.classLevel}th
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${theme.badgeBg} ${theme.badgeText}`}
                      >
                        {SUBPART_LABELS[ch.subPart]}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleChapterComplete(ch.id)}
                      title={isCompleted ? 'Mark incomplete' : 'Mark completed'}
                      aria-label={isCompleted ? 'Mark incomplete' : 'Mark completed'}
                      className={`min-h-[44px] min-w-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-xl transition-colors ${
                        isCompleted
                          ? 'text-emerald-500'
                          : 'text-slate-300 dark:text-slate-700 hover:text-slate-500 dark:hover:text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Card Body */}
                  <Link href={`/subjects/${subject}/${ch.slug}`} className="block mt-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug">
                      {ch.title}
                    </h3>
                  </Link>

                  {isReady ? (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {ch.pyqs.length} PYQs · {ch.quizPool.length} Quiz Qs
                      {figCount > 0 ? ` · ${figCount} Figures` : ''}
                    </p>
                  ) : (
                    <div className="mt-2.5 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        <Clock className="h-3 w-3" />
                        Coming Soon
                      </span>
                      <span className="text-[11px] text-slate-400">Syllabus roadmap</span>
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                  {accPct !== null && (
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-500 dark:text-slate-400">Quiz Accuracy</span>
                        <span className={`font-bold tabular-nums ${accTextColor}`}>{accPct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${accBarColor}`}
                          style={{ width: `${accPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/subjects/${subject}/${ch.slug}?tab=study`}
                      className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        isReady
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      {isReady ? 'Study Notes' : 'View Outline'}
                    </Link>

                    {isReady && (
                      <>
                        <Link
                          href={`/subjects/${subject}/${ch.slug}?tab=pyqs`}
                          title="Open PYQs"
                          aria-label={`Open ${ch.title} PYQs`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <FileQuestion className="h-4 w-4" />
                        </Link>
                        <Link
                          href={`/subjects/${subject}/${ch.slug}?tab=quiz`}
                          title="Open Quiz"
                          aria-label={`Open ${ch.title} Quiz`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <ClipboardCheck className="h-4 w-4" />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function SubjectDetailPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject } = use(params);
  const validSubject: SubjectId =
    subject === 'physics' || subject === 'chemistry' || subject === 'biology'
      ? subject
      : 'biology';

  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading syllabus...</div>}>
      <SubjectDetailInner subject={validSubject} />
    </Suspense>
  );
}
