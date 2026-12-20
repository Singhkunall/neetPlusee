'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookOpen, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '@/lib/store';
import { getChapterById, loadChapterBySlug } from '@/lib/syllabus';
import { SUBJECT_THEMES } from '@/lib/utils';
import type { Chapter, SubjectId } from '@/types/neet';

export default function BookmarksPage() {
  const { state, hydrated, toggleBookmarkSection } = useStore();
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectId>('all');
  const [loadedChapters, setLoadedChapters] = useState<Record<string, Chapter>>({});

  const parsedBookmarks = useMemo(() => {
    if (!hydrated) return [];
    return state.bookmarkedSections
      .map((key) => {
        const sep = key.indexOf(':');
        if (sep === -1) return null;
        const chapterId = key.slice(0, sep);
        const sectionId = key.slice(sep + 1);
        const summary = getChapterById(chapterId);
        if (!summary) return null;
        return { key, chapterId, sectionId, summary };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [state.bookmarkedSections, hydrated]);

  useEffect(() => {
    const uniqueChapters = new Map<string, { subject: SubjectId; slug: string }>();
    for (const b of parsedBookmarks) {
      if (!loadedChapters[b.chapterId]) {
        uniqueChapters.set(b.chapterId, {
          subject: b.summary.subject,
          slug: b.summary.slug,
        });
      }
    }
    if (uniqueChapters.size === 0) return;

    let cancelled = false;
    Promise.all(
      Array.from(uniqueChapters.entries()).map(async ([id, meta]) => {
        const ch = await loadChapterBySlug(meta.subject, meta.slug);
        return [id, ch] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      setLoadedChapters((prev) => {
        const next = { ...prev };
        for (const [id, ch] of entries) {
          if (ch) next[id] = ch;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [parsedBookmarks, loadedChapters]);

  const filtered = useMemo(() => {
    if (subjectFilter === 'all') return parsedBookmarks;
    return parsedBookmarks.filter((b) => b.summary.subject === subjectFilter);
  }, [parsedBookmarks, subjectFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Bookmarked Notes
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Your saved high-yield NCERT sections for rapid last-minute revision.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-1 self-start">
          {(['all', 'biology', 'chemistry', 'physics'] as const).map((sub) => (
            <button
              key={sub}
              onClick={() => setSubjectFilter(sub)}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                subjectFilter === sub
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center">
          <div className="h-12 w-12 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
            <Bookmark className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            No bookmarked sections yet
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            While reading NCERT Study Materials in any chapter, tap the bookmark icon on tricky
            tables, exceptions, or formulas to save them here.
          </p>
          <Link
            href="/subjects"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <BookOpen className="h-4 w-4" />
            Browse Chapters
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const theme = SUBJECT_THEMES[item.summary.subject];
            const fullChapter = loadedChapters[item.chapterId];
            const noteSection = fullChapter?.notes.find((n) => n.id === item.sectionId);

            return (
              <div
                key={item.key}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${theme.badgeBg} ${theme.badgeText}`}
                    >
                      {item.summary.subject} • Class {item.summary.classLevel}
                    </span>
                    <button
                      onClick={() => toggleBookmarkSection(item.chapterId, item.sectionId)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Remove bookmark"
                      aria-label="Remove bookmark"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {noteSection?.title ?? item.sectionId}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {item.summary.title}
                  </p>

                  {noteSection && noteSection.ncertHighlights.length > 0 && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2.5 py-1 text-[11px] font-medium">
                      <Sparkles className="h-3 w-3 shrink-0" />
                      Includes {noteSection.ncertHighlights.length} NCERT Trap{' '}
                      {noteSection.ncertHighlights.length === 1 ? 'Note' : 'Notes'}
                    </div>
                  )}
                </div>

                <Link
                  href={`/subjects/${item.summary.subject}/${item.summary.slug}?tab=study`}
                  className="inline-flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span>Open in Study Notes</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
