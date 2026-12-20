export interface RankPrediction {
  projectedScore720: number;
  airRange: string;
  percentile: string;
  tierLabel: string;
  tierColorClass: string;
}

/**
 * Estimates NEET (UG) All India Rank (AIR) and percentile band from a /720 score
 * based on recent NTA score-vs-rank distributions.
 */
export function predictNeetRank(scoreOutOf720: number): RankPrediction {
  const s = Math.max(0, Math.min(720, Math.round(scoreOutOf720)));

  if (s >= 705) {
    return {
      projectedScore720: s,
      airRange: '1 – 500',
      percentile: '99.98%+',
      tierLabel: 'AIIMS Delhi / Top Central',
      tierColorClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (s >= 680) {
    return {
      projectedScore720: s,
      airRange: '500 – 3,500',
      percentile: '99.85%+',
      tierLabel: 'Top AIIMS & Premier GMCs',
      tierColorClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (s >= 650) {
    return {
      projectedScore720: s,
      airRange: '3,500 – 12,000',
      percentile: '99.4%+',
      tierLabel: 'Top State GMC',
      tierColorClass: 'text-indigo-600 dark:text-indigo-400',
    };
  }
  if (s >= 600) {
    return {
      projectedScore720: s,
      airRange: '12,000 – 38,000',
      percentile: '98.3%+',
      tierLabel: 'Govt. MBBS Safe Zone',
      tierColorClass: 'text-indigo-600 dark:text-indigo-400',
    };
  }
  if (s >= 540) {
    return {
      projectedScore720: s,
      airRange: '38,000 – 95,000',
      percentile: '95.8%+',
      tierLabel: 'Borderline / State Quota',
      tierColorClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (s >= 450) {
    return {
      projectedScore720: s,
      airRange: '95,000 – 2,20,000',
      percentile: '90.0%+',
      tierLabel: 'Needs Accuracy Boost',
      tierColorClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    projectedScore720: s,
    airRange: '2,20,000+',
    percentile: '< 90%',
    tierLabel: 'Foundation Building',
    tierColorClass: 'text-rose-600 dark:text-rose-400',
  };
}
