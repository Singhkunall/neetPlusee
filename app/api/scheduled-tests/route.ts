import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [testsRes, attemptsRes] = await Promise.all([
      supabase
        .from('scheduled_tests')
        .select('*')
        .eq('is_published', true)
        .order('starts_at', { ascending: false }),
      supabase
        .from('quiz_attempts')
        .select('id, scheduled_test_id, submitted_at, score, max_score, accuracy')
        .eq('user_id', user.id)
        .not('scheduled_test_id', 'is', null),
    ]);

    if (testsRes.error) {
      return NextResponse.json({ error: testsRes.error.message }, { status: 400 });
    }

    const attemptByTestId = new Map<
      string,
      { id: string; submitted_at: string | null; score: number; max_score: number; accuracy: number }
    >();
    for (const a of attemptsRes.data ?? []) {
      if (a.scheduled_test_id) {
        attemptByTestId.set(a.scheduled_test_id, {
          id: a.id,
          submitted_at: a.submitted_at,
          score: a.score,
          max_score: a.max_score,
          accuracy: a.accuracy,
        });
      }
    }

    const nowMs = Date.now();
    const tests = (testsRes.data ?? []).map((t) => {
      const startMs = new Date(t.starts_at).getTime();
      const endMs = new Date(t.ends_at).getTime();
      const status: 'upcoming' | 'live' | 'ended' =
        nowMs < startMs ? 'upcoming' : nowMs <= endMs ? 'live' : 'ended';
      const attempt = attemptByTestId.get(t.id);

      return {
        ...t,
        status,
        hasAttempted: Boolean(attempt),
        attemptId: attempt?.id ?? null,
        submitted: Boolean(attempt?.submitted_at),
        myScore: attempt?.submitted_at ? attempt.score : null,
        myMaxScore: attempt?.submitted_at ? attempt.max_score : null,
        myAccuracy: attempt?.submitted_at ? attempt.accuracy : null,
      };
    });

    return NextResponse.json({ tests }, { status: 200 });
  } catch (err) {
    console.error('[GET /api/scheduled-tests]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
