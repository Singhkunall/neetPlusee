'use client';

import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/contrib/mhchem';
import { Image as ImageIcon } from 'lucide-react';
import { RemoteSvgOcclusion } from '@/components/study/InteractiveSvgOcclusion';

interface RichMarkdownProps {
  content: string;
  className?: string;
  inline?: boolean;
  onFigureClick?: (figNumber: string) => void;
}

const FIG_REGEX = /\b(Fig(?:ure)?\.?\s*\d+\.\d+(?:\s*[–-]\s*\d+\.\d+)?)/gi;

function preprocessFigureLinks(markdown: string, enableFigLinks: boolean): string {
  if (!enableFigLinks) return markdown;
  // Turn standalone or parenthetical Fig X.Y references into markdown links
  return markdown.replace(FIG_REGEX, (full) => {
    const match = full.match(/(\d+\.\d+)/);
    const firstNum = match ? match[1] : '';
    const cleanLabel = full.replace(/\s+/g, ' ').trim();
    return `[${cleanLabel}](#fig-${firstNum})`;
  });
}

function renderWithExampleSplit(
  children: React.ReactNode,
  isListItem: boolean
): React.ReactNode {
  if (!isListItem) return children;
  const arr = React.Children.toArray(children);
  const idx = arr.findIndex(
    (child) => typeof child === 'string' && /Examples?:/i.test(child)
  );
  if (idx === -1) return children;

  const target = arr[idx] as string;
  const splitIdx = target.search(/Examples?:/i);
  const beforeText = target.slice(0, splitIdx);
  const afterText = target.slice(splitIdx);

  const beforeNodes = [...arr.slice(0, idx), beforeText].filter(Boolean);
  const exampleNodes = [afterText, ...arr.slice(idx + 1)];

  return (
    <>
      <span>{beforeNodes}</span>
      <span className="mt-1.5 block rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300">
        {exampleNodes}
      </span>
    </>
  );
}

export function RichMarkdown({
  content,
  className = '',
  inline = false,
  onFigureClick,
}: RichMarkdownProps) {
  const processed = useMemo(
    () => preprocessFigureLinks(content || '', !!onFigureClick),
    [content, onFigureClick]
  );

  if (!processed) return null;

  return (
    <div
      className={`rich-markdown ${inline ? 'inline-markdown' : 'space-y-2.5'} ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
        components={{
          p: ({ children }) =>
            inline ? (
              <span className="inline">{children}</span>
            ) : (
              <p className="leading-relaxed text-slate-700 dark:text-slate-300">{children}</p>
            ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700 dark:text-slate-300">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 text-slate-700 dark:text-slate-300">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed pl-0.5">
              {renderWithExampleSplit(children, !inline)}
            </li>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic text-slate-800 dark:text-slate-200">{children}</em>
          ),
          table: ({ children }) => (
            <div className="my-3 w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-100/90 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-semibold">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-slate-200 dark:border-slate-700 px-3 py-2.5 whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-slate-100 dark:border-slate-800 px-3 py-2 text-slate-700 dark:text-slate-300 align-top">
              {children}
            </td>
          ),
          a: ({ href, children }) => {
            if (href?.startsWith('#fig-') && onFigureClick) {
              const figNum = `Figure ${href.replace('#fig-', '')}`;
              return (
                <button
                  type="button"
                  data-fig-pill={figNum}
                  onClick={() => onFigureClick(figNum)}
                  className="inline-flex items-center gap-1 mx-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors align-baseline"
                >
                  <ImageIcon className="h-3 w-3" />
                  {children}
                </button>
              );
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 dark:text-indigo-400 underline"
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt }) => {
            if (typeof src !== 'string' || !src) return null;
            return (
              <RemoteSvgOcclusion
                src={src}
                alt={typeof alt === 'string' ? alt : undefined}
                className="w-full max-h-96 object-contain mx-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2 my-3"
              />
            );
          },
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}
