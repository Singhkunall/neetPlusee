'use client';

import React, { useState } from 'react';
import { ArrowLeft, Clock, FileCheck2, Maximize2, ShieldAlert } from 'lucide-react';

interface NtaInstructionsScreenProps {
  title: string;
  totalQuestions: number;
  durationSeconds: number;
  proctored: boolean;
  onBegin: () => Promise<void> | void;
  onCancel?: () => void;
}

export function NtaInstructionsScreen({
  title,
  totalQuestions,
  durationSeconds,
  proctored,
  onBegin,
  onCancel,
}: NtaInstructionsScreenProps) {
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);

  const durationMins = Math.max(1, Math.round(durationSeconds / 60));
  const maxMarks = totalQuestions * 4;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#F8FAFC] dark:bg-[#0B0F19] p-4 sm:p-6 flex items-center justify-center">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden my-auto">
        {/* Top Bar */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                NTA CBT General Instructions
              </p>
              <h1 className="text-base sm:text-lg font-bold truncate">{title}</h1>
            </div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
        </div>

        <div className="p-6 space-y-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          {/* Exam Summary */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Questions</p>
              <p className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {totalQuestions}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Max Marks (+4 / -1)</p>
              <p className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {maxMarks}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
                <Clock className="h-3 w-3" /> Duration
              </p>
              <p className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {durationMins} mins
              </p>
            </div>
          </div>

          {/* 5-Color Symbol Legend */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Question Palette Symbols
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-6 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span>You have not visited the question yet.</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-6 rounded-md bg-rose-500 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span>You have not answered the question.</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-6 rounded-md bg-emerald-500 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  3
                </span>
                <span>You have answered the question.</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-6 rounded-md bg-purple-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  4
                </span>
                <span>You have NOT answered, but marked for review.</span>
              </div>
              <div className="sm:col-span-2 flex items-center gap-2.5">
                <span className="relative h-6 w-6 rounded-md bg-purple-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  5
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border border-white dark:border-slate-900" />
                </span>
                <span>
                  Answered &amp; Marked for Review — <strong>will be considered for evaluation</strong>.
                </span>
              </div>
            </div>
          </div>

          {/* Proctoring Notice */}
          {proctored && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Proctored Exam Rules (Tier 1 Browser Lockdown):</p>
                <p>
                  Fullscreen mode is mandatory. Do not switch tabs, minimize, or use copy/paste or developer shortcuts.{' '}
                  <strong>3 violations = Immediate Auto-Submit &amp; Leaderboard disqualification.</strong>
                </p>
              </div>
            </div>
          )}

          {/* Mandatory Agreement */}
          <label className="flex items-start gap-2.5 cursor-pointer select-none rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 text-xs">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span className="font-medium text-slate-800 dark:text-slate-200">
              I have read and understood all instructions. All computer hardware allotted to me is in proper working condition, and I agree to abide by the exam integrity rules.
            </span>
          </label>

          {/* Action */}
          <button
            type="button"
            disabled={!agreed || starting}
            onClick={async () => {
              setStarting(true);
              try {
                await onBegin();
              } finally {
                setStarting(false);
              }
            }}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white px-6 py-2.5 text-sm font-bold transition-colors"
          >
            {proctored && <Maximize2 className="h-4 w-4" />}
            {starting ? 'Starting Exam...' : 'I am ready to begin'}
          </button>
        </div>
      </div>
    </div>
  );
}
