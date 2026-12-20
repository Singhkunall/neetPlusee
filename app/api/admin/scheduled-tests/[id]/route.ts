import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/supabase/admin';

const PatchScheduledTestSchema = z.object({
  title: z.string().min(3).max(200).optional(),
  description: z.string().max(1000).optional().nullable(),
  mode: z.enum(['full_mock', 'chapter_quiz', 'multi_chapter']).optional(),
  chapter_id: z.string().min(1).optional().nullable(),
  chapter_ids: z.array(z.string().min(1)).optional(),
  question_count: z.number().int().min(1).max(180).optional(),
  duration_sec: z.number().int().min(60).max(18000).optional(),
  starts_at: z.string().min(1).optional(),
  ends_at: z.string().min(1).optional(),
  syllabus_summary: z.string().max(2000).optional().nullable(),
  is_published: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = PatchScheduledTestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid update payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = { ...parsed.data };
  if (typeof patch.starts_at === 'string') {
    patch.starts_at = new Date(patch.starts_at).toISOString();
  }
  if (typeof patch.ends_at === 'string') {
    patch.ends_at = new Date(patch.ends_at).toISOString();
  }

  const { data, error: dbErr } = await supabase
    .from('scheduled_tests')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ test: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { id } = await context.params;
  const { error: dbErr } = await supabase.from('scheduled_tests').delete().eq('id', id);
  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
