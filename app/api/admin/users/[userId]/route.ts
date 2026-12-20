import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/supabase/admin';

export async function GET(
  _request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server.' },
      { status: 503 }
    );
  }

  const { userId } = await context.params;
  const adminClient = createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const [profileRes, attemptsRes, mistakesRes] = await Promise.all([
    adminClient.from('profiles').select('*').eq('id', userId).maybeSingle(),
    adminClient
      .from('quiz_attempts')
      .select(
        'id, title, mode, chapter_id, scheduled_test_id, score, max_score, accuracy, avg_time_sec, total_questions, started_at, submitted_at, violation_count, violation_logs, is_flagged, auto_submitted_reason, chapters(title), scheduled_tests(title)'
      )
      .eq('user_id', userId)
      .not('submitted_at', 'is', null)
      .order('submitted_at', { ascending: false }),
    adminClient
      .from('mistake_notebook')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_mastered', false),
  ]);

  if (profileRes.error) {
    return NextResponse.json({ error: profileRes.error.message }, { status: 400 });
  }
  if (!profileRes.data) {
    return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
  }

  let lastSignInAt: string | null = null;
  let authCreatedAt: string = profileRes.data.created_at;
  try {
    const { data: authUser } = await adminClient.auth.admin.getUserById(userId);
    if (authUser?.user) {
      lastSignInAt = authUser.user.last_sign_in_at ?? null;
      authCreatedAt = authUser.user.created_at ?? authCreatedAt;
    }
  } catch {
    // Ignore when sb_secret_ key is used
  }

  const attemptRows = attemptsRes.data ?? [];
  const totalTests = attemptRows.length;
  const avgAccuracy =
    totalTests > 0
      ? Math.round(
          attemptRows.reduce((sum, a) => sum + Number(a.accuracy ?? 0), 0) / totalTests
        )
      : 0;
  const bestMockScore = attemptRows
    .filter((a) => a.mode === 'full-mock' || Number(a.max_score) >= 720)
    .reduce((max, a) => Math.max(max, Number(a.score ?? 0)), 0);
  const totalViolations = attemptRows.reduce(
    (sum, a) => sum + Number(a.violation_count ?? 0),
    0
  );

  const attempts = attemptRows.map((a) => {
    const chRel = a.chapters as { title?: string } | null;
    const stRel = a.scheduled_tests as { title?: string } | null;
    const elapsedSec =
      a.started_at && a.submitted_at
        ? Math.max(
            0,
            Math.round(
              (new Date(a.submitted_at).getTime() - new Date(a.started_at).getTime()) / 1000
            )
          )
        : Number(a.avg_time_sec ?? 0) * Number(a.total_questions ?? 0);

    return {
      id: a.id,
      mode: a.scheduled_test_id ? 'live_test' : a.mode,
      testTitle: stRel?.title || chRel?.title || a.title,
      score: a.score,
      max_score: a.max_score,
      accuracy_pct: a.accuracy,
      time_taken_sec: elapsedSec,
      submitted_at: a.submitted_at,
      violation_count: a.violation_count ?? 0,
      violation_logs: Array.isArray(a.violation_logs) ? a.violation_logs : [],
      is_flagged: Boolean(a.is_flagged),
      auto_submitted_reason: a.auto_submitted_reason ?? null,
    };
  });

  const p = profileRes.data;
  return NextResponse.json({
    profile: {
      id: p.id,
      email: p.email,
      fullName: p.full_name || 'NEET Aspirant',
      role: p.role || 'student',
      studentClass: p.student_class || 'Class 11',
      targetYear: p.target_year || 'NEET 2027',
      targetScore: p.target_score || '650+',
      focusSubject: p.focus_subject || 'biology',
      currentStreak: p.current_streak ?? 0,
      longestStreak: p.longest_streak ?? 0,
      createdAt: authCreatedAt,
      lastSignInAt,
    },
    stats: {
      totalTests,
      avgAccuracy,
      bestMockScore,
      unmasteredMistakes: mistakesRes.count ?? 0,
      totalViolations,
    },
    attempts,
  });
}
