'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, BookOpen, FlaskConical, Sigma, Sparkles, FileQuestion } from 'lucide-react';
import {
  getAllChapters,
  searchAllContent,
  type SearchIndexItem,
  type SearchResultItem,
} from '@/lib/syllabus';
import { SUBJECT_THEMES } from '@/lib/utils';

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
}

const KIND_ICON: Record<SearchResultItem['kind'], React.ReactNode> = {
  chapter: <BookOpen className="h-4 w-4" />,
  formula: <Sigma className="h-4 w-4" />,
  reaction: <FlaskConical className="h-4 w-4" />,
  mnemonic: <Sparkles className="h-4 w-4" />,
  pyq: <FileQuestion className="h-4 w-4" />,
};

export function CommandSearch({ open, onClose }: CommandSearchProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [extraIndex, setExtraIndex] = useState<SearchIndexItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open || extraIndex.length > 0) return;
    import('@/data/search-index.json').then((mod) => {
      setExtraIndex((mod.default ?? mod) as unknown as SearchIndexItem[]);
    });
  }, [open, extraIndex.length]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchAllContent(query, extraIndex);
  }, [query, extraIndex]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        router.push(results[activeIndex].href);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, results, activeIndex, onClose, router]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-xs pt-20 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search chapters, formulas (e.g. projectile, Gauss), named reactions (Wurtz, Swarts), mnemonics, or PYQs..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              <p className="font-medium text-slate-700 dark:text-slate-300 mb-1">
                Quick Jump Across All {getAllChapters().length} NEET Units
              </p>
              <p className="text-xs">
                Try searching <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Kinematics</span>,{' '}
                <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Wurtz</span>,{' '}
                <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Prophase</span>, or{' '}
                <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Henry</span>
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matches found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item, idx) => {
                const theme = SUBJECT_THEMES[item.subject];
                const isActive = idx === activeIndex;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => {
                        router.push(item.href);
                        onClose();
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-slate-100 dark:bg-slate-800'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className={`p-2 rounded-lg shrink-0 ${theme.badgeBg} ${theme.badgeText}`}>
                        {KIND_ICON[item.kind]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</p>
                      </div>
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                        {item.kind}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] text-slate-400">
          <span>↑↓ Navigate • ↵ Open</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
