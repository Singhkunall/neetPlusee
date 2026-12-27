'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import type {
  MistakeEntry,
  NEETQuestion,
  QuizAttempt,
  RecentActivityItem,
  StudentClass,
  SubjectId,
  SubPartId,
  TargetScore,
  TargetYear,
  UserProfile,
  UserProgressState,
} from '@/types/neet';

const STORAGE_KEY = 'neet_ug_prep_state_v1';
const THEME_KEY = 'neetpulse_theme_v1';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function bumpStreak(prev: UserProgressState, questionsDelta = 0): Partial<UserProgressState> {
  const today = todayIso();
  const yesterday = addDaysIso(-1);
  if (prev.lastActiveDate === today) {
    return {
      studyStreak: Math.max(1, prev.studyStreak ?? 1),
      lastActiveDate: today,
      todayQuestionsSolved: (prev.todayQuestionsSolved ?? 0) + questionsDelta,
    };
  }
  const nextStreak = prev.lastActiveDate === yesterday ? (prev.studyStreak ?? 0) + 1 : 1;
  return {
    studyStreak: nextStreak,
    lastActiveDate: today,
    todayQuestionsSolved: questionsDelta,
  };
}

const TARGET_YEAR_DATES: Record<TargetYear, string> = {
  'NEET 2027': '2027-05-02',
  'NEET 2028': '2028-05-07',
  'NEET 2029': '2029-05-06',
};

const DEFAULT_STATE: UserProgressState = {
  theme: 'light',
  targetExamDate: '2027-05-02',
  user: null,
  studyStreak: 0,
  lastActiveDate: undefined,
  todayQuestionsSolved: 0,
  completedChapters: [],
  revisedChapters: [],
  bookmarkedSections: [],
  mistakes: {},
  quizHistory: [],
  chapterAccuracy: {},
  recentActivity: null,
};

interface StoreContextValue {
  state: UserProgressState;
  hydrated: boolean;
  userId: string | null;
  zenMode: boolean;
  refreshFromSupabase: () => Promise<void>;
  toggleZenMode: () => void;
  toggleTheme: () => void;
  setTargetExamDate: (date: string) => void;
  registerUser: (params: { name: string; email: string; authProvider?: 'email' | 'google' }) => void;
  loginUser: (params: { email: string; name?: string; authProvider?: 'email' | 'google' }) => void;
  completeOnboarding: (params: {
    studentClass: StudentClass;
    targetYear: TargetYear;
    targetScore: TargetScore;
    focusSubject: SubjectId;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  toggleChapterComplete: (chapterId: string) => void;
  toggleChapterRevised: (chapterId: string) => void;
  toggleBookmarkSection: (chapterId: string, sectionId: string) => void;
  recordRecentActivity: (item: Omit<RecentActivityItem, 'updatedAt'>) => void;
  addMistake: (params: {
    question: NEETQuestion;
    subject: SubjectId;
    subPart: SubPartId;
    chapterId: string;
    chapterTitle: string;
    source: MistakeEntry['source'];
  }) => void;
  recordMistakeAttempt: (questionId: string, isCorrect: boolean) => void;
  removeMistake: (questionId: string) => void;
  recordQuizAttempt: (
    attempt: QuizAttempt,
    perChapterStats?: Record<string, { correct: number; total: number }>
  ) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<UserProgressState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [zenMode, setZenMode] = useState(false);
  const userIdRef = useRef<string | null>(null);

  const toggleZenMode = useCallback(() => {
    setZenMode((prev) => !prev);
  }, []);

  const hydrateFromSupabase = useCallback(async (uid: string) => {
    const supabase = createClient();
    if (!supabase) return;

    const [profileRes, progressRes, attemptsRes, mistakesRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('user_chapter_progress').select('*').eq('user_id', uid),
      supabase
        .from('quiz_attempts')
        .select('*')
        .eq('user_id', uid)
        .not('submitted_at', 'is', null)
        .order('submitted_at', { ascending: false })
        .limit(50),
      supabase
        .from('mistake_notebook')
        .select('*')
        .eq('user_id', uid)
        .eq('is_mastered', false),
    ]);

    const p = profileRes.data;
    const progressRows = progressRes.data ?? [];
    const attemptRows = attemptsRes.data ?? [];
    const mistakeRows = mistakesRes.data ?? [];

    const completedChapters: string[] = [];
    const revisedChapters: string[] = [];
    const bookmarkedSections: string[] = [];
    const chapterAccuracy: Record<string, { correct: number; total: number }> = {};
    let recentActivity: RecentActivityItem | null = null;
    let latestVisited = '';

    for (const row of progressRows) {
      if (row.is_completed) completedChapters.push(row.chapter_id);
      if (row.is_revised) revisedChapters.push(row.chapter_id);
      for (const sec of row.bookmarked_sections ?? []) {
        bookmarkedSections.push(`${row.chapter_id}:${sec}`);
      }
      if ((row.accuracy_total ?? 0) > 0) {
        chapterAccuracy[row.chapter_id] = {
          correct: row.accuracy_correct ?? 0,
          total: row.accuracy_total ?? 0,
        };
      }
      if (row.last_visited_at && row.last_visited_at > latestVisited && row.last_tab) {
        latestVisited = row.last_visited_at;
        recentActivity = {
          chapterId: row.chapter_id,
          chapterTitle: row.chapter_id,
          subject: 'biology',
          subPart: 'botany',
          tab: row.last_tab,
          updatedAt: row.last_visited_at,
        };
      }
    }

    const mistakes: Record<string, MistakeEntry> = {};
    for (const m of mistakeRows) {
      mistakes[m.question_external_id] = {
        questionId: m.question_external_id,
        question: m.question_snapshot as NEETQuestion,
        subject: m.subject as SubjectId,
        subPart: m.sub_part as SubPartId,
        chapterId: m.chapter_id,
        chapterTitle: m.chapter_title,
        source: m.source,
        wrongCount: m.wrong_count,
        correctStreak: m.correct_streak,
        intervalDays: m.interval_days,
        nextReviewAt: m.next_review_at,
        lastAttemptedAt: m.last_attempted_at,
        lastErrorTag: m.last_error_tag ?? undefined,
      };
    }

    const quizHistory: QuizAttempt[] = attemptRows.map((a) => ({
      id: a.id,
      title: a.title,
      mode: a.mode,
      chapterId: a.chapter_id ?? undefined,
      subject: a.subject ?? undefined,
      score: a.score,
      maxScore: a.max_score,
      correct: a.correct,
      wrong: a.wrong,
      unattempted: a.unattempted,
      totalQuestions: a.total_questions,
      accuracy: a.accuracy,
      avgTimePerQuestionSec: a.avg_time_sec,
      subjectBreakdown: a.subject_breakdown ?? undefined,
      completedAt: a.completed_at,
    }));

    setState((prev) => ({
      ...prev,
      theme: (p?.theme_preference as 'light' | 'dark') ?? prev.theme,
      targetExamDate: p?.target_exam_date ?? prev.targetExamDate,
      studyStreak: p?.study_streak ?? 0,
      lastActiveDate: p?.last_active_date ?? undefined,
      todayQuestionsSolved: p?.today_questions_solved ?? 0,
      user: p
        ? {
            name: p.full_name,
            email: p.email,
            studentClass: p.student_class as StudentClass,
            targetYear: p.target_year as TargetYear,
            targetScore: p.target_score as TargetScore,
            focusSubject: p.focus_subject as SubjectId,
            role: (p.role as 'student' | 'admin') ?? 'student',
            planTier: (p.plan_tier as 'free' | 'pro' | 'ranker') ?? 'free',
            isAuthenticated: true,
            authProvider: 'email',
          }
        : prev.user,
      completedChapters,
      revisedChapters,
      bookmarkedSections,
      mistakes,
      quizHistory,
      chapterAccuracy,
      recentActivity: recentActivity ?? prev.recentActivity,
    }));
  }, []);

  const refreshFromSupabase = useCallback(async () => {
    const uid = userIdRef.current;
    if (uid) {
      await hydrateFromSupabase(uid);
    }
  }, [hydrateFromSupabase]);

  // Initial hydration (localStorage cache + Supabase session)
  useEffect(() => {
    try {
      const cachedTheme = localStorage.getItem(THEME_KEY);
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserProgressState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          theme:
            cachedTheme === 'dark' || cachedTheme === 'light'
              ? cachedTheme
              : parsed.theme ?? prev.theme,
          user: parsed.user ?? null,
          mistakes: parsed.mistakes ?? {},
          completedChapters: parsed.completedChapters ?? [],
          revisedChapters: parsed.revisedChapters ?? [],
          bookmarkedSections: parsed.bookmarkedSections ?? [],
          quizHistory: parsed.quizHistory ?? [],
          chapterAccuracy: parsed.chapterAccuracy ?? {},
        }));
      } else if (cachedTheme === 'dark' || cachedTheme === 'light') {
        setState((prev) => ({ ...prev, theme: cachedTheme }));
      }
    } catch {
      // Ignore malformed storage
    }

    const supabase = createClient();
    if (!supabase) {
      setHydrated(true);
      return;
    }

    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id ?? null;
      userIdRef.current = uid;
      setUserId(uid);
      if (uid) {
        hydrateFromSupabase(uid).finally(() => setHydrated(true));
      } else {
        setHydrated(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      userIdRef.current = uid;
      setUserId(uid);
      if (uid) {
        hydrateFromSupabase(uid);
      }
    });

    return () => subscription.unsubscribe();
  }, [hydrateFromSupabase]);

  // Keep theme synced to localStorage + DOM
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(THEME_KEY, state.theme);
      if (!userIdRef.current) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // Ignore storage quota errors
    }
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state, hydrated]);

  const toggleTheme = useCallback(() => {
    setState((prev) => {
      const nextTheme = prev.theme === 'light' ? 'dark' : 'light';
      const uid = userIdRef.current;
      const supabase = createClient();
      if (uid && supabase) {
        supabase
          .from('profiles')
          .update({ theme_preference: nextTheme, updated_at: new Date().toISOString() })
          .eq('id', uid)
          .then(() => {});
      }
      return { ...prev, theme: nextTheme };
    });
  }, []);

  const setTargetExamDate = useCallback((date: string) => {
    setState((prev) => ({ ...prev, targetExamDate: date }));
    const uid = userIdRef.current;
    const supabase = createClient();
    if (uid && supabase) {
      supabase
        .from('profiles')
        .update({ target_exam_date: date, updated_at: new Date().toISOString() })
        .eq('id', uid)
        .then(() => {});
    }
  }, []);

  const registerUser = useCallback(
    (params: { name: string; email: string; authProvider?: 'email' | 'google' }) => {
      const profile: UserProfile = {
        name: params.name.trim(),
        email: params.email.trim().toLowerCase(),
        studentClass: 'Class 11',
        targetYear: 'NEET 2027',
        targetScore: '650+',
        focusSubject: 'biology',
        isAuthenticated: true,
        authProvider: params.authProvider ?? 'email',
      };
      setState((prev) => ({ ...prev, user: profile }));
    },
    []
  );

  const loginUser = useCallback(
    (params: { email: string; name?: string; authProvider?: 'email' | 'google' }) => {
      const cleanEmail = params.email.trim().toLowerCase();
      setState((prev) => {
        const existing = prev.user;
        const derivedName =
          params.name?.trim() ||
          (existing?.email === cleanEmail ? existing.name : cleanEmail.split('@')[0] || 'NEET Aspirant');
        const profile: UserProfile = {
          name: derivedName,
          email: cleanEmail,
          studentClass: existing?.studentClass ?? 'Class 11',
          targetYear: existing?.targetYear ?? 'NEET 2027',
          targetScore: existing?.targetScore ?? '650+',
          focusSubject: existing?.focusSubject ?? 'biology',
          isAuthenticated: true,
          authProvider: params.authProvider ?? 'email',
        };
        return { ...prev, user: profile };
      });
    },
    []
  );

  const completeOnboarding = useCallback(
    async (params: {
      studentClass: StudentClass;
      targetYear: TargetYear;
      targetScore: TargetScore;
      focusSubject: SubjectId;
    }) => {
      const examDate = TARGET_YEAR_DATES[params.targetYear];
      setState((prev) => {
        const baseUser: UserProfile = prev.user ?? {
          name: 'NEET Aspirant',
          email: 'student@neetpulse.in',
          studentClass: params.studentClass,
          targetYear: params.targetYear,
          targetScore: params.targetScore,
          focusSubject: params.focusSubject,
          isAuthenticated: true,
        };
        return {
          ...prev,
          targetExamDate: examDate,
          user: {
            ...baseUser,
            ...params,
            isAuthenticated: true,
          },
        };
      });

      const uid = userIdRef.current;
      const supabase = createClient();
      if (uid && supabase) {
        await supabase
          .from('profiles')
          .update({
            student_class: params.studentClass,
            target_year: params.targetYear,
            target_score: params.targetScore,
            focus_subject: params.focusSubject,
            target_exam_date: examDate,
            updated_at: new Date().toISOString(),
          })
          .eq('id', uid);
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    userIdRef.current = null;
    setUserId(null);
    setState((prev) => ({
      ...DEFAULT_STATE,
      theme: prev.theme,
    }));
  }, []);

  const syncChapterProgress = useCallback(
    (
      chapterId: string,
      patch: Partial<{
        is_completed: boolean;
        is_revised: boolean;
        bookmarked_sections: string[];
        accuracy_correct: number;
        accuracy_total: number;
        last_tab: string;
        last_visited_at: string;
      }>
    ) => {
      const uid = userIdRef.current;
      const supabase = createClient();
      if (!uid || !supabase) return;
      supabase
        .from('user_chapter_progress')
        .upsert(
          {
            user_id: uid,
            chapter_id: chapterId,
            ...patch,
          },
          { onConflict: 'user_id,chapter_id' }
        )
        .then(() => {});
    },
    []
  );

  const toggleChapterComplete = useCallback(
    (chapterId: string) => {
      setState((prev) => {
        const exists = prev.completedChapters.includes(chapterId);
        const nextCompleted = exists
          ? prev.completedChapters.filter((id) => id !== chapterId)
          : [...prev.completedChapters, chapterId];
        syncChapterProgress(chapterId, { is_completed: !exists });
        return { ...prev, completedChapters: nextCompleted };
      });
    },
    [syncChapterProgress]
  );

  const toggleChapterRevised = useCallback(
    (chapterId: string) => {
      setState((prev) => {
        const exists = prev.revisedChapters.includes(chapterId);
        const nextRevised = exists
          ? prev.revisedChapters.filter((id) => id !== chapterId)
          : [...prev.revisedChapters, chapterId];
        syncChapterProgress(chapterId, { is_revised: !exists });
        return { ...prev, revisedChapters: nextRevised };
      });
    },
    [syncChapterProgress]
  );

  const toggleBookmarkSection = useCallback(
    (chapterId: string, sectionId: string) => {
      const key = `${chapterId}:${sectionId}`;
      setState((prev) => {
        const exists = prev.bookmarkedSections.includes(key);
        const nextAll = exists
          ? prev.bookmarkedSections.filter((k) => k !== key)
          : [...prev.bookmarkedSections, key];
        const chapterSecs = nextAll
          .filter((k) => k.startsWith(`${chapterId}:`))
          .map((k) => k.slice(chapterId.length + 1));
        syncChapterProgress(chapterId, { bookmarked_sections: chapterSecs });
        return { ...prev, bookmarkedSections: nextAll };
      });
    },
    [syncChapterProgress]
  );

  const recordRecentActivity = useCallback(
    (item: Omit<RecentActivityItem, 'updatedAt'>) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        recentActivity: { ...item, updatedAt: now },
      }));
      syncChapterProgress(item.chapterId, {
        last_tab: item.tab,
        last_visited_at: now,
      });
    },
    [syncChapterProgress]
  );

  const addMistake = useCallback(
    (params: {
      question: NEETQuestion;
      subject: SubjectId;
      subPart: SubPartId;
      chapterId: string;
      chapterTitle: string;
      source: MistakeEntry['source'];
    }) => {
      setState((prev) => {
        const existing = prev.mistakes[params.question.id];
        const streakPatch = bumpStreak(prev, 1);
        const entry: MistakeEntry = {
          questionId: params.question.id,
          question: params.question,
          subject: params.subject,
          subPart: params.subPart,
          chapterId: params.chapterId,
          chapterTitle: params.chapterTitle,
          source: params.source,
          wrongCount: existing ? existing.wrongCount + 1 : 1,
          correctStreak: 0,
          intervalDays: 1,
          nextReviewAt: todayIso(),
          lastAttemptedAt: new Date().toISOString(),
        };

        const uid = userIdRef.current;
        const supabase = createClient();
        if (uid && supabase) {
          supabase
            .from('mistake_notebook')
            .upsert(
              {
                user_id: uid,
                question_external_id: entry.questionId,
                chapter_id: entry.chapterId,
                chapter_title: entry.chapterTitle,
                subject: entry.subject,
                sub_part: entry.subPart,
                source: entry.source,
                wrong_count: entry.wrongCount,
                correct_streak: 0,
                interval_days: 1,
                next_review_at: entry.nextReviewAt,
                is_mastered: false,
                question_snapshot: entry.question,
                last_attempted_at: entry.lastAttemptedAt,
              },
              { onConflict: 'user_id,question_external_id' }
            )
            .then(() => {});
        }

        return {
          ...prev,
          ...streakPatch,
          mistakes: {
            ...prev.mistakes,
            [params.question.id]: entry,
          },
        };
      });
    },
    []
  );

  const recordMistakeAttempt = useCallback((questionId: string, isCorrect: boolean) => {
    setState((prev) => {
      const existing = prev.mistakes[questionId];
      if (!existing) return prev;
      const streakPatch = bumpStreak(prev, 1);
      const uid = userIdRef.current;
      const supabase = createClient();

      if (isCorrect) {
        const newStreak = existing.correctStreak + 1;
        if (newStreak >= 2) {
          const nextMistakes = { ...prev.mistakes };
          delete nextMistakes[questionId];
          if (uid && supabase) {
            supabase
              .from('mistake_notebook')
              .update({
                correct_streak: newStreak,
                is_mastered: true,
                last_attempted_at: new Date().toISOString(),
              })
              .eq('user_id', uid)
              .eq('question_external_id', questionId)
              .then(() => {});
          }
          return { ...prev, ...streakPatch, mistakes: nextMistakes };
        }
        const prevInt = existing.intervalDays ?? 1;
        const nextInt = prevInt === 1 ? 3 : 7;
        const nextReview = addDaysIso(nextInt);
        if (uid && supabase) {
          supabase
            .from('mistake_notebook')
            .update({
              correct_streak: newStreak,
              interval_days: nextInt,
              next_review_at: nextReview,
              last_attempted_at: new Date().toISOString(),
            })
            .eq('user_id', uid)
            .eq('question_external_id', questionId)
            .then(() => {});
        }
        return {
          ...prev,
          ...streakPatch,
          mistakes: {
            ...prev.mistakes,
            [questionId]: {
              ...existing,
              correctStreak: newStreak,
              intervalDays: nextInt,
              nextReviewAt: nextReview,
              lastAttemptedAt: new Date().toISOString(),
            },
          },
        };
      }

      const today = todayIso();
      if (uid && supabase) {
        supabase
          .from('mistake_notebook')
          .update({
            wrong_count: existing.wrongCount + 1,
            correct_streak: 0,
            interval_days: 1,
            next_review_at: today,
            last_attempted_at: new Date().toISOString(),
          })
          .eq('user_id', uid)
          .eq('question_external_id', questionId)
          .then(() => {});
      }
      return {
        ...prev,
        ...streakPatch,
        mistakes: {
          ...prev.mistakes,
          [questionId]: {
            ...existing,
            wrongCount: existing.wrongCount + 1,
            correctStreak: 0,
            intervalDays: 1,
            nextReviewAt: today,
            lastAttemptedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const removeMistake = useCallback((questionId: string) => {
    setState((prev) => {
      const next = { ...prev.mistakes };
      delete next[questionId];
      return { ...prev, mistakes: next };
    });
    const uid = userIdRef.current;
    const supabase = createClient();
    if (uid && supabase) {
      supabase
        .from('mistake_notebook')
        .update({ is_mastered: true })
        .eq('user_id', uid)
        .eq('question_external_id', questionId)
        .then(() => {});
    }
  }, []);

  const recordQuizAttempt = useCallback(
    (attempt: QuizAttempt, perChapterStats?: Record<string, { correct: number; total: number }>) => {
      setState((prev) => {
        const nextAcc = { ...prev.chapterAccuracy };
        const streakPatch = bumpStreak(prev, attempt.correct + attempt.wrong);

        if (perChapterStats) {
          for (const [chId, stats] of Object.entries(perChapterStats)) {
            const cur = nextAcc[chId] ?? { correct: 0, total: 0 };
            nextAcc[chId] = {
              correct: cur.correct + stats.correct,
              total: cur.total + stats.total,
            };
            syncChapterProgress(chId, {
              accuracy_correct: nextAcc[chId].correct,
              accuracy_total: nextAcc[chId].total,
            });
          }
        } else if (attempt.chapterId) {
          const cur = nextAcc[attempt.chapterId] ?? { correct: 0, total: 0 };
          nextAcc[attempt.chapterId] = {
            correct: cur.correct + attempt.correct,
            total: cur.total + attempt.totalQuestions,
          };
          syncChapterProgress(attempt.chapterId, {
            accuracy_correct: nextAcc[attempt.chapterId].correct,
            accuracy_total: nextAcc[attempt.chapterId].total,
          });
        }

        const uid = userIdRef.current;
        const supabase = createClient();
        if (uid && supabase) {
          supabase
            .from('quiz_attempts')
            .insert({
              user_id: uid,
              title: attempt.title,
              mode: attempt.mode,
              chapter_id: attempt.chapterId ?? null,
              subject: attempt.subject ?? null,
              score: attempt.score,
              max_score: attempt.maxScore,
              correct: attempt.correct,
              wrong: attempt.wrong,
              unattempted: attempt.unattempted,
              total_questions: attempt.totalQuestions,
              accuracy: attempt.accuracy,
              avg_time_sec: attempt.avgTimePerQuestionSec,
              subject_breakdown: attempt.subjectBreakdown ?? null,
              completed_at: attempt.completedAt,
            })
            .then(() => {});

          supabase
            .from('profiles')
            .update({
              study_streak: streakPatch.studyStreak,
              last_active_date: streakPatch.lastActiveDate,
              today_questions_solved: streakPatch.todayQuestionsSolved,
              updated_at: new Date().toISOString(),
            })
            .eq('id', uid)
            .then(() => {});
        }

        return {
          ...prev,
          ...streakPatch,
          quizHistory: [attempt, ...prev.quizHistory].slice(0, 50),
          chapterAccuracy: nextAcc,
        };
      });
    },
    [syncChapterProgress]
  );

  return (
    <StoreContext.Provider
      value={{
        state,
        hydrated,
        userId,
        zenMode,
        refreshFromSupabase,
        toggleZenMode,
        toggleTheme,
        setTargetExamDate,
        registerUser,
        loginUser,
        completeOnboarding,
        signOut,
        toggleChapterComplete,
        toggleChapterRevised,
        toggleBookmarkSection,
        recordRecentActivity,
        addMistake,
        recordMistakeAttempt,
        removeMistake,
        recordQuizAttempt,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within StoreProvider');
  }
  return ctx;
}
