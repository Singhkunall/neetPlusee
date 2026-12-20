import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const MarkRevisedSchema = z.object({
  chapterId: z.string().min(1),
});

export async function POST(request: Request) {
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

    const body = await request.json().catch(() => null);
    const parsed = MarkRevisedSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid chapterId' }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const { error: upsertErr } = await supabase.from('user_chapter_progress').upsert(
      {
        user_id: user.id,
        chapter_id: parsed.data.chapterId,
        is_revised: true,
        last_revised_at: nowIso,
        last_visited_at: nowIso,
      },
      { onConflict: 'user_id,chapter_id' }
    );

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 400 });
    }

    const { data: streakData, error: streakErr } = await supabase.rpc('record_study_activity', {
      p_user_id: user.id,
    });

    if (streakErr) {
      return NextResponse.json({ error: streakErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, streak: streakData }, { status: 200 });
  } catch (err) {
    console.error('[POST /api/revision/mark-revised]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
