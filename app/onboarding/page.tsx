'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Dna,
  FlaskConical,
  Atom,
  Sparkles,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { createClient } from '@/lib/supabase/client';
import { useStore } from '@/lib/store';
import type { StudentClass, SubjectId, TargetYear } from '@/types/neet';

const STAGE_OPTIONS: {
  id: StudentClass;
  title: string;
  subtitle: string;
  defaultYear: TargetYear;
  defaultDate: string;
}[] = [
  {
    id: 'Class 11',
    title: 'Class 11',
    subtitle: 'Starting early • Strong foundation',
    defaultYear: 'NEET 2028',
    defaultDate: '2028-05-07',
  },
  {
    id: 'Class 12',
    title: 'Class 12',
    subtitle: 'Board + NEET integrated prep',
    defaultYear: 'NEET 2027',
    defaultDate: '2027-05-02',
  },
  {
    id: 'Dropper',
    title: 'Dropper / Repeater',
    subtitle: 'Full focus • Rank booster mode',
    defaultYear: 'NEET 2027',
    defaultDate: '2027-05-02',
  },
];

const SCORE_PRESETS = [
  { value: '600+', numeric: 600, label: '600+', tag: 'Govt. MBBS' },
  { value: '650+', numeric: 650, label: '650+', tag: 'Top State GMC' },
  { value: '680+', numeric: 680, label: '680+', tag: 'AIIMS / Top 1%' },
];

const SUBJECT_CARDS: {
  id: SubjectId;
  label: string;
  marks: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    id: 'biology',
    label: 'Biology',
    marks: '360 Marks · 90 Qs',
    icon: Dna,
    activeClass: 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'chemistry',
    label: 'Chemistry',
    marks: '180 Marks · 45 Qs',
    icon: FlaskConical,
    activeClass: 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  },
  {
    id: 'physics',
    label: 'Physics',
    marks: '180 Marks · 45 Qs',
    icon: Atom,
    activeClass: 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { state, completeOnboarding, refreshFromSupabase } = useStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [studentClass, setStudentClass] = useState<StudentClass>(
    state.user?.studentClass ?? 'Class 12'
  );
  const [targetYear, setTargetYear] = useState<TargetYear>(state.user?.targetYear ?? 'NEET 2027');
  const [targetDate, setTargetDate] = useState<string>('2027-05-02');
  const [targetScore, setTargetScore] = useState<string>(state.user?.targetScore ?? '650+');
  const [sliderScore, setSliderScore] = useState<number>(650);
  const [focusSubject, setFocusSubject] = useState<SubjectId>(
    state.user?.focusSubject ?? 'biology'
  );
  const [submitting, setSubmitting] = useState(false);
  const [buildingPlan, setBuildingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectStage = (opt: (typeof STAGE_OPTIONS)[number]) => {
    setStudentClass(opt.id);
    setTargetYear(opt.defaultYear);
    setTargetDate(opt.defaultDate);
  };

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      if (supabase) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { error: dbErr } = await supabase
            .from('profiles')
            .update({
              student_class: studentClass,
              target_year: targetYear,
              target_score: targetScore,
              focus_subject: focusSubject,
              target_exam_date: targetDate,
              onboarding_completed: true,
              updated_at: new Date().toISOString(),
            })
            .eq('id', user.id);

          if (dbErr) {
            setError(dbErr.message);
            setSubmitting(false);
            return;
          }
          await refreshFromSupabase();
        }
      }

      completeOnboarding({
        studentClass,
        targetYear,
        targetScore,
        focusSubject,
      });

      setBuildingPlan(true);
      setTimeout(() => {
        router.push('/');
        router.refresh();
      }, 900);
    } catch {
      setError('Could not save preferences. Please try again.');
      setSubmitting(false);
    }
  };

  if (buildingPlan) {
    return (
      <AuthSplitShell
        badge="Personalizing Workspace"
        heading="Building your NEET study plan..."
        subheading={`Syncing ${studentClass} syllabus, ${targetYear} countdown, and ${targetScore} target.`}
      >
        <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Sparkles className="h-7 w-7 animate-pulse" />
          </div>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Preparing your personalized dashboard...
          </p>
        </div>
      </AuthSplitShell>
    );
  }

  return (
    <AuthSplitShell
      badge={`Step ${step} of 3`}
      heading={
        step === 1
          ? 'Which class are you currently in?'
          : step === 2
          ? 'What is your target NEET score?'
          : 'Which subject needs the most attention?'
      }
      subheading="Takes under 30 seconds — we tailor your default filters and countdown."
    >
      <div className="space-y-5">
        {/* Slim Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Step {step} of 3</span>
            <span>{Math.round((step / 3) * 100)}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Step 1: Academic Stage */}
        {step === 1 && (
          <div className="space-y-3">
            {STAGE_OPTIONS.map((opt) => {
              const active = studentClass === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectStage(opt)}
                  className={`w-full min-h-[68px] flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? 'border-indigo-600 bg-indigo-500/10 ring-1 ring-indigo-500/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {opt.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {opt.defaultYear}
                    </span>
                    {active && <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Step 2: Target Score */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2.5">
              {SCORE_PRESETS.map((p) => {
                const active = targetScore === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => {
                      setTargetScore(p.value);
                      setSliderScore(p.numeric);
                    }}
                    className={`min-h-[76px] flex flex-col items-center justify-center rounded-2xl border p-3 transition-all ${
                      active
                        ? 'border-indigo-600 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="text-base font-extrabold tabular-nums">{p.label}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {p.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Fine-tune Target Score
                </span>
                <span className="font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {targetScore} / 720
                </span>
              </div>
              <input
                type="range"
                min={500}
                max={720}
                step={5}
                value={sliderScore}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSliderScore(val);
                  setTargetScore(`${val}`);
                }}
                className="w-full accent-indigo-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                <span>500</span>
                <span>600</span>
                <span>680</span>
                <span>720</span>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Focus Subject */}
        {step === 3 && (
          <div className="space-y-3">
            {SUBJECT_CARDS.map((sub) => {
              const Icon = sub.icon;
              const active = focusSubject === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setFocusSubject(sub.id)}
                  className={`w-full min-h-[68px] flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? sub.activeClass
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/80 dark:bg-slate-800 flex items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold">{sub.label}</p>
                      <p className="text-xs opacity-75">{sub.marks}</p>
                    </div>
                  </div>
                  {active && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center gap-2.5 pt-2">
          {step > 1 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-12 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="flex-1 min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 text-sm font-semibold hover:opacity-90"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="flex-1 min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  Start Studying
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </AuthSplitShell>
  );
}
