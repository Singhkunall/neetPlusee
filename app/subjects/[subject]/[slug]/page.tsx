'use client';

import React, { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  FileQuestion,
  ClipboardCheck,
  Layers,
  CheckCircle2,
  ChevronRight,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { loadChapterBySlug } from '@/lib/syllabus';
import { useStore } from '@/lib/store';
import { SUBJECT_THEMES, SUBPART_LABELS } from '@/lib/utils';
import { StudyTab } from '@/components/chapter/StudyTab';
import { PyqsTab } from '@/components/chapter/PyqsTab';
import { QuizTab } from '@/components/chapter/QuizTab';
import { PracticeTab } from '@/components/chapter/PracticeTab';
import type { Chapter, SubjectId } from '@/types/neet';

type TabId = 'study' | 'pyqs' | 'quiz' | 'practice';

const BASE_TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'study', label: 'Study Materials', icon: BookOpen },
  { id: 'pyqs', label: 'PYQs', icon: FileQuestion },
  { id: 'quiz', label: 'Quiz & Mocks', icon: ClipboardCheck },
  { id: 'practice', label: 'Practice Sets', icon: Layers },
];

function ChapterWorkspaceInner({ subject, slug }: { subject: SubjectId; slug: string }) {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabId | null) ?? 'study';

  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [loading, setLoading] = useState(true);
  const { state, zenMode, toggleZenMode, toggleChapterComplete, recordRecentActivity } = useStore();
  const [activeTab, setActiveTab] = useState<TabId>(
    ['study', 'pyqs', 'quiz', 'practice'].includes(initialTab) ? initialTab : 'study'
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadChapterBySlug(subject, slug)
      .then((ch) => {
        if (active) setChapter(ch ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subject, slug]);

  useEffect(() => {
    if (chapter) {
      recordRecentActivity({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        subject: chapter.subject,
        subPart: chapter.subPart,
        tab: activeTab,
      });
    }
  }, [chapter, activeTab, recordRecentActivity]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="h-64 rounded-2xl bg-slate-200/50 dark:bg-slate-800/50" />
      </div>
    );
  }

  if (!chapter) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">Chapter not found</h1>
        <Link href="/subjects" className="mt-3 inline-block text-xs font-semibold text-indigo-600">
          Back to Syllabus
        </Link>
      </div>
    );
  }

  const theme = SUBJECT_THEMES[chapter.subject];
  const isCompleted = state.completedChapters.includes(chapter.id);

  const pyqYears = chapter.pyqs.map((p) => p.year).filter((y): y is number => typeof y === 'number');
  const pyqLabel =
    chapter.pyqs.length === 0
      ? 'PYQs (0)'
      : pyqYears.length > 0
      ? `PYQs (${Math.min(...pyqYears)}–${Math.max(...pyqYears)} · ${chapter.pyqs.length})`
      : `PYQs (${chapter.pyqs.length})`;

  return (
    <div className="space-y-6">
      {/* Sticky Chapter Workspace Header */}
      <div className="sticky top-16 z-20 -mx-4 md:-mx-8 px-4 md:px-8 pt-3 pb-0 bg-[#F8FAFC]/95 dark:bg-[#0B0F19]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 no-print">
        {/* Breadcrumbs & Completion + Zen Mode Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Link href="/subjects" className="hover:text-slate-900 dark:hover:text-slate-200">
              Subjects
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`/subjects/${chapter.subject}`}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              {theme.label}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`/subjects/${chapter.subject}?part=${chapter.subPart}`}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              {SUBPART_LABELS[chapter.subPart]}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[200px] sm:max-w-none">
              {chapter.title}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleZenMode}
              className={`hidden md:inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                zenMode
                  ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              title={zenMode ? 'Exit Zen Mode' : 'Zen / Focus Mode'}
            >
              {zenMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {zenMode ? 'Exit Focus' : 'Zen Mode'}
            </button>

            <button
              type="button"
              onClick={() => toggleChapterComplete(chapter.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                isCompleted
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isCompleted ? 'Completed' : 'Mark Chapter Complete'}
            </button>
          </div>
        </div>

        {/* Title + Class/Sub-part Pills */}
        <div className="flex flex-wrap items-center gap-2.5 pb-2">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {chapter.title}
          </h1>
          <span className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Class {chapter.classLevel}
          </span>
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${theme.badgeBg} ${theme.badgeText}`}>
            {SUBPART_LABELS[chapter.subPart]}
          </span>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto -mb-px">
          {BASE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const label = tab.id === 'pyqs' ? pyqLabel : tab.label;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-slate-900 dark:border-slate-100 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="pt-2">
        {activeTab === 'study' && <StudyTab chapter={chapter} />}
        {activeTab === 'pyqs' && <PyqsTab chapter={chapter} />}
        {activeTab === 'quiz' && <QuizTab chapter={chapter} />}
        {activeTab === 'practice' && <PracticeTab chapter={chapter} />}
      </div>
    </div>
  );
}

export default function ChapterWorkspacePage({
  params,
}: {
  params: Promise<{ subject: string; slug: string }>;
}) {
  const { subject: rawSubject, slug } = use(params);
  const subject = rawSubject as SubjectId;

  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading chapter workspace...</div>}>
      <ChapterWorkspaceInner subject={subject} slug={slug} />
    </Suspense>
  );
}
