'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Dna, FlaskConical, Atom, ArrowRight, CheckCircle2, Target } from 'lucide-react';
import { getAllSubjects } from '@/lib/syllabus';
import { useStore } from '@/lib/store';
import type { SubjectId } from '@/types/neet';

const SUBJECT_UI: Record<
  SubjectId,
  {
    icon: React.ComponentType<{ className?: string }>;
    accentBg: string;
    accentText: string;
    barBg: string;
    pillBorder: string;
    quickLinks: { label: string; href: string }[];
  }
> = {
  biology: {
    icon: Dna,
    accentBg: 'bg-emerald-500/12',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    barBg: 'bg-emerald-500',
    pillBorder:
      'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20',
    quickLinks: [
      { label: 'Botany', href: '/subjects/biology?part=botany' },
      { label: 'Zoology', href: '/subjects/biology?part=zoology' },
    ],
  },
  chemistry: {
    icon: FlaskConical,
    accentBg: 'bg-indigo-500/12',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    barBg: 'bg-indigo-500',
    pillBorder:
      'border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20',
    quickLinks: [
      { label: 'Physical', href: '/subjects/chemistry?part=physical' },
      { label: 'Organic', href: '/subjects/chemistry?part=organic' },
      { label: 'Inorganic', href: '/subjects/chemistry?part=inorganic' },
    ],
  },
  physics: {
    icon: Atom,
    accentBg: 'bg-amber-500/12',
    accentText: 'text-amber-600 dark:text-amber-400',
    barBg: 'bg-amber-500',
    pillBorder:
      'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20',
    quickLinks: [
      { label: 'Class 11', href: '/subjects/physics?part=physics-11' },
      { label: 'Class 12', href: '/subjects/physics?part=physics-12' },
    ],
  },
};

export default function SubjectsOverviewPage() {
  const subjects = useMemo(() => getAllSubjects(), []);
  const { state } = useStore();

  const totalUnits = subjects.reduce((acc, s) => acc + s.chapters.length, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-slate-200/70 dark:bg-slate-800 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            NMC / NTA Syllabus • {totalUnits} Units
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Subjects &amp; Syllabus
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose a subject or jump directly into a Class 11 / 12 sub-discipline.
          </p>
        </div>
      </div>

      {/* 3-Column Bento Subject Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {subjects.map((sub) => {
          const ui = SUBJECT_UI[sub.subject];
          const Icon = ui.icon;

          const total = sub.chapters.length;
          const completed = sub.chapters.filter((c) =>
            state.completedChapters.includes(c.id)
          ).length;
          const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

          // Overall quiz accuracy across chapters in this subject
          let correctSum = 0;
          let totalAttempted = 0;
          for (const ch of sub.chapters) {
            const acc = state.chapterAccuracy[ch.id];
            if (acc && acc.total > 0) {
              correctSum += acc.correct;
              totalAttempted += acc.total;
            }
          }
          const avgAccuracy =
            totalAttempted > 0 ? Math.round((correctSum / totalAttempted) * 100) : null;

          return (
            <div
              key={sub.subject}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between space-y-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className={`p-3 rounded-2xl ${ui.accentBg} ${ui.accentText}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {avgAccuracy !== null ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                          avgAccuracy >= 75
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : avgAccuracy >= 60
                            ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                            : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        <Target className="h-3 w-3" />
                        {avgAccuracy}% Acc
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        No quiz yet
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {sub.title}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {sub.weightage} · {sub.totalQuestions} Qs / {sub.totalMarks} Marks
                  </p>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      <CheckCircle2 className={`h-3.5 w-3.5 ${ui.accentText}`} />
                      {completed} / {total} Chapters
                    </span>
                    <span className={`font-bold tabular-nums ${ui.accentText}`}>{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${ui.barBg}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Quick Sub-part / Class Links */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {ui.quickLinks.map((ql) => (
                    <Link
                      key={ql.href}
                      href={ql.href}
                      className={`min-h-[44px] inline-flex items-center rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${ui.pillBorder}`}
                    >
                      {ql.label}
                    </Link>
                  ))}
                </div>
              </div>

              {/* Footer CTA */}
              <Link
                href={`/subjects/${sub.subject}`}
                className="min-h-[44px] flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span>Explore Subject</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
