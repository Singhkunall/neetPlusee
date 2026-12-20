import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode') || 'full_mock';
    const chapterId = searchParams.get('chapterId') || null;
    const scheduledTestId = searchParams.get('scheduledTestId') || null;
    const limitParam = Number(searchParams.get('limit') || '50');
    const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, limitParam)) : 50;

    const { data, error } = await supabase.rpc('get_test_leaderboard', {
      p_mode: mode,
      p_chapter_id: chapterId,
      p_scheduled_test_id: scheduledTestId,
      p_limit: limit,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error('[GET /api/leaderboard]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
