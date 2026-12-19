import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/supabase/admin';

const UpdateChapterSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).optional(),
  summary: z.string().optional(),
  is_published: z.boolean().optional(),
  is_free: z.boolean().optional(),
  has_full_content: z.boolean().optional(),
  notes_json: z.array(z.unknown()).optional(),
  quick_ref_json: z.record(z.string(), z.unknown()).optional(),
});

export async function GET() {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { data, error: dbErr } = await supabase
    .from('chapters')
    .select(
      'id, slug, subject, sub_part, class_level, unit_number, title, summary, has_full_content, is_published, is_free, notes_json, quick_ref_json, updated_at'
    )
    .order('subject', { ascending: true })
    .order('unit_number', { ascending: true });

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ chapters: data ?? [] });
}

export async function PATCH(request: Request) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const body = await request.json().catch(() => null);
  const parsed = UpdateChapterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid chapter update payload.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id, ...patch } = parsed.data;
  const { data, error: dbErr } = await supabase
    .from('chapters')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, title, is_published, is_free, has_full_content, updated_at')
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ chapter: data });
}
