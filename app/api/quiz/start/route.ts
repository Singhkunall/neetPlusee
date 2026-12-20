import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const StartQuizSchema = z.object({
  mode: z.enum(['chapter', 'full-mock', 'mistake-reattempt', 'mistake_quiz']),
  chapterId: z.string().min(1).optional(),
  scheduledTestId: z.string().uuid().optional(),
  count: z.number().int().min(1).max(180).optional(),
  title: z.string().max(200).optional(),
  subject: z.enum(['biology', 'chemistry', 'physics']).optional(),
  year: z.number().int().min(2000).max(2030).optional(),
});

export async function POST(request: Request) {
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
      return NextResponse.json(
        { error: 'Please sign in to start a server-graded timed test.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = StartQuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid quiz start payload.', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mode, chapterId, scheduledTestId, count, title, subject, year } = parsed.data;

    if (scheduledTestId) {
      const { data, error } = await supabase.rpc('start_scheduled_quiz_attempt', {
        p_scheduled_test_id: scheduledTestId,
      });
      if (error) {
        const msg = error.message || 'Failed to start scheduled live test';
        return NextResponse.json({ error: msg }, { status: 400 });
      }
      return NextResponse.json(data, { status: 200 });
    }

    const rpcMode = mode === 'mistake_quiz' ? 'mistake-reattempt' : mode;

    if (rpcMode === 'chapter' && !chapterId && !year) {
      return NextResponse.json(
        { error: 'chapterId or year is required for chapter mode.' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc('start_quiz_attempt', {
      p_mode: rpcMode,
      p_chapter_id: chapterId ?? null,
      p_count: count ?? (rpcMode === 'full-mock' ? 180 : rpcMode === 'mistake-reattempt' ? 10 : 15),
      p_title: title ?? null,
      p_subject: subject ?? null,
      p_year: year ?? null,
    });

    if (error) {
      const msg = error.message || 'Failed to start quiz attempt';
      const status = msg.includes('No questions') ? 404 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error('[POST /api/quiz/start]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
