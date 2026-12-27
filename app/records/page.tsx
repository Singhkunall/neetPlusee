import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  RecordsClient,
  type DashboardSummary,
  type ExamRecord,
} from '@/components/records/RecordsClient';

const EMPTY_SUMMARY: DashboardSummary = {
  kpis: {
    totalTests: 0,
    overallAccuracy: 0,
    bestMockScore: 0,
    chaptersCompleted: 0,
    totalChapters: 66,
    activeMistakes: 0,
  },
  subjectBreakdown: [],
  scoreTrend: [],
  weakChapters: [],
};

export default async function RecordsPage() {
  const supabase = await createClient();
  if (!supabase) {
    redirect('/login?next=/records');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/records');
  }

  const [summaryRes, recordsRes] = await Promise.all([
    supabase.rpc('get_student_dashboard', { p_user_id: user.id }),
    supabase
      .from('quiz_attempts')
      .select(
        'id, title, mode, chapter_id, subject, score, max_score, correct, wrong, unattempted, total_questions, accuracy, avg_time_sec, error_tags, submitted_at',
        { count: 'exact' }
      )
      .eq('user_id', user.id)
      .not('submitted_at', 'is', null)
      .order('submitted_at', { ascending: false })
      .range(0, 9),
  ]);

  const initialSummary = (summaryRes.data as DashboardSummary | null) ?? EMPTY_SUMMARY;
  const initialRecords = (recordsRes.data as ExamRecord[] | null) ?? [];
  const initialTotal = recordsRes.count ?? 0;
  const initialTotalPages = Math.max(1, Math.ceil(initialTotal / 10));

  return (
    <RecordsClient
      initialSummary={initialSummary}
      initialRecords={initialRecords}
      initialTotal={initialTotal}
      initialTotalPages={initialTotalPages}
    />
  );
}
