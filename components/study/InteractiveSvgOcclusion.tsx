'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react';

export interface InteractiveSvgOcclusionProps {
  svgContent?: string;
  title?: string;
  diagramId?: string;
  children?: React.ReactNode;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function sanitizeSvg(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

function isMaskableTextElement(el: SVGTextElement): boolean {
  if (el.closest('[data-occlusion-mask="true"]')) return false;
  const text = (el.textContent || '').trim();
  if (text.length <= 1) return false;

  // Skip main diagram titles at the top if font-size >= 18
  const attrSize = parseFloat(el.getAttribute('font-size') || '0');
  let computedSize = attrSize;
  if (!computedSize && typeof window !== 'undefined') {
    computedSize = parseFloat(window.getComputedStyle(el).fontSize || '12');
  }
  if (computedSize >= 18) return false;

  try {
    const bbox = el.getBBox();
    if (bbox.width <= 0 || bbox.height <= 0) return false;
  } catch {
    return false;
  }

  return true;
}

export default function InteractiveSvgOcclusion({
  svgContent,
  title,
  diagramId,
  children,
}: InteractiveSvgOcclusionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fullscreenContainerRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<'study' | 'occlusion'>('study');
  const [revealedIds, setRevealedIds] = useState<number[]>([]);
  const [totalLabels, setTotalLabels] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const sanitizedSvg = useMemo(
    () => (svgContent ? sanitizeSvg(svgContent) : ''),
    [svgContent]
  );

  // Reset revealed state if diagram changes
  useEffect(() => {
    setRevealedIds([]);
  }, [diagramId, sanitizedSvg]);

  // Apply or clear SVG text occlusion masks
  useEffect(() => {
    const applyMasks = (root: HTMLDivElement | null) => {
      if (!root) return;
      const svg = root.querySelector('svg');
      if (!svg) return;

      // Ensure responsive viewBox preservation on mobile (360px+)
      if (!svg.getAttribute('viewBox')) {
        const w = parseFloat(svg.getAttribute('width') || '0');
        const h = parseFloat(svg.getAttribute('height') || '0');
        if (w > 0 && h > 0) {
          svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        }
      }
      svg.style.width = '100%';
      svg.style.height = 'auto';
      svg.style.maxWidth = '100%';
      svg.style.display = 'block';

      // Clean previous masks
      svg.querySelectorAll('[data-occlusion-mask="true"]').forEach((n) => n.remove());

      const allTexts = Array.from(svg.querySelectorAll('text')) as SVGTextElement[];
      const maskableTexts = allTexts.filter(isMaskableTextElement);

      // Restore opacity on all non-maskable or when switching to study mode
      allTexts.forEach((t) => {
        t.style.opacity = '';
      });

      setTotalLabels((prev) => (prev === maskableTexts.length ? prev : maskableTexts.length));

      if (mode !== 'occlusion') return;

      const revealedSet = new Set(revealedIds);

      maskableTexts.forEach((textEl, idx) => {
        const parent = textEl.parentNode;
        if (!parent) return;

        let bbox: DOMRect;
        try {
          bbox = textEl.getBBox();
        } catch {
          return;
        }

        const isRevealed = revealedSet.has(idx);
        textEl.style.opacity = isRevealed ? '1' : '0';

        const maskGroup = document.createElementNS(SVG_NS, 'g');
        maskGroup.setAttribute('data-occlusion-mask', 'true');
        maskGroup.setAttribute('data-label-idx', String(idx));
        maskGroup.setAttribute('role', 'button');
        maskGroup.setAttribute('tabindex', '0');
        maskGroup.setAttribute(
          'aria-label',
          isRevealed ? 'Hide diagram label' : 'Reveal hidden diagram label'
        );
        maskGroup.style.cursor = 'pointer';

        const transformAttr = textEl.getAttribute('transform');
        if (transformAttr) {
          maskGroup.setAttribute('transform', transformAttr);
        }

        const padX = 5;
        const padY = 2.5;
        const rectWidth = Math.max(bbox.width + padX * 2, 26);
        const rectHeight = Math.max(bbox.height + padY * 2, 16);
        const rectX = bbox.x - (rectWidth - bbox.width) / 2;
        const rectY = bbox.y - (rectHeight - bbox.height) / 2;

        const rect = document.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', String(rectX));
        rect.setAttribute('y', String(rectY));
        rect.setAttribute('width', String(rectWidth));
        rect.setAttribute('height', String(rectHeight));
        rect.setAttribute('rx', '5');
        rect.setAttribute('ry', '5');

        if (isRevealed) {
          rect.setAttribute('fill', 'rgba(16, 185, 129, 0.12)');
          rect.setAttribute('stroke', '#10b981');
          rect.setAttribute('stroke-width', '1.2');
          rect.setAttribute('stroke-dasharray', '3 2');
          maskGroup.appendChild(rect);
        } else {
          rect.setAttribute('fill', '#fef3c7');
          rect.setAttribute('stroke', '#d97706');
          rect.setAttribute('stroke-width', '1.3');
          maskGroup.appendChild(rect);

          const badge = document.createElementNS(SVG_NS, 'text');
          badge.setAttribute('x', String(rectX + rectWidth / 2));
          badge.setAttribute('y', String(rectY + rectHeight / 2));
          badge.setAttribute('text-anchor', 'middle');
          badge.setAttribute('dominant-baseline', 'central');
          badge.setAttribute('fill', '#b45309');
          badge.setAttribute('font-size', String(Math.min(12, Math.max(9, bbox.height * 0.75))));
          badge.setAttribute('font-weight', '700');
          badge.setAttribute('font-family', 'system-ui, -apple-system, sans-serif');
          badge.style.pointerEvents = 'none';
          badge.textContent = '?';
          maskGroup.appendChild(badge);
        }

        const toggle = (e: Event) => {
          e.stopPropagation();
          setRevealedIds((prev) =>
            prev.includes(idx) ? prev.filter((id) => id !== idx) : [...prev, idx]
          );
        };

        maskGroup.addEventListener('click', toggle);
        maskGroup.addEventListener('keydown', (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle(e);
          }
        });

        // Insert right after the text element inside the same parent coordinate group
        if (textEl.nextSibling) {
          parent.insertBefore(maskGroup, textEl.nextSibling);
        } else {
          parent.appendChild(maskGroup);
        }
      });
    };

    applyMasks(isFullscreen ? fullscreenContainerRef.current : containerRef.current);
  }, [mode, revealedIds, sanitizedSvg, children, isFullscreen]);

  const handleRevealAll = () => {
    setRevealedIds(Array.from({ length: totalLabels }, (_, i) => i));
  };

  const handleHideAll = () => {
    setRevealedIds([]);
  };

  const allRevealed = mode === 'occlusion' && totalLabels > 0 && revealedIds.length === totalLabels;

  const renderToolbar = (inFullscreen: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-200/80 dark:border-slate-300/60">
      {/* Left: Mode Toggle */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
          <button
            type="button"
            onClick={() => setMode('study')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              mode === 'study'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Study Mode
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('occlusion');
              setRevealedIds([]);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              mode === 'occlusion'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            Occlusion Recall
          </button>
        </div>

        {mode === 'occlusion' && totalLabels > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Revealed: {revealedIds.length} / {totalLabels}
            </span>
            <button
              type="button"
              onClick={handleRevealAll}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
            >
              <Eye className="w-3 h-3" />
              Reveal All
            </button>
            <button
              type="button"
              onClick={handleHideAll}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Hide All
            </button>
          </div>
        )}
      </div>

      {/* Right: Zoom & Fullscreen */}
      <div className="flex items-center gap-1 ml-auto">
        {title && (
          <span className="hidden md:inline-block text-[11px] font-medium text-slate-500 mr-1.5 max-w-[180px] truncate">
            {title}
          </span>
        )}
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))))}
          aria-label="Zoom out"
          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-semibold text-slate-600 w-9 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
          aria-label="Zoom in"
          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setIsFullscreen(!inFullscreen)}
          aria-label={inFullscreen ? 'Exit fullscreen' : 'Fullscreen diagram'}
          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors"
        >
          {inFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );

  const renderSvgCanvas = (refObj: React.RefObject<HTMLDivElement | null>, maxHeightClass: string) => (
    <div
      className={`w-full overflow-auto py-1 ${maxHeightClass}`}
      style={{ touchAction: 'pan-x pan-y pinch-zoom' }}
    >
      <div
        ref={refObj}
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: 'top center',
        }}
        className="transition-transform duration-150 w-full"
      >
        {sanitizedSvg ? (
          <div
            className="w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-w-full [&>svg]:mx-auto"
            dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
          />
        ) : (
          <div className="w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-w-full [&>svg]:mx-auto">
            {children}
          </div>
        )}
      </div>
    </div>
  );

  const renderStatusFooter = () => {
    if (mode !== 'occlusion') return null;
    if (totalLabels === 0) {
      return (
        <div className="mt-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs">
          No maskable text labels detected in this diagram.
        </div>
      );
    }
    if (allRevealed) {
      return (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            All labels reviewed! Reset to test yourself again.
          </span>
          <button
            type="button"
            onClick={handleHideAll}
            className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 transition-colors"
          >
            Reset Labels
          </button>
        </div>
      );
    }
    return (
      <p className="mt-2 text-[11px] text-slate-500">
        Tap any <span className="inline-block px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">?</span> pill on the diagram to reveal or hide its label.
      </p>
    );
  };

  return (
    <>
      <div className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-50 p-2.5 sm:p-3.5 shadow-sm">
        {renderToolbar(false)}
        {!isFullscreen && renderSvgCanvas(containerRef, 'max-h-[460px]')}
        {renderStatusFooter()}
      </div>

      {isFullscreen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Diagram Viewer'}
        >
          <div className="w-full max-w-5xl max-h-[94vh] flex flex-col rounded-2xl bg-white p-3 sm:p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {title || 'Interactive Diagram Recall'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                aria-label="Close fullscreen"
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderToolbar(true)}
            <div className="flex-1 min-h-0 overflow-auto">
              {renderSvgCanvas(fullscreenContainerRef, 'max-h-[72vh]')}
            </div>
            {renderStatusFooter()}
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Fetches a remote .svg URL and renders it inside InteractiveSvgOcclusion,
 * falling back gracefully to a standard <img> for non-SVG URLs or fetch failures.
 */
export function RemoteSvgOcclusion({
  src,
  alt,
  className = 'w-full max-h-80 object-contain mx-auto rounded-lg',
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  const [svgText, setSvgText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const isSvgUrl = useMemo(() => {
    const clean = src.split('?')[0].split('#')[0].toLowerCase();
    return clean.endsWith('.svg');
  }, [src]);

  useEffect(() => {
    if (!isSvgUrl) return;
    let cancelled = false;
    setFailed(false);

    fetch(src)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        if (text.includes('<svg')) {
          setSvgText(text);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [src, isSvgUrl]);

  if (!isSvgUrl || failed || !svgText) {
    return <img src={src} alt={alt ?? 'Diagram'} className={className} />;
  }

  return (
    <div className="my-3 not-prose">
      <InteractiveSvgOcclusion svgContent={svgText} title={alt} diagramId={src} />
    </div>
  );
}
