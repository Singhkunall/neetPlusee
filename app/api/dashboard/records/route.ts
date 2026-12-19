import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const PAGE_SIZE = 10;

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Supabase is not configured on the server.' },
        { status: 503 }
      );
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const modeParam = searchParams.get('mode') ?? 'all';
    const subjectParam = searchParams.get('subject') ?? 'all';
    const searchParam = (searchParams.get('search') ?? '').trim();
    const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

    const mappedMode =
      modeParam === 'chapter_quiz'
        ? 'chapter'
        : modeParam === 'full_mock'
        ? 'full-mock'
        : modeParam === 'mistake_quiz'
        ? 'mistake-reattempt'
        : modeParam;

    let query = supabase
      .from('quiz_attempts')
      .select(
        'id, title, mode, chapter_id, subject, score, max_score, correct, wrong, unattempted, total_questions, accuracy, avg_time_sec, submitted_at',
        { count: 'exact' }
      )
      .eq('user_id', user.id)
      .not('submitted_at', 'is', null);

    if (
      mappedMode === 'chapter' ||
      mappedMode === 'full-mock' ||
      mappedMode === 'mistake-reattempt'
    ) {
      query = query.eq('mode', mappedMode);
    }

    if (
      subjectParam === 'biology' ||
      subjectParam === 'chemistry' ||
      subjectParam === 'physics'
    ) {
      query = query.eq('subject', subjectParam);
    }

    if (searchParam) {
      query = query.ilike('title', `%${searchParam}%`);
    }

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, count, error } = await query
      .order('submitted_at', { ascending: false })
      .range(from, to);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    return NextResponse.json(
      {
        records: data ?? [],
        total,
        page,
        pageSize: PAGE_SIZE,
        totalPages,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[GET /api/dashboard/records]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
