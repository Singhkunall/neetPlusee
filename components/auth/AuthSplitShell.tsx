'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen, BookmarkX, ClipboardCheck, GraduationCap, Moon, Sun } from 'lucide-react';
import { useStore } from '@/lib/store';

export function GoogleIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const VALUE_PILLARS = [
  {
    icon: BookOpen,
    title: '100% NCERT Line-by-Line Notes',
    desc: 'Every NCERT paragraph, exception, table, and labelled diagram with KaTeX & mhchem precision.',
    accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/20',
  },
  {
    icon: ClipboardCheck,
    title: 'Authentic +4 / -1 NTA CBT Mocks',
    desc: 'Timed 180-question full-length mocks and chapter quizzes with instant rank-style analytics.',
    accent: 'text-indigo-300 bg-indigo-500/15 border-indigo-400/20',
  },
  {
    icon: BookmarkX,
    title: 'Auto Mistake Notebook',
    desc: 'Wrong answers from PYQs and practice sets are auto-saved until you master them twice in a row.',
    accent: 'text-amber-300 bg-amber-500/15 border-amber-400/20',
  },
];

export function AuthSplitShell({
  children,
  badge,
  heading,
  subheading,
}: {
  children: React.ReactNode;
  badge: string;
  heading: string;
  subheading: string;
}) {
  const { state, toggleTheme } = useStore();

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-[#FAFAFA] dark:bg-[#0F172A] overflow-x-hidden">
      {/* Left Brand Panel (Desktop & Tablet) */}
      <aside className="hidden md:flex flex-col justify-between p-8 lg:p-12 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white text-slate-900 flex items-center justify-center shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-base block leading-none">NEETPulse</span>
              <span className="text-[11px] text-indigo-200/80">UG Preparation Studio</span>
            </div>
          </Link>
        </div>

        <div className="relative z-10 space-y-6 my-8">
          <div className="space-y-3">
            <span className="inline-block rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
              NMC / NTA Aligned • Class 11 & 12
            </span>
            <h2 className="text-2xl lg:text-3xl font-bold tracking-tight leading-tight">
              Built for focused, distraction-free NEET mastery.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              Physics, Chemistry, and Biology in one fast workspace designed for 4+ hour deep study sessions.
            </p>
          </div>

          <div className="space-y-3">
            {VALUE_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs"
                >
                  <div className={`p-2 rounded-xl border shrink-0 ${item.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span>720 Marks • 180 Compulsory MCQs</span>
          <span>Biology 50% • Chem 25% • Physics 25%</span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col min-h-screen px-5 py-6 sm:px-8 lg:px-12">
        {/* Compact Top Bar (Mobile Brand + Theme Toggle) */}
        <div className="flex items-center justify-between md:justify-end">
          <Link href="/" className="inline-flex items-center gap-2 md:hidden">
            <div className="h-8 w-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-bold tracking-tight text-sm text-slate-900 dark:text-slate-100">
              NEETPulse
            </span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle theme"
          >
            {state.theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>

        {/* Centered Form Container */}
        <div className="flex-1 flex items-center justify-center py-8">
          <div className="w-full max-w-md space-y-6">
            <div>
              <span className="inline-block rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-3 py-1 text-[11px] font-semibold">
                {badge}
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {heading}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subheading}</p>
            </div>

            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
