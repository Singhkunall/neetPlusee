import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const AttemptIdSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  try {
    const { attemptId } = await context.params;
    const parsedId = AttemptIdSchema.safeParse(attemptId);
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Invalid attemptId' }, { status: 400 });
    }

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
        { error: 'Authentication required to view solutions.' },
        { status: 401 }
      );
    }

    const { data, error } = await supabase.rpc('get_attempt_review', {
      p_attempt_id: parsedId.data,
    });

    if (error) {
      const msg = error.message || 'Failed to load attempt review';
      const status = msg.includes('not found') ? 404 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error('[GET /api/quiz/[attemptId]/review]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
