'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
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
  zenMode: boolean;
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
  }) => void;
  signOut: () => void;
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
  recordQuizAttempt: (attempt: QuizAttempt, perChapterStats?: Record<string, { correct: number; total: number }>) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<UserProgressState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  const toggleZenMode = useCallback(() => {
    setZenMode((prev) => !prev);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserProgressState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          user: parsed.user ?? null,
          mistakes: parsed.mistakes ?? {},
          completedChapters: parsed.completedChapters ?? [],
          revisedChapters: parsed.revisedChapters ?? [],
          bookmarkedSections: parsed.bookmarkedSections ?? [],
          quizHistory: parsed.quizHistory ?? [],
          chapterAccuracy: parsed.chapterAccuracy ?? {},
        }));
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
    setState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  }, []);

  const setTargetExamDate = useCallback((date: string) => {
    setState((prev) => ({ ...prev, targetExamDate: date }));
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
    (params: {
      studentClass: StudentClass;
      targetYear: TargetYear;
      targetScore: TargetScore;
      focusSubject: SubjectId;
    }) => {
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
          targetExamDate: TARGET_YEAR_DATES[params.targetYear],
          user: {
            ...baseUser,
            ...params,
            isAuthenticated: true,
          },
        };
      });
    },
    []
  );

  const signOut = useCallback(() => {
    setState((prev) => ({
      ...prev,
      user: prev.user ? { ...prev.user, isAuthenticated: false } : null,
    }));
  }, []);

  const toggleChapterComplete = useCallback((chapterId: string) => {
    setState((prev) => {
      const exists = prev.completedChapters.includes(chapterId);
      return {
        ...prev,
        completedChapters: exists
          ? prev.completedChapters.filter((id) => id !== chapterId)
          : [...prev.completedChapters, chapterId],
      };
    });
  }, []);

  const toggleChapterRevised = useCallback((chapterId: string) => {
    setState((prev) => {
      const exists = prev.revisedChapters.includes(chapterId);
      return {
        ...prev,
        revisedChapters: exists
          ? prev.revisedChapters.filter((id) => id !== chapterId)
          : [...prev.revisedChapters, chapterId],
      };
    });
  }, []);

  const toggleBookmarkSection = useCallback((chapterId: string, sectionId: string) => {
    const key = `${chapterId}:${sectionId}`;
    setState((prev) => {
      const exists = prev.bookmarkedSections.includes(key);
      return {
        ...prev,
        bookmarkedSections: exists
          ? prev.bookmarkedSections.filter((k) => k !== key)
          : [...prev.bookmarkedSections, key],
      };
    });
  }, []);

  const recordRecentActivity = useCallback((item: Omit<RecentActivityItem, 'updatedAt'>) => {
    setState((prev) => ({
      ...prev,
      recentActivity: {
        ...item,
        updatedAt: new Date().toISOString(),
      },
    }));
  }, []);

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
        return {
          ...prev,
          ...bumpStreak(prev, 1),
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
      if (isCorrect) {
        const newStreak = existing.correctStreak + 1;
        if (newStreak >= 2) {
          const nextMistakes = { ...prev.mistakes };
          delete nextMistakes[questionId];
          return { ...prev, ...bumpStreak(prev, 1), mistakes: nextMistakes };
        }
        const prevInt = existing.intervalDays ?? 1;
        const nextInt = prevInt === 1 ? 3 : 7;
        return {
          ...prev,
          ...bumpStreak(prev, 1),
          mistakes: {
            ...prev.mistakes,
            [questionId]: {
              ...existing,
              correctStreak: newStreak,
              intervalDays: nextInt,
              nextReviewAt: addDaysIso(nextInt),
              lastAttemptedAt: new Date().toISOString(),
            },
          },
        };
      }
      return {
        ...prev,
        ...bumpStreak(prev, 1),
        mistakes: {
          ...prev.mistakes,
          [questionId]: {
            ...existing,
            wrongCount: existing.wrongCount + 1,
            correctStreak: 0,
            intervalDays: 1,
            nextReviewAt: todayIso(),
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
  }, []);

  const recordQuizAttempt = useCallback(
    (attempt: QuizAttempt, perChapterStats?: Record<string, { correct: number; total: number }>) => {
      setState((prev) => {
        const nextAcc = { ...prev.chapterAccuracy };
        if (perChapterStats) {
          for (const [chId, stats] of Object.entries(perChapterStats)) {
            const cur = nextAcc[chId] ?? { correct: 0, total: 0 };
            nextAcc[chId] = {
              correct: cur.correct + stats.correct,
              total: cur.total + stats.total,
            };
          }
        } else if (attempt.chapterId) {
          const cur = nextAcc[attempt.chapterId] ?? { correct: 0, total: 0 };
          nextAcc[attempt.chapterId] = {
            correct: cur.correct + attempt.correct,
            total: cur.total + attempt.totalQuestions,
          };
        }
        return {
          ...prev,
          ...bumpStreak(prev, attempt.correct + attempt.wrong),
          quizHistory: [attempt, ...prev.quizHistory].slice(0, 50),
          chapterAccuracy: nextAcc,
        };
      });
    },
    []
  );

  return (
    <StoreContext.Provider
      value={{
        state,
        hydrated,
        zenMode,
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
