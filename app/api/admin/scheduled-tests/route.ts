import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/supabase/admin';

const CreateScheduledTestSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(1000).optional().nullable(),
  mode: z.enum(['full_mock', 'chapter_quiz', 'multi_chapter']),
  chapter_id: z.string().min(1).optional().nullable(),
  chapter_ids: z.array(z.string().min(1)).optional().default([]),
  question_count: z.number().int().min(1).max(180),
  duration_sec: z.number().int().min(60).max(18000),
  starts_at: z.string().min(1),
  ends_at: z.string().min(1),
  syllabus_summary: z.string().max(2000).optional().nullable(),
  is_published: z.boolean().optional().default(false),
});

export async function GET() {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { data, error: dbErr } = await supabase
    .from('scheduled_tests')
    .select('*')
    .order('starts_at', { ascending: false });

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ tests: data ?? [] });
}

export async function POST(request: Request) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const body = await request.json().catch(() => null);
  const parsed = CreateScheduledTestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid scheduled test payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const p = parsed.data;
  if (p.mode === 'chapter_quiz' && !p.chapter_id) {
    return NextResponse.json(
      { error: 'chapter_id is required for chapter_quiz mode' },
      { status: 400 }
    );
  }
  if (p.mode === 'multi_chapter' && (!p.chapter_ids || p.chapter_ids.length === 0)) {
    return NextResponse.json(
      { error: 'Select at least 1 chapter for multi_chapter mode' },
      { status: 400 }
    );
  }

  const { data, error: insertErr } = await supabase
    .from('scheduled_tests')
    .insert({
      title: p.title,
      description: p.description ?? null,
      mode: p.mode,
      chapter_id: p.mode === 'chapter_quiz' ? p.chapter_id : null,
      chapter_ids: p.mode === 'multi_chapter' ? p.chapter_ids : [],
      question_count: p.question_count,
      duration_sec: p.duration_sec,
      starts_at: new Date(p.starts_at).toISOString(),
      ends_at: new Date(p.ends_at).toISOString(),
      syllabus_summary: p.syllabus_summary ?? null,
      is_published: p.is_published,
    })
    .select('*')
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 400 });
  }

  return NextResponse.json({ test: data }, { status: 201 });
}
