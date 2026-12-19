'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Printer,
  Sparkles,
  FlaskConical,
  Sigma,
  AlertCircle,
  BookOpen,
  List,
  X,
  Maximize2,
} from 'lucide-react';
import { MathText } from '@/components/MathText';
import { RichMarkdown } from '@/components/RichMarkdown';
import { DiagramViewer } from '@/components/chapter/DiagramViewer';
import { NcertFigureGraphic } from '@/components/chapter/NcertFigureSvg';
import { FigureLightbox } from '@/components/chapter/FigureLightbox';
import { useStore } from '@/lib/store';
import type { Chapter, NcertFigure } from '@/types/neet';

export function StudyTab({ chapter }: { chapter: Chapter }) {
  const { state, toggleBookmarkSection, toggleChapterRevised } = useStore();
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [activeFigure, setActiveFigure] = useState<NcertFigure | null>(null);
  const [activeTocId, setActiveTocId] = useState<string>(chapter.notes[0]?.id ?? 'quick-ref');
  const [tocDrawerOpen, setTocDrawerOpen] = useState(false);
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [revealedDrills, setRevealedDrills] = useState<Record<number, boolean>>({});

  const isRevised = state.revisedChapters.includes(chapter.id);

  const tocItems = useMemo(() => {
    const items = chapter.notes.map((n) => ({
      id: n.id,
      label: n.title,
    }));
    items.push({ id: 'quick-ref', label: 'Quick-Reference Sheet' });
    if (chapter.quickRef.figures && chapter.quickRef.figures.length > 0) {
      items.push({ id: 'ncert-figures', label: `NCERT Figures (${chapter.quickRef.figures.length})` });
    }
    if (
      chapter.biologyExtras?.activeRecallFlashcards?.length ||
      chapter.biologyExtras?.diagramLabelingDrills?.length
    ) {
      items.push({ id: 'active-recall', label: 'Active Recall & Drills' });
    }
    return items;
  }, [chapter]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveTocId(entry.target.id);
          }
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.01 }
    );

    for (const item of tocItems) {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [tocItems]);

  const scrollToSection = (id: string) => {
    setCollapsedSections((prev) => ({ ...prev, [id]: false }));
    setTocDrawerOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveTocId(id);
    }
  };

  const handleFigureClick = (figNumber: string) => {
    const target = figNumber.toLowerCase();
    const found =
      chapter.quickRef.figures?.find((f) => f.figNumber.toLowerCase() === target) ??
      chapter.quickRef.figures?.find((f) => f.figNumber.toLowerCase().startsWith(target));
    if (found) setActiveFigure(found);
  };

  const toggleSection = (id: string) => {
    setCollapsedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!chapter.hasFullContent && chapter.notes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center">
        <BookOpen className="h-9 w-9 text-slate-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Syllabus Outline Ready — Deep Notes Coming Soon
        </h3>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {chapter.summary}
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Desktop 2-Column Split (Left Sticky TOC 240px + Right Reading Pane max-w-3xl) */}
      <div className="flex flex-col lg:flex-row lg:items-start gap-8">
        {/* Left Sticky Table of Contents (Desktop lg+) */}
        <aside className="hidden lg:block w-[240px] shrink-0 sticky top-48 max-h-[calc(100vh-13rem)] overflow-y-auto pr-2 no-print">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            On This Page
          </p>
          <nav className="space-y-1">
            {tocItems.map((item) => {
              const active = activeTocId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`w-full text-left rounded-xl px-3 py-2 text-xs transition-colors line-clamp-2 ${
                    active
                      ? 'bg-indigo-500/12 font-semibold text-indigo-700 dark:text-indigo-300 border-l-2 border-indigo-500'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Reading Pane (max-w-3xl, 16px, 1.7 line-height) */}
        <div className="flex-1 min-w-0 max-w-3xl space-y-6">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] px-5 py-3.5 no-print">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              NCERT-Focused Study Sheet • {chapter.notes.length} Core Sections
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleChapterRevised(chapter.id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                  isRevised
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isRevised ? 'Revised ✓' : 'Mark as Revised'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
            </div>
          </div>

          {/* Collapsible Structured Notes */}
          <div className="space-y-4">
            {chapter.notes.map((section) => {
              const isCollapsed = !!collapsedSections[section.id];
              const isBookmarked = state.bookmarkedSections.includes(`${chapter.id}:${section.id}`);

              return (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-44 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => toggleSection(section.id)}
                      className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        <MathText text={section.title} />
                      </h3>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmarkSection(chapter.id, section.id)}
                      className={`min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl no-print transition-colors ${
                        isBookmarked
                          ? 'text-amber-500 bg-amber-500/12'
                          : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                      title={isBookmarked ? 'Remove bookmark' : 'Bookmark section'}
                      aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark section'}
                    >
                      <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="p-5 sm:p-6 space-y-5">
                      <div className="text-[16px] leading-[1.7] text-slate-700 dark:text-slate-300 overflow-x-auto">
                        <RichMarkdown content={section.content} onFigureClick={handleFigureClick} />
                      </div>

                      {section.tables && section.tables.length > 0 && (
                        <div className="space-y-3">
                          {section.tables.map((tbl, tIdx) => (
                            <div key={tIdx} className="space-y-1.5 overflow-x-auto">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                {tbl.title}
                              </p>
                              <RichMarkdown content={tbl.markdownTable} onFigureClick={handleFigureClick} />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Gold NCERT Line-by-Line Trap Callouts */}
                      {section.ncertHighlights.map((hl, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-amber-300/70 dark:border-amber-700/60 border-l-4 border-l-amber-500 bg-amber-50/75 dark:bg-amber-950/30 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-300">
                              <Sparkles className="h-3.5 w-3.5 shrink-0" />
                              NCERT Highlight: {hl.title}
                            </span>
                            {hl.pageRef && (
                              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                {hl.pageRef}
                              </span>
                            )}
                          </div>
                          <div className="text-sm leading-relaxed text-amber-950 dark:text-amber-100 overflow-x-auto">
                            <RichMarkdown content={hl.text} onFigureClick={handleFigureClick} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {/* Quick-Reference Sheets */}
          <section id="quick-ref" className="scroll-mt-44 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Quick-Reference Cheat Sheet
            </h2>

            {/* Formulas */}
            {chapter.quickRef.formulas && chapter.quickRef.formulas.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                  <Sigma className="h-4 w-4 text-blue-500" />
                  Formulas &amp; Constants
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {chapter.quickRef.formulas.map((f, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 overflow-x-auto"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{f.name}</span>
                        {f.unit && <span className="font-mono text-[11px] text-slate-400">{f.unit}</span>}
                      </div>
                      <div className="text-sm text-slate-900 dark:text-slate-100">
                        <MathText text={f.latex} block />
                      </div>
                      {f.note && <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{f.note}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dimensional Formulas */}
            {chapter.quickRef.dimensionalFormulas && chapter.quickRef.dimensionalFormulas.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 overflow-x-auto">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                  Dimensional Formulas
                </h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 pr-4">Physical Quantity</th>
                      <th className="py-2 pr-4">Dimension</th>
                      <th className="py-2">SI Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {chapter.quickRef.dimensionalFormulas.map((d, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-200">{d.quantity}</td>
                        <td className="py-2.5 pr-4 font-mono text-indigo-600 dark:text-indigo-400">
                          <MathText text={`$${d.dimension}$`} />
                        </td>
                        <td className="py-2.5 text-slate-500 dark:text-slate-400">{d.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Named Reactions */}
            {chapter.quickRef.namedReactions && chapter.quickRef.namedReactions.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                  <FlaskConical className="h-4 w-4 text-indigo-500" />
                  Named Reactions Cheat Sheet
                </h3>
                <div className="space-y-3">
                  {chapter.quickRef.namedReactions.map((r, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 overflow-x-auto"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">{r.name}</span>
                        <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                          {r.reagent}
                        </span>
                      </div>
                      <MathText text={r.equation} block />
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{r.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Exceptional Trends */}
            {chapter.quickRef.exceptionalTrends && chapter.quickRef.exceptionalTrends.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 overflow-x-auto">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                  Exceptional Trends Table
                </h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 pr-4">Property</th>
                      <th className="py-2 pr-4">Expected</th>
                      <th className="py-2 pr-4">Actual (NEET Trap)</th>
                      <th className="py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {chapter.quickRef.exceptionalTrends.map((t, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-800 dark:text-slate-200">{t.topic}</td>
                        <td className="py-2.5 pr-4 text-slate-500">{t.expected}</td>
                        <td className="py-2.5 pr-4 font-semibold text-amber-600 dark:text-amber-400">{t.actual}</td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-400">{t.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* High-Yield Mnemonics */}
            {chapter.quickRef.mnemonics && chapter.quickRef.mnemonics.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                  High-Yield Mnemonics
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {chapter.quickRef.mnemonics.map((m, idx) => {
                    const rec = m as unknown as Record<string, string | undefined>;
                    const title = rec.title ?? rec.topic ?? 'Mnemonic';
                    const exp = rec.explanation ?? rec.breakdown ?? '';
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5"
                      >
                        <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">{title}</p>
                        <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-slate-100">{m.mnemonic}</p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{exp}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Scientist Table */}
            {chapter.quickRef.scientistTable && chapter.quickRef.scientistTable.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 overflow-x-auto">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                  Scientist &amp; Year Table
                </h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 pr-4">Scientist</th>
                      <th className="py-2 pr-4">Year</th>
                      <th className="py-2">Contribution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {chapter.quickRef.scientistTable.map((s, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-800 dark:text-slate-200">{s.scientist}</td>
                        <td className="py-2.5 pr-4 font-mono text-emerald-600 dark:text-emerald-400">{s.year}</td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-400">
                          {s.contribution ?? (s as unknown as Record<string, string>).discovery}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Zoomable Diagrams */}
            {chapter.quickRef.diagrams && chapter.quickRef.diagrams.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {chapter.quickRef.diagrams.map((diag) => (
                  <DiagramViewer key={diag.id} diagram={diag} />
                ))}
              </div>
            )}

            {/* 3-Minute One-Liner Revision */}
            {chapter.quickRef.oneLinerRevision && chapter.quickRef.oneLinerRevision.length > 0 && (
              <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20 p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                  3-Minute Pre-Exam One-Liner Revision
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {chapter.quickRef.oneLinerRevision.map((line, idx) => (
                    <li key={idx}>
                      <RichMarkdown content={line} inline onFigureClick={handleFigureClick} />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* NCERT Figures & Labeled Explanations */}
            {chapter.quickRef.figures && chapter.quickRef.figures.length > 0 && (
              <div
                id="ncert-figures"
                className="scroll-mt-44 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  NCERT Figures &amp; Labeled Explanations
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {chapter.quickRef.figures.map((fig) => (
                    <div
                      key={fig.figNumber}
                      className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-bold">
                          {fig.figNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveFigure(fig)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 no-print"
                          title="Open in Lightbox"
                        >
                          <Maximize2 className="h-3 w-3" />
                          Expand
                        </button>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{fig.title}</p>
                      <NcertFigureGraphic figNumber={fig.figNumber} imagePath={fig.imagePath} title={fig.title} />
                      <div className="flex flex-wrap gap-1.5">
                        {fig.labels.map((lbl, i) => (
                          <span
                            key={i}
                            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                          >
                            {lbl}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        <MathText text={fig.explanation} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Active Recall Flashcards & Diagram Labeling Drills */}
          {(chapter.biologyExtras?.activeRecallFlashcards?.length ||
            chapter.biologyExtras?.diagramLabelingDrills?.length) && (
            <section id="active-recall" className="scroll-mt-44 space-y-4 no-print">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Active Recall Flashcards &amp; Diagram Drills
              </h2>

              {chapter.biologyExtras.activeRecallFlashcards &&
                chapter.biologyExtras.activeRecallFlashcards.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {chapter.biologyExtras.activeRecallFlashcards.map((fc, idx) => {
                      const flipped = !!flippedCards[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setFlippedCards((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className={`text-left rounded-2xl border p-4 transition-all ${
                            flipped
                              ? 'border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/25'
                              : 'border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] hover:border-indigo-400'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider mb-1.5">
                            <span className={flipped ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400'}>
                              {flipped ? 'Answer' : `Flashcard #${idx + 1} • Tap to reveal`}
                            </span>
                          </div>
                          <div className="text-xs leading-relaxed text-slate-900 dark:text-slate-100">
                            <MathText text={flipped ? fc.back : fc.front} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

              {chapter.biologyExtras.diagramLabelingDrills &&
                chapter.biologyExtras.diagramLabelingDrills.length > 0 && (
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Diagram Labeling Drills
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {chapter.biologyExtras.diagramLabelingDrills.map((drill, idx) => {
                        const shown = !!revealedDrills[idx];
                        return (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-bold">
                                {drill.figNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedDrills((prev) => ({ ...prev, [idx]: !prev[idx] }))
                                }
                                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                              >
                                {shown ? 'Hide Labels' : 'Reveal Labels'}
                              </button>
                            </div>
                            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                              {drill.prompt}
                            </p>
                            {shown && (
                              <ul className="list-disc pl-4 space-y-1 text-xs text-emerald-800 dark:text-emerald-300">
                                {drill.answers.map((ans, aIdx) => (
                                  <li key={aIdx}>{ans}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
            </section>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Floating "Jump to Topic" Button (< lg) */}
      <button
        type="button"
        onClick={() => setTocDrawerOpen(true)}
        className="lg:hidden fixed bottom-20 md:bottom-6 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-semibold shadow-lg no-print"
      >
        <List className="h-4 w-4" />
        Jump to Topic
      </button>

      {/* Mobile & Tablet Slide-Up TOC Drawer */}
      {tocDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-xs no-print"
          onClick={() => setTocDrawerOpen(false)}
        >
          <div
            className="w-full max-h-[75vh] rounded-t-2xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 overflow-y-auto space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Jump to Topic
              </h3>
              <button
                type="button"
                onClick={() => setTocDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Close topics"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              {tocItems.map((item) => {
                const active = activeTocId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className={`w-full min-h-[44px] text-left rounded-xl px-3.5 py-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-indigo-500/12 font-semibold text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <FigureLightbox figure={activeFigure} onClose={() => setActiveFigure(null)} />
    </div>
  );
}
