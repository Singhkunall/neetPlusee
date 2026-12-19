'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { NcertFigureGraphic } from '@/components/chapter/NcertFigureSvg';
import { RichMarkdown } from '@/components/RichMarkdown';
import type { NcertFigure } from '@/types/neet';

interface FigureLightboxProps {
  figure: NcertFigure | null;
  onClose: () => void;
}

export function FigureLightbox({ figure, onClose }: FigureLightboxProps) {
  useEffect(() => {
    if (!figure) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [figure, onClose]);

  if (!figure) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={figure.figNumber}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-xs font-bold">
              {figure.figNumber}
            </span>
            <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
              {figure.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close figure"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <NcertFigureGraphic
          figNumber={figure.figNumber}
          imagePath={figure.imagePath}
          title={figure.title}
        />

        <div className="flex flex-wrap gap-1.5">
          {figure.labels.map((lbl, idx) => (
            <span
              key={idx}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300"
            >
              {lbl}
            </span>
          ))}
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 text-xs text-slate-700 dark:text-slate-300">
          <RichMarkdown content={figure.explanation} inline />
        </div>
      </div>
    </div>
  );
}
