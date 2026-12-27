export type ErrorTag =
  | 'silly_mistake'
  | 'conceptual_gap'
  | 'formula_forgotten'
  | 'misread_question'
  | 'time_pressure';

export const ERROR_TAG_META: Record<
  ErrorTag,
  { label: string; shortLabel: string; emoji: string; barColor: string; badgeClass: string }
> = {
  silly_mistake: {
    label: 'Silly / Calc',
    shortLabel: 'Silly / Calc',
    emoji: '⚡',
    barColor: 'bg-amber-500',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  misread_question: {
    label: 'Misread "NOT"',
    shortLabel: 'Misread',
    emoji: '👀',
    barColor: 'bg-sky-500',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  conceptual_gap: {
    label: 'Concept Gap',
    shortLabel: 'Concept Gap',
    emoji: '🧠',
    barColor: 'bg-rose-500',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  formula_forgotten: {
    label: 'Formula Forgotten',
    shortLabel: 'Formula',
    emoji: '📐',
    barColor: 'bg-purple-500',
    badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
  },
  time_pressure: {
    label: 'Time Pressure',
    shortLabel: 'Time Pressure',
    emoji: '⏱️',
    barColor: 'bg-orange-500',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  },
};

export interface AutopsyQuestionInput {
  id: string;
  selectedIndex: number | null | undefined;
  correctIndex: number | undefined;
  secondsSpent: number;
}

export interface ErrorAutopsyReport {
  actualScore: number;
  maxScore: number;
  potentialScore: number;
  recoverableMarks: number;
  rushedBlundersCount: number;
  rushedBlundersMarksLost: number;
  timeTrapsCount: number;
  timeTrapsMinutesWasted: number;
  negativeDrainMarks: number;
  tagBreakdown: Array<{
    tag: ErrorTag;
    count: number;
    marksLost: number;
    pct: number;
  }>;
  totalTaggedLostMarks: number;
  headline: string;
}

export function computeErrorAutopsy(
  actualScore: number,
  maxScore: number,
  questions: AutopsyQuestionInput[],
  errorTags: Record<string, ErrorTag>
): ErrorAutopsyReport {
  let rushedBlundersCount = 0;
  let timeTrapsCount = 0;
  let timeTrapsSec = 0;
  let negativeDrainMarks = 0;
  let recoverableCount = 0;

  const tagCounts: Record<ErrorTag, { count: number; marksLost: number }> = {
    silly_mistake: { count: 0, marksLost: 0 },
    misread_question: { count: 0, marksLost: 0 },
    conceptual_gap: { count: 0, marksLost: 0 },
    formula_forgotten: { count: 0, marksLost: 0 },
    time_pressure: { count: 0, marksLost: 0 },
  };

  for (const q of questions) {
    const isSkipped = q.selectedIndex === null || q.selectedIndex === undefined;
    const isWrong = !isSkipped && q.correctIndex !== undefined && q.selectedIndex !== q.correctIndex;
    if (!isWrong && !isSkipped) continue;

    const marksLostForQ = isWrong ? 5 : 4;
    if (isWrong) negativeDrainMarks += 1;

    const isRushedBlunder = isWrong && q.secondsSpent > 0 && q.secondsSpent < 15;
    if (isRushedBlunder) rushedBlundersCount += 1;

    if (q.secondsSpent > 120) {
      timeTrapsCount += 1;
      timeTrapsSec += q.secondsSpent;
    }

    const tag = errorTags[q.id];
    if (tag && tagCounts[tag]) {
      tagCounts[tag].count += 1;
      tagCounts[tag].marksLost += marksLostForQ;
    }

    if (tag === 'silly_mistake' || tag === 'misread_question' || isRushedBlunder) {
      recoverableCount += 1;
    }
  }

  const recoverableMarks = recoverableCount * 5;
  const potentialScore = Math.min(maxScore, actualScore + recoverableMarks);

  const totalTaggedLostMarks = (Object.values(tagCounts) as Array<{ count: number; marksLost: number }>).reduce(
    (s, x) => s + x.marksLost,
    0
  );

  const tagBreakdown = (Object.keys(tagCounts) as ErrorTag[]).map((tag) => ({
    tag,
    count: tagCounts[tag].count,
    marksLost: tagCounts[tag].marksLost,
    pct:
      totalTaggedLostMarks > 0
        ? Math.round((tagCounts[tag].marksLost / totalTaggedLostMarks) * 100)
        : 0,
  }));

  let headline =
    'Tag your wrong or skipped questions below to uncover how many marks you can recover immediately.';
  if (recoverableMarks > 0) {
    headline = `You lost ${recoverableMarks} marks to rushed/silly mistakes — fixing just your reading speed pushes your score from ${actualScore} to ${potentialScore} without learning a single new chapter.`;
  } else if (negativeDrainMarks > 0) {
    headline = `You lost ${negativeDrainMarks} marks purely to -1 negative marking penalties — skipping uncertain questions would have saved them.`;
  }

  return {
    actualScore,
    maxScore,
    potentialScore,
    recoverableMarks,
    rushedBlundersCount,
    rushedBlundersMarksLost: rushedBlundersCount * 5,
    timeTrapsCount,
    timeTrapsMinutesWasted: Math.round(timeTrapsSec / 60),
    negativeDrainMarks,
    tagBreakdown,
    totalTaggedLostMarks,
    headline,
  };
}
