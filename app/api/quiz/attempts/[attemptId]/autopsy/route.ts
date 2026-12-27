import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const AutopsyTagSchema = z.object({
  questionId: z.string().min(1),
  tag: z.enum([
    'silly_mistake',
    'conceptual_gap',
    'formula_forgotten',
    'misread_question',
    'time_pressure',
  ]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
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
  const parsed = AutopsyTagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid autopsy payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { attemptId } = await context.params;

  const { data, error } = await supabase.rpc('set_attempt_error_tag', {
    p_attempt_id: attemptId,
    p_question_id: parsed.data.questionId,
    p_tag: parsed.data.tag,
  });

  if (error) {
    const status = error.message.includes('forbidden') || error.message.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  return NextResponse.json({ error_tags: data ?? {} }, { status: 200 });
}
