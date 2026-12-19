'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Atom, Dna, FlaskConical } from 'lucide-react';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { useStore } from '@/lib/store';
import type { StudentClass, SubjectId, TargetScore, TargetYear } from '@/types/neet';

const CLASS_OPTIONS: StudentClass[] = ['Class 11', 'Class 12', 'Dropper'];
const YEAR_OPTIONS: TargetYear[] = ['NEET 2027', 'NEET 2028', 'NEET 2029'];
const SCORE_OPTIONS: TargetScore[] = ['600+', '650+', '700+'];
const SUBJECT_OPTIONS: {
  id: SubjectId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    id: 'biology',
    label: 'Biology',
    icon: Dna,
    activeClass: 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'chemistry',
    label: 'Chemistry',
    icon: FlaskConical,
    activeClass: 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
  },
  {
    id: 'physics',
    label: 'Physics',
    icon: Atom,
    activeClass: 'border-blue-500 bg-blue-500/12 text-blue-700 dark:text-blue-300',
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { state, completeOnboarding } = useStore();

  const [studentClass, setStudentClass] = useState<StudentClass>(
    state.user?.studentClass ?? 'Class 11'
  );
  const [targetYear, setTargetYear] = useState<TargetYear>(
    state.user?.targetYear ?? 'NEET 2027'
  );
  const [targetScore, setTargetScore] = useState<TargetScore>(
    state.user?.targetScore ?? '650+'
  );
  const [focusSubject, setFocusSubject] = useState<SubjectId>(
    state.user?.focusSubject ?? 'biology'
  );
  const [saving, setSaving] = useState(false);

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await completeOnboarding({
        studentClass,
        targetYear,
        targetScore,
        focusSubject,
      });
      router.push('/');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthSplitShell
      badge="Step 1 of 1 • Personalize"
      heading="Set up your NEET study profile"
      subheading="We will auto-sync your exam countdown and default syllabus filters."
    >
      <form onSubmit={handleFinish} className="space-y-5">
        {/* 1. Current Class */}
        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            I am currently in
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {CLASS_OPTIONS.map((opt) => {
              const active = studentClass === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStudentClass(opt)}
                  className={`min-h-12 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Target Exam */}
        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Target Exam
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {YEAR_OPTIONS.map((opt) => {
              const active = targetYear === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTargetYear(opt)}
                  className={`min-h-12 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Target Score */}
        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Target Score (out of 720)
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {SCORE_OPTIONS.map((opt) => {
              const active = targetScore === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTargetScore(opt)}
                  className={`min-h-12 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Subject to improve first */}
        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Subject I want to improve first
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {SUBJECT_OPTIONS.map((sub) => {
              const Icon = sub.icon;
              const active = focusSubject === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setFocusSubject(sub.id)}
                  className={`min-h-12 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                    active
                      ? sub.activeClass
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-3 text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        >
          {saving ? 'Saving Profile...' : 'Start My Preparation'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </AuthSplitShell>
  );
}
