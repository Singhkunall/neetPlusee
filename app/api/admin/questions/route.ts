import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/supabase/admin';

const UpsertQuestionSchema = z.object({
  id: z.string().uuid().optional(),
  external_id: z.string().min(1),
  chapter_id: z.string().min(1),
  subject: z.enum(['biology', 'chemistry', 'physics']),
  sub_part: z.enum([
    'botany',
    'zoology',
    'physical',
    'inorganic',
    'organic',
    'physics-11',
    'physics-12',
  ]),
  source_type: z.enum(['pyq', 'quiz', 'practice_l1', 'practice_l2', 'practice_l3']),
  year: z.number().int().min(2000).max(2030).nullable().optional(),
  topic: z.string().min(1),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  format: z.enum([
    'Standard MCQ',
    'Assertion-Reason',
    'Statement I & II',
    'Match the Following',
    'Diagram-Based',
  ]),
  question: z.string().min(1),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
  ncert_ref: z.string().min(1),
});

export async function GET(request: Request) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { searchParams } = new URL(request.url);
  const chapterId = searchParams.get('chapterId');

  let query = supabase
    .from('questions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (chapterId) {
    query = query.eq('chapter_id', chapterId);
  }

  const { data, error: dbErr } = await query;
  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ questions: data ?? [] });
}

export async function POST(request: Request) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const body = await request.json().catch(() => null);
  const parsed = UpsertQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid question payload.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const { data, error: dbErr } = await supabase
    .from('questions')
    .upsert(
      {
        external_id: payload.external_id,
        chapter_id: payload.chapter_id,
        subject: payload.subject,
        sub_part: payload.sub_part,
        source_type: payload.source_type,
        year: payload.year ?? null,
        topic: payload.topic,
        difficulty: payload.difficulty,
        format: payload.format,
        question: payload.question,
        options: payload.options,
        correct_index: payload.correct_index,
        explanation: payload.explanation,
        ncert_ref: payload.ncert_ref,
      },
      { onConflict: 'external_id' }
    )
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ question: data });
}

export async function DELETE(request: Request) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Question id is required.' }, { status: 400 });
  }

  const { error: dbErr } = await supabase.from('questions').delete().eq('id', id);
  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true });
}
