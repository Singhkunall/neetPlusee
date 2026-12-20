'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type ViolationType =
  | 'tab_switch'
  | 'window_blur'
  | 'fullscreen_exit'
  | 'copy_attempt'
  | 'devtools_shortcut';

export interface ProctorViolation {
  type: ViolationType;
  timestamp: string;
  detail: string;
}

interface UseExamProctorOptions {
  enabled: boolean;
  maxViolations?: number;
  onViolation?: (violation: ProctorViolation, nextCount: number) => void;
  onMaxViolations?: (reason: 'max_proctor_violations', logs: ProctorViolation[]) => void;
}

export function useExamProctor({
  enabled,
  maxViolations = 3,
  onViolation,
  onMaxViolations,
}: UseExamProctorOptions) {
  const [violations, setViolations] = useState<ProctorViolation[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const violationsRef = useRef<ProctorViolation[]>([]);
  const lastViolationAtRef = useRef<number>(0);
  const wasFullscreenRef = useRef<boolean>(false);
  const maxTriggeredRef = useRef<boolean>(false);

  const onViolationRef = useRef(onViolation);
  const onMaxViolationsRef = useRef(onMaxViolations);
  useEffect(() => {
    onViolationRef.current = onViolation;
    onMaxViolationsRef.current = onMaxViolations;
  }, [onViolation, onMaxViolations]);

  const enterFullscreen = useCallback(async (): Promise<boolean> => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        await el.requestFullscreen();
      }
      wasFullscreenRef.current = true;
      setIsFullscreen(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  const recordViolation = useCallback(
    (type: ViolationType, detail: string) => {
      if (!enabled || maxTriggeredRef.current) return;

      const now = Date.now();
      // 1.5s debounce so a single Alt-Tab doesn't double-count blur + visibilitychange
      if (now - lastViolationAtRef.current < 1500) return;
      lastViolationAtRef.current = now;

      const entry: ProctorViolation = {
        type,
        timestamp: new Date(now).toISOString(),
        detail,
      };
      const next = [...violationsRef.current, entry];
      violationsRef.current = next;
      setViolations(next);

      onViolationRef.current?.(entry, next.length);

      if (next.length >= maxViolations) {
        maxTriggeredRef.current = true;
        onMaxViolationsRef.current?.('max_proctor_violations', next);
      }
    },
    [enabled, maxViolations]
  );

  useEffect(() => {
    if (!enabled) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        recordViolation('tab_switch', 'Switched browser tab or minimized window.');
      }
    };

    const handleBlur = () => {
      recordViolation('window_blur', 'Exam window lost focus (split-screen or another app).');
    };

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) {
        wasFullscreenRef.current = true;
      } else if (wasFullscreenRef.current) {
        recordViolation('fullscreen_exit', 'Exited fullscreen mode during exam.');
      }
    };

    const handleClipboardOrContext = (e: Event) => {
      e.preventDefault();
      recordViolation('copy_attempt', `Blocked ${e.type} action during proctored exam.`);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const isDevTools =
        e.key === 'F12' ||
        (mod && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        (mod && key === 'u');
      const isCopyPaste = mod && ['c', 'v', 'x'].includes(key);

      if (isDevTools) {
        e.preventDefault();
        recordViolation('devtools_shortcut', `Blocked developer shortcut (${e.key}).`);
      } else if (isCopyPaste) {
        e.preventDefault();
        recordViolation('copy_attempt', `Blocked clipboard shortcut (${key.toUpperCase()}).`);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('contextmenu', handleClipboardOrContext);
    document.addEventListener('copy', handleClipboardOrContext);
    document.addEventListener('cut', handleClipboardOrContext);
    document.addEventListener('paste', handleClipboardOrContext);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('contextmenu', handleClipboardOrContext);
      document.removeEventListener('copy', handleClipboardOrContext);
      document.removeEventListener('cut', handleClipboardOrContext);
      document.removeEventListener('paste', handleClipboardOrContext);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [enabled, recordViolation]);

  return {
    violationCount: violations.length,
    violations,
    isFullscreen,
    enterFullscreen,
  };
}
